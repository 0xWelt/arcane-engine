// Shared by the browser and the dependency-free Node CLI. Only the public invitation travels
// through the agent prompt. Each side keeps its non-exportable private key in memory.
export const READING_SCOPE = 'session-with-questions';
export const BRIDGE_VERSION = 'arcane-session-v3';
export const PORT = 43124;
export const agents = ['codex', 'claude-code', 'local'] as const;
export type AgentKind = (typeof agents)[number];
export function isAgent(value: unknown): value is AgentKind {
  return agents.some((agent) => agent === value);
}
const curve = { name: 'ECDH', namedCurve: 'P-256' };
const utf8 = new TextEncoder();
function encode(bytes: Uint8Array) {
  let binary = '';
  for (let start = 0; start < bytes.length; start += 8192)
    binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
function decode(raw: string) {
  if (typeof raw !== 'string' || !/^[-_a-zA-Z0-9]+$/.test(raw)) throw new Error('Invalid encoding');
  return Uint8Array.from(atob(raw.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
    c.charCodeAt(0),
  );
}

export type Invitation = { publicKey: string; privateKey: CryptoKey };
export async function createInvitation(): Promise<Invitation> {
  const pair = await crypto.subtle.generateKey(curve, false, ['deriveBits']);
  const raw = await crypto.subtle.exportKey('raw', pair.publicKey);
  return { publicKey: encode(new Uint8Array(raw)), privateKey: pair.privateKey };
}
export function validPublicKey(key: unknown): key is string {
  return typeof key === 'string' && /^B[A-Za-z0-9_-]{86}$/.test(key);
}
export async function sharedKey(own: Invitation, peer: string, origin: string) {
  if (!validPublicKey(peer)) throw new Error('Invalid invitation');
  const publicKey = await crypto.subtle.importKey('raw', decode(peer), curve, false, []);
  const bits = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: publicKey },
    own.privateKey,
    256,
  );
  const input = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: utf8.encode('arcane-engine/v2'),
      info: utf8.encode(origin),
    },
    input,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export type Box = { iv: string; data: string };
export async function seal(key: CryptoKey, context: string, body: unknown): Promise<Box> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: utf8.encode(context) },
    key,
    utf8.encode(JSON.stringify(body)),
  );
  return { iv: encode(iv), data: encode(new Uint8Array(cipher)) };
}

export async function openBox(key: CryptoKey, context: string, box: Box) {
  if (typeof box?.iv !== 'string' || box.iv.length !== 16) throw new Error('Invalid message');
  const bytes = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: decode(box.iv), additionalData: utf8.encode(context) },
    key,
    decode(box.data),
  );
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}
