import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, rmSync } from 'node:fs';
import { createServer, type ServerResponse, type IncomingMessage } from 'node:http';
import {
  PORT,
  READING_SCOPE,
  createInvitation,
  sharedKey,
  openBox,
  seal,
  isAgent,
  type AgentKind,
  type Box,
} from '../lib/channel.ts';
import { importReading, type Reading, MAX_BYTES } from '../lib/record.ts';
import { directory, socketPath, requestId, jsonBody, officialOrigin } from './protocol.ts';

function respond(res: ServerResponse, status: number, body: unknown = null) {
  const text = status === 204 ? '' : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(text),
  });
  res.end(text);
}
function listener(handle: (req: IncomingMessage, res: ServerResponse) => Promise<void>) {
  const server = createServer(
    { requestTimeout: 10000, headersTimeout: 5000, maxHeaderSize: 8192 },
    (req, res) => {
      res.setHeader('Connection', 'close');
      void handle(req, res).catch(() => respond(res, 400));
    },
  );
  server.maxConnections = 16;
  return server;
}
const secret = () => randomBytes(32).toString('base64url');

async function serve(origin: string, seconds: number, invite: string, kind: AgentKind) {
  if (!isAgent(kind)) throw new Error('Unknown agent');
  const identity = await createInvitation();
  const key = await sharedKey(identity, invite, origin);
  if (origin !== officialOrigin && !/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin))
    throw new Error('Invalid origin');
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 3600)
    throw new Error('Invalid lifetime');
  const session = randomBytes(8).toString('hex');
  const dir = directory(session);
  mkdirSync(dir, { mode: 0o700 });
  const clean = () => rmSync(dir, { recursive: true, force: true });
  process.once('exit', clean);
  const expires = Date.now() + seconds * 1000;
  let active = false;
  let request: { id: string; reading: Reading } | undefined;
  let waiter: ServerResponse | undefined;
  let receipt: string | undefined;
  let received = false;
  let answer: string | undefined;
  let closed = false;

  // Only the Unix socket inside the owner's private directory accepts agent commands.
  const agent = listener(async (req, res) => {
    if (closed || req.method !== 'POST' || req.headers.origin) return respond(res, 403);
    const body = await jsonBody(req);
    if (closed || Date.now() >= expires) return respond(res, 410);
    switch (req.url) {
      case '/wait':
        if (waiter || receipt || received) return respond(res, 409);
        waiter = res;
        res.once('close', () => {
          if (waiter === res) {
            waiter = undefined;
            receipt = undefined;
          }
        });
        return deliver();
      case '/nack':
      case '/ack':
        if (!waiter || !receipt || body.receipt !== receipt || received) return respond(res, 409);
        received = req.url === '/ack';
        waiter.end();
        waiter = undefined;
        receipt = undefined;
        return respond(res, 200, { received });
      case '/status':
        if (!request || request.id !== body.id) return respond(res, 409);
        return respond(res, 200, { id: request.id, received, answered: answer !== undefined });
      case '/reply':
        if (!received || !request || request.id !== body.id || answer !== undefined)
          return respond(res, 409);
        if (
          typeof body.text !== 'string' ||
          !body.text.trim() ||
          Buffer.byteLength(body.text) > 32768
        )
          return respond(res, 400);
        answer = body.text;
        return respond(res, 200, { accepted: request.id });
      case '/cancel':
        return cancel(res);
      default:
        return respond(res, 404);
    }
  });
  function deliver() {
    if (!request || !waiter) return;
    receipt = secret();
    // The client's live socket owns this delivery until ACK, NACK, disconnect or session
    // expiry. A slow consumer can take longer than a fixed receipt timeout.
    waiter.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' });
    waiter.write(JSON.stringify({ request, receipt }) + '\n');
  }

  // No files, redirects, AI credentials or reply-writing endpoint on the browser port.
  const web = listener(async (req, res) => {
    const h = req.headers;
    if (closed || h.host !== '127.0.0.1:' + PORT || h.origin !== origin) return respond(res, 403);
    if (!['/hello', '/activate', '/reading', '/status', '/disconnect'].includes(req.url ?? ''))
      return respond(res, 404);
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method === 'OPTIONS') {
      const headers = h['access-control-request-headers']?.toString().toLowerCase().split(/,\s*/);
      if (
        h['access-control-request-method'] !== 'POST' ||
        headers?.some((key) => key !== 'content-type')
      )
        return respond(res, 403);
      // Reuse a successful preflight for repeated polls, never beyond this session.
      // Every POST still checks Host, exact Origin and the current capability.
      const maxAge = Math.max(0, Math.min(300, Math.floor((expires - Date.now()) / 1000)));
      res.setHeader('Access-Control-Max-Age', String(maxAge));
      res.setHeader('Access-Control-Allow-Methods', 'POST');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (h['access-control-request-private-network'] === 'true')
        res.setHeader('Access-Control-Allow-Private-Network', 'true');
      return respond(res, 204);
    }
    if (req.method !== 'POST') return respond(res, 405);
    if (req.url === '/hello') {
      const { nonce } = await jsonBody(req, 128);
      if (active || typeof nonce !== 'string' || !/^[a-f0-9-]{36}$/.test(nonce))
        return respond(res, 409);
      const proof = await seal(key, 'hello ' + nonce, { expires, agent: kind, waiting: !!waiter });
      return respond(res, 200, { publicKey: identity.publicKey, proof });
    }
    const packet: Box = await jsonBody(req, req.url === '/reading' ? 2 * MAX_BYTES : 512);
    const body = await openBox(key, 'request ' + req.url, packet);
    if (closed || Date.now() >= expires) return respond(res, 410);
    const success = async (result: unknown) => {
      const box = await seal(key, 'response ' + req.url + ' ' + packet.iv, result);
      respond(res, 200, box);
    };
    if (req.url === '/activate') {
      // Never reinterpret an older tab's { include: false } as consent to send a question.
      if (active || !waiter || body?.scope !== READING_SCOPE || Object.keys(body).length !== 1)
        return respond(res, 409);
      active = true;
      return success({ ready: true, scope: READING_SCOPE });
    }
    if (!active) return respond(res, 403);
    if (req.url === '/disconnect' && body === null) {
      closed = true;
      res.once('finish', close);
      return success({ closed: true });
    }
    if (req.url === '/status' && body === null)
      return success({
        id: request?.id ?? null,
        received,
        answer: answer ?? null,
        waiting: !!waiter,
      });
    if (
      req.url !== '/reading' ||
      typeof body?.id !== 'string' ||
      !requestId.test(body.id) ||
      Object.keys(body).length !== 2 ||
      body.reading?.schemaVersion !== 1
    )
      return respond(res, 400);
    const reading = importReading(body.reading);
    if (!reading.question.trim()) return respond(res, 422);
    if (request) {
      if (request.id !== body.id || JSON.stringify(request.reading) !== JSON.stringify(reading))
        return respond(res, 409);
    } else {
      if (!waiter) return respond(res, 409);
      request = { id: body.id, reading };
      deliver();
    }
    return success({ accepted: request.id });
  });
  function cancel(res: ServerResponse) {
    closed = true;
    res.once('finish', close);
    respond(res, 200, { closed: true });
  }
  function close() {
    closed = true;
    clearTimeout(timer);
    for (const server of [agent, web]) {
      server.close();
      server.closeAllConnections();
    }
    clean();
  }
  const timer = setTimeout(close, seconds * 1000);
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
  if (Buffer.byteLength(socketPath(session)) >= 104) throw new Error('Temporary path too long');
  agent.listen(socketPath(session));
  await once(agent, 'listening');
  web.listen({ port: PORT, host: '127.0.0.1', exclusive: true });
  await once(web, 'listening');
  return { session, expires, close };
}

process.once(
  'message',
  ({
    origin,
    seconds,
    invite,
    agent,
  }: {
    origin: string;
    seconds: number;
    invite: string;
    agent: AgentKind;
  }) => {
    void serve(origin, seconds, invite, agent)
      .then(({ session, expires, close }) => {
        if (!process.connected) return close();
        process.send?.({ session, expires });
      })
      .catch((error: NodeJS.ErrnoException) => {
        if (!process.send || !process.connected) process.exit(1);
        process.send({ error: error.code ?? 'START_FAILED' }, () => process.exit(1));
      });
  },
);
