import {
  BRIDGE_VERSION,
  PORT,
  READING_SCOPE,
  createInvitation,
  sharedKey,
  openBox,
  seal,
  isAgent,
  validPublicKey,
  type Invitation,
} from '../lib/channel.ts';

declare const __ARCANE_PORT__: number;
export { createInvitation };
const base =
  'http://127.0.0.1:' + (typeof __ARCANE_PORT__ === 'undefined' ? PORT : __ARCANE_PORT__);

async function post(path: string, body: unknown, signal?: AbortSignal) {
  const res = await fetch(base + path, {
    method: 'POST',
    mode: 'cors',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
    keepalive: path === '/disconnect',
  });
  if (!res.ok || res.headers.get('content-type') !== 'application/json')
    throw new Error('Unexpected service');
  const size = Number(res.headers.get('content-length'));
  if (!size || size > (path === '/status' ? 300000 : 2048)) throw new Error('Invalid response');
  return res.json();
}

export async function send(
  key: CryptoKey,
  path: '/reading' | '/disconnect' | '/status' | '/activate',
  body: unknown,
  signal: AbortSignal,
) {
  const message = await seal(key, 'request ' + path, body);
  const response = await post(path, message, signal);
  return openBox(key, 'response ' + path + ' ' + message.iv, response);
}

export async function welcome(
  invite: Invitation,
  signal: AbortSignal,
  peer?: string,
  edition = '',
  pin?: (key: string) => void,
) {
  const nonce = crypto.randomUUID();
  const version = edition ? 'arcane-native-v1' : BRIDGE_VERSION;
  let raw;
  try {
    raw = await post(
      '/hello',
      edition ? { nonce, publicKey: invite.publicKey, version, edition, resume: peer } : { nonce },
      signal,
    );
    if (raw?.error === 'INCOMPATIBLE') throw new Error('Incompatible bridge');
    if (raw?.error === 'OTHER_SESSION') throw new Error('Different session');
  } catch (error) {
    // A refused connection and a denied browser permission both surface as TypeError.
    // Retry only the public greeting. Never probe a different address or send a reading here.
    if (error instanceof TypeError && !signal.aborted) return null;
    throw error;
  }
  // An HTTP conflict alone says nothing about the service or another tab.
  if (
    !validPublicKey(raw?.publicKey) ||
    typeof raw.proof?.iv !== 'string' ||
    !/^[\w-]{16}$/.test(raw.proof.iv) ||
    typeof raw.proof.data !== 'string' ||
    !/^[\w-]{24,}$/.test(raw.proof.data)
  )
    throw new Error('Unexpected service');
  const context = edition
    ? ['native-v1', location.origin, invite.publicKey, raw.publicKey].join('\n')
    : location.origin;
  const key = await sharedKey(invite, raw.publicKey, context);
  if (peer && peer !== raw.publicKey) throw new Error('Different session');
  const proof = await openBox(key, 'hello ' + nonce, raw.proof).catch(() => {
    throw new Error('Different session');
  });
  if (proof.version !== version || typeof proof.active !== 'boolean')
    throw new Error('Incompatible bridge');
  if (
    !isAgent(proof.agent) ||
    !Number.isSafeInteger(proof.expires) ||
    proof.expires > Date.now() + 3600000
  )
    throw new Error('Invalid session');
  if (proof.expires <= Date.now()) return 'expired' as const;
  if (proof.edition !== (edition || undefined)) throw new Error('Incompatible bridge');
  if (edition && proof.active !== !!peer) throw new Error('Different session');
  if (edition) pin?.(raw.publicKey);
  if (proof.waiting !== true) return null;
  const materials = edition ? new (await import('./materials.ts')).NativeMaterials() : undefined;
  // The browser can lose the response after the server has committed activation.
  // Seal its exact release before sending. pagehide cannot wait for Web Crypto.
  const activation = await seal(key, 'request /activate', {
    version,
    scope: READING_SCOPE,
    edition: edition || undefined,
  });
  const close = await seal(
    key,
    'request /disconnect',
    proof.active ? null : { activation: activation.iv },
  );
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    void post('/disconnect', close).catch(() => {});
  };
  signal.throwIfAborted();
  const connection = {
    key,
    release,
    materials,
    peer: raw.publicKey as string,
    agent: proof.agent,
    expires: proof.expires as number,
  };
  if (proof.active) {
    // A fresh challenge proves this is still the same channel. Confirm the live wait
    // with an authenticated status request before granting a new page generation.
    const status = await send(key, '/status', null, signal);
    signal.throwIfAborted();
    if (status.id !== null || status.waiting !== true) return null;
    return connection;
  }
  if (peer) throw new Error('Different session');
  signal.addEventListener('abort', release, { once: true });
  let ready;
  try {
    const response = await post('/activate', activation, signal);
    ready = await openBox(key, 'response /activate ' + activation.iv, response);
    signal.throwIfAborted();
  } catch (error) {
    release();
    throw error;
  } finally {
    signal.removeEventListener('abort', release);
  }
  if (
    ready.ready !== true ||
    ready.version !== version ||
    ready.scope !== READING_SCOPE ||
    ready.edition !== (edition || undefined)
  )
    throw new Error('Activation failed');
  if (edition) {
    try {
      const status = await send(key, '/status', null, signal);
      if (status.waiting !== true || status.id !== null) throw new Error('No stream');
    } catch (error) {
      release();
      throw error;
    }
  }
  // A browser permission prompt can outlive even a successful activation.
  if (proof.expires <= Date.now()) return 'expired' as const;
  return connection;
}
