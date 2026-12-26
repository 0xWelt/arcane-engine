import type { IncomingMessage } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MAX_BYTES } from '../lib/record.ts';

export const officialOrigin = 'https://0xwelt.github.io';
export const requestId = /^[0-9a-f]{32}$/;
export function directory(id: string) {
  if (!/^[0-9a-f]{16}$/.test(id)) throw new Error('Bad session');
  return join(tmpdir(), 'ae-' + id);
}
export function socketPath(id: string) {
  return join(directory(id), 'agent.sock');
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
