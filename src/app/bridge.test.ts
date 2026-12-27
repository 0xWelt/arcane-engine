import { afterEach, expect, it, vi } from 'vite-plus/test';
import {
  BRIDGE_VERSION,
  PORT,
  createInvitation,
  openBox,
  seal,
  sharedKey,
} from '../lib/channel.ts';
import { AgentLink } from './agent.ts';
import { send, welcome } from './bridge.ts';

const origin = 'https://0xwelt.github.io';
const signal = () => AbortSignal.timeout(3000);
function json(body: object) {
  const text = JSON.stringify(body);
  return new Response(text, {
    headers: { 'Content-Type': 'application/json', 'Content-Length': String(text.length) },
  });
}

afterEach(() => vi.unstubAllGlobals());

it.each(['codex', 'claude-code', 'local', 'arbitrary name', null])(
  'binds a real waiting tool to this tab (%s)',
  async (agent) => {
    vi.stubGlobal('location', { origin });
    const tab = await createInvitation();
    const peer = await createInvitation();
    const key = await sharedKey(peer, tab.publicKey, origin);
    expect(tab.privateKey.extractable).toBe(false);
    expect(key.extractable).toBe(false);
    let waiting = false;
    let stale = false;
    let changes = 0;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      expect(init).toMatchObject({
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
      });
      expect(JSON.stringify(init)).not.toContain(tab.publicKey);
      const packet = JSON.parse(init.body as string);
      if (url === 'http://127.0.0.1:' + PORT + '/hello') {
        expect(Object.keys(packet)).toEqual(['nonce']);
        const proof = await seal(key, 'hello ' + (stale ? 'old' : packet.nonce), {
          version: BRIDGE_VERSION,
          active: false,
          agent,
          waiting,
          expires: Date.now() + 10000,
        });
        return json({ proof, publicKey: peer.publicKey });
      }
      expect(url).toBe('http://127.0.0.1:' + PORT + '/activate');
      expect(await openBox(key, 'request /activate', packet)).toEqual({
        version: BRIDGE_VERSION,
        scope: 'session-with-questions',
      });
      changes++;
      return json(
        await seal(key, 'response /activate ' + packet.iv, {
          ready: true,
          version: BRIDGE_VERSION,
          scope: 'session-with-questions',
        }),
      );
    });
    if (!agent || agent === 'arbitrary name') {
      await expect(welcome(tab, signal())).rejects.toThrow();
      expect(changes).toBe(0);
      return;
    }
    expect(await welcome(tab, signal())).toBeNull();
    waiting = true;
    await expect(welcome(await createInvitation(), signal())).rejects.toThrow();
    stale = true;
    await expect(welcome(tab, signal())).rejects.toThrow();
    expect(changes).toBe(0);
    stale = false;
    const active = await welcome(tab, signal());
    expect(active && active !== 'expired' && active.agent).toBe(agent);
    expect(changes).toBe(1);
  },
);

it('does not reveal a record to a replacement listener or accept a replayed status', async () => {
  const tab = await createInvitation();
  const peer = await createInvitation();
  const key = await sharedKey(tab, peer.publicKey, origin);
  const stale = await seal(key, 'response /reading old', { accepted: 'id' });
  let inspected = false;
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    expect(init.body as string).not.toMatch(/private question|reading|answer/);
    const packet = JSON.parse(init.body as string);
    const replacement = await sharedKey(await createInvitation(), tab.publicKey, origin);
    await expect(openBox(replacement, 'request /reading', packet)).rejects.toThrow();
    await expect(openBox(key, 'request /status', packet)).rejects.toThrow();
    inspected = true;
    return json(stale);
  });
  await expect(send(key, '/reading', { reading: 'private question' }, signal())).rejects.toThrow();
  expect(inspected).toBe(true);
});

it('never announces a connection if the authenticated activation arrives at expiry', async () => {
  vi.stubGlobal('location', new URL(origin + '/arcane-engine/tarot'));
  const tab = await createInvitation();
  const peer = await createInvitation();
  const key = await sharedKey(peer, tab.publicKey, origin);
  const now = Date.now();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
  const paths: string[] = [];
  const phases: string[] = [];
  const link = new AgentLink('');
  link.subscribe(() => phases.push(link.snapshot().phase));
  try {
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      const path = new URL(url).pathname;
      paths.push(path);
      const packet = JSON.parse(init.body as string);
      if (path === '/hello') {
        const proof = await seal(key, 'hello ' + packet.nonce, {
          version: BRIDGE_VERSION,
          active: false,
          agent: 'codex',
          waiting: true,
          expires: now + 5000,
        });
        return json({ proof, publicKey: peer.publicKey });
      }
      const reply = await seal(key, 'response /activate ' + packet.iv, {
        ready: true,
        version: BRIDGE_VERSION,
        scope: 'session-with-questions',
      });
      clock.mockReturnValue(now + 5000);
      return json(reply);
    });
    expect(await link.connect(tab)).toBe(false);
    expect(paths).toEqual(['/hello', '/activate']);
    expect(phases).toEqual(['pairing', 'expired']);
    expect(link.snapshot()).toEqual({ phase: 'expired' });
  } finally {
    clock.mockRestore();
  }
});

