import type { IncomingMessage } from 'node:http';
import { lstatSync, mkdirSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PORT } from '../lib/channel.ts';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MAX_BYTES } from '../lib/record.ts';

export const officialOrigin = 'https://0xwelt.github.io';
export const requestId = /^[0-9a-f]{32}$/;
// Only the process holding the exclusive web listener may publish a new session.
// Discovery is local to this uid, temp directory and port. No invitation is stored.
const root = join(tmpdir(), 'ae' + process.getuid?.() + '-' + PORT);
const sessionId = /^[0-9a-f]{16}$/;
function privateDir(path: string) {
  const stat = lstatSync(path);
  if (!stat.isDirectory() || stat.uid !== process.getuid!() || stat.mode & 0o077)
    throw new Error('Unsafe socket directory');
}
export function prepareRoot() {
  mkdirSync(root, { recursive: true, mode: 0o700 });
  privateDir(root);
}
export function sessions() {
  try {
    privateDir(root);
    return readdirSync(root).filter((name) => sessionId.test(name));
  } catch {
    return [];
  }
}
export function invitationTag(invite: string) {
  return createHash('sha256').update(invite).digest('hex');
}
export function directory(id: string) {
  if (!sessionId.test(id)) throw new Error('Bad session');
  return join(root, id);
}
export function socketPath(id: string) {
  privateDir(root);
  privateDir(directory(id));
  return join(directory(id), 'a');
}
export async function readLimited(input: AsyncIterable<Buffer>, limit = MAX_BYTES) {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of input) {
    length += chunk.length;
    if (length > limit) throw new Error('Input too large');
    chunks.push(chunk);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
}
export async function jsonBody(req: IncomingMessage, limit = MAX_BYTES) {
  if (
    req.headers['content-type'] !== 'application/json' ||
    req.headers['content-encoding'] ||
    req.headers['transfer-encoding'] ||
    !req.headers['content-length'] ||
    Number(req.headers['content-length']) > limit
  )
    throw new Error('Invalid body');
  return JSON.parse(await readLimited(req, limit));
}
