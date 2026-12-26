import { fork } from 'node:child_process';
import { existsSync } from 'node:fs';
import { request, type IncomingMessage } from 'node:http';
import { MAX_BYTES } from '../lib/record.ts';
import { socketPath, officialOrigin, requestId, readLimited } from './protocol.ts';

function start(origin: string, seconds: number): Promise<{ session: string; expires: number }> {
  const entry = new URL('./server.js', import.meta.url);
  if (process.platform === 'win32' || !existsSync(entry))
    throw new Error('Build on macOS or Linux first');
  return new Promise((resolve, reject) => {
    const child = fork(entry, [], { detached: true, stdio: 'ignore', execArgv: [] });
    child.once('error', reject);
    child.once('exit', () => reject(new Error('Could not start')));
    child.once('message', (session: { session: string; expires: number }) => {
      child.disconnect();
      child.unref();
      resolve(session);
    });
    child.send({ origin, seconds });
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
    req.on('error', reject);
    req.end(payload);
  });
}

async function call(session: string, path: string, data: unknown = null) {
  const response = await openResponse(session, path, data);
  return JSON.parse(await readLimited(response));
}

async function readDelivery(response: IncomingMessage) {
  let length = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of response.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > MAX_BYTES + 1024) throw new Error('Oversized delivery');
    chunks.push(chunk);
    if (chunk.includes(10)) return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  throw new Error('Missing delivery');
}

async function waitForReading(session: string, write: (text: string) => unknown) {
  const response = await openResponse(session, '/wait', null);
  try {
    const { request, receipt } = await readDelivery(response);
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
  } finally {
    response.destroy();
  }
}

export async function agentCommand(args: string[], write: (text: string) => unknown) {
  const [command, id, request] = args;
  if (command === 'connect') {
    let seconds = 900;
    let origin = officialOrigin;
    for (let i = 1; i < args.length; i += 2) {
      const value = Number(args[i + 1]);
      if (!Number.isInteger(value)) throw new Error();
      if (args[i] === '--timeout' && value >= 1 && value <= 3600) seconds = value;
      else if (args[i] === '--dev-port' && value >= 1024 && value <= 65535)
        origin = 'http://127.0.0.1:' + value;
      else throw new Error();
    }
    const info = await start(origin, seconds);
    try {
      await write(JSON.stringify(info) + '\n');
    } catch (error) {
      await call(info.session, '/cancel');
      throw error;
    }
    return;
  }
  if (args.length !== (command === 'reply' || command === 'status' ? 3 : 2)) throw new Error();
  if (command === 'pair') {
    const { code } = await call(id, '/pair');
    await write(code + '\n');
  } else if (command === 'wait') {
    await waitForReading(id, write);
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