it('rejects a legacy activation receipt before sending any reading', async () => {
  vi.stubGlobal('location', new URL(origin + '/arcane-engine/'));
  const tab = await createInvitation();
  const peer = await createInvitation();
  const key = await sharedKey(peer, tab.publicKey, origin);
  const paths: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    paths.push(path);
    const packet = JSON.parse(init.body as string);
    if (path === '/hello') {
      const proof = await seal(key, 'hello ' + packet.nonce, {
        version: BRIDGE_VERSION,
        active: false,
        agent: 'local',
        waiting: true,
        expires: Date.now() + 10000,
      });
      return json({ proof, publicKey: peer.publicKey });
    }
    return json(
      await seal(key, 'response /activate ' + packet.iv, {
        ready: true,
        scope: 'next-with-question',
      }),
    );
  });
  const link = new AgentLink('');
  expect(await link.connect(tab)).toBe(false);
  expect(link.snapshot()).toEqual({ phase: 'invalid' });
  expect(paths).toEqual(['/hello', '/activate']);
});

it.each(['pagehide', 'network'])(
  'releases only its own pending activation on %s',
  async (reason) => {
    vi.stubGlobal('location', new URL(origin + '/arcane-engine/tarot'));
    const tab = await createInvitation();
    const peer = await createInvitation();
    const key = await sharedKey(peer, tab.publicKey, origin);
    const link = new AgentLink('');
    let activation = '';
    let synchronous = false;
    const releases: RequestInit[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      const packet = JSON.parse(init.body as string);
      switch (new URL(url).pathname) {
        case '/hello':
          return json({
            publicKey: peer.publicKey,
            proof: await seal(key, 'hello ' + packet.nonce, {
              version: BRIDGE_VERSION,
              active: false,
              agent: 'codex',
              waiting: true,
              expires: Date.now() + 60000,
            }),
          });
        case '/activate':
          activation = packet.iv;
          if (reason === 'pagehide') {
            link.leave();
            // The request must start synchronously, even before fetch rejects.
            synchronous = releases.length === 1;
            throw new DOMException('Stopped', 'AbortError');
          }
          throw new TypeError('Response lost');
        case '/disconnect':
          releases.push(init);
          throw new TypeError('Release dropped');
        default:
          throw new Error('Unexpected request');
      }
    });
    expect(await link.connect(tab)).toBe(false);
    expect(link.snapshot()).toEqual({ phase: reason === 'pagehide' ? 'off' : 'invalid' });
    if (reason === 'pagehide') expect(synchronous).toBe(true);
    expect(releases).toHaveLength(1);
    expect(releases[0]).toMatchObject({ keepalive: true, credentials: 'omit', redirect: 'error' });
    expect(releases[0].signal).toBeUndefined();
    expect(activation).toBeTruthy();
    expect(
      await openBox(key, 'request /disconnect', JSON.parse(releases[0].body as string)),
    ).toEqual({ activation });
  },
);

it('fails closed on an incompatible bridge edition before activation', async () => {
  vi.stubGlobal('location', new URL(origin + '/arcane-engine/'));
  const tab = await createInvitation();
  const peer = await createInvitation();
  const key = await sharedKey(peer, tab.publicKey, origin);
  const paths: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    paths.push(new URL(url).pathname);
    const { nonce } = JSON.parse(init.body as string);
    return json({
      publicKey: peer.publicKey,
      proof: await seal(key, 'hello ' + nonce, {
        version: BRIDGE_VERSION,
        active: false,
        agent: 'local',
        waiting: true,
        expires: Date.now() + 60000,
        edition: 'obsolete',
      }),
    });
  });
  const link = new AgentLink('');
  expect(await link.connect(tab)).toBe(false);
  expect(link.snapshot().phase).toBe('incompatible');
  expect(paths).toEqual(['/hello']);
});

it('distinguishes an authenticated old protocol from an unknown service and a different invitation', async () => {
  vi.stubGlobal('location', new URL(origin + '/arcane-engine/'));
  const tab = await createInvitation();
  const peer = await createInvitation();
  const key = await sharedKey(peer, tab.publicKey, origin);
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push(new URL(url).pathname);
    if (calls.length === 1) return json({ occupied: true });
    const { nonce } = JSON.parse(init.body as string);
    return json({
      publicKey: peer.publicKey,
      proof: await seal(key, 'hello ' + nonce, {
        agent: 'codex',
        waiting: true,
        expires: Date.now() + 10000,
      }),
    });
  });
  const link = new AgentLink('');
  expect(await link.connect(tab)).toBe(false);
  expect(link.snapshot().phase).toBe('invalid');
  expect(await link.connect(tab)).toBe(false);
  expect(link.snapshot().phase).toBe('incompatible');
  expect(await link.connect(await createInvitation())).toBe(false);
  expect(link.snapshot().phase).toBe('occupied');
  expect(calls).toEqual(['/hello', '/hello', '/hello']);
});

it.each([
  ['text/plain', 'busy', 409],
  ['application/json', 'null', 409],
  ['application/json', '{"publicKey":"other","proof":{}}', 200],
] as const)(
  'does not infer another session from an unrelated %s response (%s)',
  async (type, body, status) => {
    vi.stubGlobal('location', new URL(origin + '/arcane-engine/'));
    const fetch = vi.fn(
      async () =>
        new Response(body, {
          status,
          headers: {
            'Content-Type': type,
            'Content-Length': String(body.length),
          },
        }),
    );
    vi.stubGlobal('fetch', fetch);
    const tab = new AgentLink('');
    expect(await tab.connect(await createInvitation())).toBe(false);
    expect(tab.snapshot().phase).toBe('invalid');
    expect(fetch).toHaveBeenCalledTimes(1);
  },
);
