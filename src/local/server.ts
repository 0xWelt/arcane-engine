import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, rmSync } from 'node:fs';
import { createServer, type ServerResponse, type IncomingMessage } from 'node:http';
import {
  BRIDGE_VERSION,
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
import { type Reading, MAX_BYTES } from '../lib/record.ts';
import {
  invitationTag,
  prepareRoot,
  directory,
  socketPath,
  requestId,
  jsonBody,
  officialOrigin,
} from './protocol.ts';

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

interface Receiver {
  edition?: string;
  read: (data: unknown) => Reading;
  prepare: (reading: Reading) => { fields: object; commit?: () => void };
}
async function serve(
  origin: string,
  seconds: number,
  invite: string,
  kind: AgentKind,
  receiver: Receiver,
) {
  if (!isAgent(kind)) throw new Error('Unknown agent');
  const identity = await createInvitation();
  const key = await sharedKey(identity, invite, origin);
  if (origin !== officialOrigin && !/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin))
    throw new Error('Invalid origin');
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 3600)
    throw new Error('Invalid lifetime');
  const session = randomBytes(8).toString('hex');
  const dir = directory(session);
  prepareRoot();
  mkdirSync(dir, { mode: 0o700 });
  const clean = () => rmSync(dir, { recursive: true, force: true });
  process.once('exit', clean);
  const expires = Date.now() + seconds * 1000;
  let activation: string | undefined;
  let confirmation: ReturnType<typeof setTimeout> | undefined;
  type Entry = { fingerprint: string; reading?: Reading; answer?: string };
  // Insertion order is delivery order. Keep a tombstone after ACK so a lost browser
  // response can never enqueue a duplicate, even after a reply.
  const records = new Map<string, Entry>();
  let waiter: ServerResponse | undefined;
  let delivery: { entry: Entry; receipt: string; commit?: () => void } | undefined;
  let abandoned: ReturnType<typeof setTimeout> | undefined;
  let closed = false;

  // Only the Unix socket inside the owner's private directory accepts agent commands.
  const agent = listener(async (req, res) => {
    if (closed || req.method !== 'POST' || req.headers.origin) return respond(res, 403);
    const body = await jsonBody(req);
    if (closed || Date.now() >= expires) return respond(res, 410);
    switch (req.url) {
      case '/reuse':
        if (body?.origin !== origin || body.tag !== invitationTag(invite) || body.agent !== kind)
          return respond(res, 200, { error: 'OTHER_SESSION' });
        if (body.version !== BRIDGE_VERSION || body.edition !== receiver.edition)
          return respond(res, 200, { error: 'INCOMPATIBLE' });
        return respond(res, 200, { reused: true, expires, waiting: listening() });
      case '/wait':
        if (waiter || body?.scope !== READING_SCOPE) return respond(res, 409);
        clearTimeout(abandoned);
        waiter = res;
        res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' });
        res.flushHeaders();
        res.once('close', () => {
          if (waiter !== res) return;
          waiter = undefined;
          delivery = undefined;
          // Allow a broken pipe to be repaired without holding the port indefinitely.
          if (!closed) abandoned = setTimeout(close, 90000);
        });
        return deliver();
      case '/nack':
      case '/ack': {
        if (!waiter || !delivery || body.receipt !== delivery.receipt) return respond(res, 409);
        const received = req.url === '/ack';
        if (received) {
          delivery.commit?.();
          delete delivery.entry.reading;
        }
        delivery = undefined;
        if (received) deliver();
        else waiter.end();
        return respond(res, 200, { received });
      }
      case '/status':
      case '/reply': {
        const entry = records.get(body.id);
        if (!entry) return respond(res, 409);
        if (req.url === '/status')
          return respond(res, 200, {
            id: body.id,
            received: !entry.reading,
            answered: entry.answer !== undefined,
          });
        if (entry.reading || entry.answer !== undefined) return respond(res, 409);
        if (
          typeof body.text !== 'string' ||
          !body.text.trim() ||
          Buffer.byteLength(body.text) > 32768
        )
          return respond(res, 400);
        entry.answer = body.text;
        return respond(res, 200, { accepted: body.id });
      }
      case '/cancel':
        return cancel(res);
      default:
        return respond(res, 404);
    }
  });
  function deliver() {
    if (!waiter || !listening() || delivery) return;
    for (const [id, entry] of records) {
      if (!entry.reading) continue;
      // Only one frame can be in flight. Its live stream and unique receipt own the ACK.
      const { fields, commit } = receiver.prepare(entry.reading);
      delivery = { entry, receipt: secret(), commit };
      const request = { id, ...fields };
      waiter.write(JSON.stringify({ request, receipt: delivery.receipt }) + '\n');
      return;
    }
  }
  function listening() {
    return !!waiter && !waiter.destroyed && !waiter.writableEnded;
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
      if (typeof nonce !== 'string' || !/^[a-f0-9-]{36}$/.test(nonce)) return respond(res, 409);
      const proof = await seal(key, 'hello ' + nonce, {
        version: BRIDGE_VERSION,
        active: !!activation,
        expires,
        agent: kind,
        edition: receiver.edition,
        waiting: listening(),
      });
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
      // Neither the old inclusion flag nor a single-reading grant covers a session.
      if (
        activation ||
        !listening() ||
        body?.scope !== READING_SCOPE ||
        body.version !== BRIDGE_VERSION ||
        body.edition !== receiver.edition ||
        Object.keys(body).length !== (receiver.edition ? 3 : 2)
      )
        return respond(res, 409);
      activation = packet.iv;
      confirm();
      return success({
        ready: true,
        version: BRIDGE_VERSION,
        scope: READING_SCOPE,
        edition: receiver.edition,
      });
    }
    if (!activation) return respond(res, 403);
    if (req.url === '/disconnect' && (body === null || body?.activation === activation)) {
      closed = true;
      res.once('close', close);
      return success({ closed: true });
    }
    if (req.url === '/status') {
      confirm();
      if (body === null) {
        return success({ id: null, waiting: listening() });
      }
      const entry = records.get(body?.id);
      if (!entry) return respond(res, 409);
      return success({
        id: body.id,
        received: !entry.reading,
        answer: entry.answer ?? null,
        waiting: listening(),
      });
    }
    if (
      req.url !== '/reading' ||
      typeof body?.id !== 'string' ||
      !requestId.test(body.id) ||
      Object.keys(body).length !== 2 ||
      body.reading?.schemaVersion !== 1
    )
      return respond(res, 400);
    const reading = receiver.read(body.reading);
    if (!reading.question.trim()) return respond(res, 422);
    confirm();
    const fingerprint = createHash('sha256').update(JSON.stringify(reading)).digest('hex');
    const prior = records.get(body.id);
    if (prior) {
      if (prior.fingerprint !== fingerprint) return respond(res, 409);
    } else {
      if (!listening()) return success({ waiting: false });
      records.set(body.id, { fingerprint, reading });
      deliver();
    }
    return success({ accepted: body.id, waiting: listening() });
  });
  // Bound orphaned listeners after a reload, closed tab or dropped release.
  function confirm() {
    clearTimeout(confirmation);
    confirmation = setTimeout(close, 100000);
  }
  function cancel(res: ServerResponse) {
    closed = true;
    res.once('close', close);
    respond(res, 200, { closed: true });
  }
  function close() {
    closed = true;
    clearTimeout(timer);
    clearTimeout(confirmation);
    clearTimeout(abandoned);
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
  web.listen({ port: PORT, host: '127.0.0.1', exclusive: true });
  await once(web, 'listening');
  agent.listen(socketPath(session));
  await once(agent, 'listening');
  confirm();
  return { session, expires, close };
}

export function listen(receiver: Receiver) {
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
      void serve(origin, seconds, invite, agent, receiver)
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
}
