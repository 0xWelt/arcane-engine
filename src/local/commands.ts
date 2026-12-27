import { fork } from 'node:child_process';
import { existsSync } from 'node:fs';
import { request, type IncomingMessage } from 'node:http';
import {
  BRIDGE_VERSION,
  READING_SCOPE,
  isAgent,
  validPublicKey,
  type AgentKind,
} from '../lib/channel.ts';
import { MAX_BYTES } from '../lib/record.ts';
import {
  sessions,
  invitationTag,
  socketPath,
  officialOrigin,
  requestId,
  readLimited,
} from './protocol.ts';

function start(
  origin: string,
  seconds: number,
  invite: string,
  agent: AgentKind,
  standalone?: URL,
): Promise<{ session: string; expires: number }> {
  const entry =
    standalone ??
    new URL(import.meta.url.endsWith('.ts') ? './full.ts' : './server.js', import.meta.url);
  if (process.platform === 'win32' || !existsSync(entry))
    throw new Error('Build on macOS or Linux first');
  return new Promise((resolve, reject) => {
    const child = fork(entry, [], { detached: true, stdio: 'ignore', execArgv: [] });
    child.once('error', reject);
    child.once('exit', () => reject(new Error('Could not start')));
    child.once('message', (session: { session: string; expires: number; error?: string }) => {
      child.disconnect();
      child.unref();
      if (session.error)
        reject(Object.assign(new Error('Connection failed'), { code: session.error }));
      else resolve(session);
    });
    child.send({ origin, seconds, invite, agent });
  });
}

async function openResponse(session: string, path: string, data: unknown) {
  const payload = JSON.stringify(data);
  const socket = socketPath(session);
  return new Promise<IncomingMessage>((resolve, reject) => {
    const req = request(
      {
        socketPath: socket,
        path,
        method: 'POST',
        agent: false,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error('Rejected'));
          return;
        }
        resolve(res);
      },
    );
    if (path === '/reuse') req.setTimeout(1000, () => req.destroy(new Error('Timeout')));
    req.on('error', reject);
    req.end(payload);
  });
}

// A duplicate launcher never receives the live session handle and never opens a second wait.
async function reuse(origin: string, invite: string, agent: AgentKind, edition?: string) {
  for (const session of sessions()) {
    const reply = await call(session, '/reuse', {
      origin,
      tag: invitationTag(invite),
      agent,
      edition,
      version: BRIDGE_VERSION,
    }).catch(() => null);
    if (!reply) continue; // A crashed service may leave a stale socket behind.
    if (reply.error === 'OTHER_SESSION' || reply.error === 'INCOMPATIBLE')
      throw Object.assign(new Error('In use'), { code: reply.error });
    if (
      reply.reused === true &&
      typeof reply.waiting === 'boolean' &&
      Number.isSafeInteger(reply.expires)
    )
      return { reused: true, waiting: reply.waiting, expires: reply.expires };
  }
}
async function call(session: string, path: string, data: unknown = null) {
  const response = await openResponse(session, path, data);
  return JSON.parse(await readLimited(response));
}

async function waitForReadings(session: string, write: (text: string) => unknown) {
  const response = await openResponse(session, '/wait', { scope: READING_SCOPE });
  // The server sends just one NDJSON frame at a time, waiting for the stdout ACK
  // before writing more. Do not end this socket between readings.
  let length = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of response) {
    length += chunk.length;
    if (length > MAX_BYTES + 1024) throw new Error('Oversized delivery');
    chunks.push(chunk);
    if (chunk.at(-1) !== 10) continue;
    const { request, receipt } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    chunks.length = 0;
    length = 0;
    try {
      await write(JSON.stringify(request) + '\n');
    } catch (error) {
      await call(session, '/nack', { receipt }).catch(() => {});
      throw error;
    }
    try {
      const ack = await call(session, '/ack', { receipt });
      if (ack.received !== true) throw new Error();
    } catch {
      throw Object.assign(new Error('Receipt unconfirmed'), { code: 'ACK_UNKNOWN' });
    }
  }
  throw new Error('Stream ended');
}

export async function agentCommand(
  args: string[],
  write: (text: string) => unknown,
  standalone?: URL,
  edition?: string,
) {
  const [command, id, request] = args;
  if (command === 'connect') {
    let seconds = 900;
    let origin = officialOrigin;
    let invite: string | undefined;
    let agent: AgentKind = 'local';
    const seen = new Set<string>();
    for (let i = 1; i < args.length; i += 2) {
      const flag = args[i];
      if (seen.has(flag)) throw new Error();
      seen.add(flag);
      const raw = args[i + 1];
      if (flag === '--invite' && validPublicKey(raw)) {
        invite = raw;
        continue;
      }
      if (flag === '--agent' && isAgent(raw)) {
        agent = raw;
        continue;
      }
      if (!/^[1-9]\d{0,4}$/.test(raw)) throw new Error();
      const value = Number(raw);
      if (!Number.isInteger(value)) throw new Error();
      if (args[i] === '--timeout' && value >= 1 && value <= 3600) seconds = value;
      else if (args[i] === '--dev-port' && value >= 1024 && value <= 65535)
        origin = 'http://127.0.0.1:' + value;
      else throw new Error();
    }
    if (!invite) throw new Error('Invitation required');
    const duplicate = () => reuse(origin, invite, agent, edition);
    const existing = await duplicate();
    if (existing) {
      await write(JSON.stringify(existing) + '\n');
      return;
    }
    let info;
    try {
      info = await start(origin, seconds, invite, agent, standalone);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error;
      // Simultaneous starts may race between listen() and the private socket becoming ready.
      for (const ms of [30, 100, 250]) {
        await new Promise((resolve) => setTimeout(resolve, ms));
        const active = await duplicate();
        if (active) {
          await write(JSON.stringify(active) + '\n');
          return;
        }
      }
      throw error;
    }
    try {
      await write(JSON.stringify(info) + '\n');
    } catch (error) {
      await call(info.session, '/cancel');
      throw error;
    }
    return info;
  }
  if (args.length !== (command === 'reply' || command === 'status' ? 3 : 2)) throw new Error();
  if (command === 'wait') {
    await waitForReadings(id, write);
  } else if (command === 'status') {
    if (!requestId.test(request)) throw new Error();
    await write(JSON.stringify(await call(id, '/status', { id: request })) + '\n');
  } else if (command === 'reply') {
    if (!requestId.test(request)) throw new Error();
    const text = await readLimited(process.stdin, 32768);
    await write(JSON.stringify(await call(id, '/reply', { id: request, text })) + '\n');
  } else if (command === 'cancel') {
    await write(JSON.stringify(await call(id, '/cancel')) + '\n');
  } else throw new Error();
}

export function writeOutput(text: string) {
  return new Promise<void>((resolve, reject) => {
    // A failed write invokes its callback and then emits an error (e.g. EPIPE).
    process.stdout.once('error', reject);
    process.stdout.write(text, (error) => {
      if (error) return reject(error);
      process.stdout.off('error', reject);
      resolve();
    });
  });
}
