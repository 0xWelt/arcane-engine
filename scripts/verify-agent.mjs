/** Run after vp run build. An optional argument points to an extracted archive. */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { createServer, request } from 'node:http';
import { runInNewContext } from 'node:vm';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { PORT, createInvitation, seal, sharedKey } from '../src/lib/channel.ts';
import { welcome, send } from '../src/app/bridge.ts';
import { AgentLink, pairingInstruction } from '../src/app/agent.ts';
import { agentCommand } from '../src/local/commands.ts';
import { directory } from '../src/local/protocol.ts';
import { parseInvitation } from '../src/lib/invitation.ts';
import { replayRecord } from '../src/lib/record.ts';

const root = resolve(process.argv[2] ?? '.');
const bin = join(root, process.argv[3] === '--source' ? 'src/run-cli.ts' : 'bin/arcane-engine.js');
const origin = 'https://0xwelt.github.io';
const local = 'http://127.0.0.1:43817';
const question = 'private fixture\n虚构问题';
const pending = new Set();
function cli(args, input = '', ok = true) {
  const run = spawnSync(process.execPath, [bin, ...args], {
    input,
    encoding: 'utf8',
    timeout: 5000,
  });
  assert.equal(run.status, ok ? 0 : 1);
  for (const line of question.split('\n')) assert(!run.stderr.includes(line));
  if (ok) assert.equal(run.stderr, '');
  else assert.equal(run.stdout, '');
  return run.stdout;
}
async function until(check, timeout = 5000) {
  for (let i = 0; i < timeout / 50; i++) {
    if (check()) return;
    await delay(50);
  }
  throw new Error('Timed out');
}
async function start(dev = false, timeout = 40) {
  const page = new URL((dev ? local : origin) + '/arcane-engine/tarot');
  globalThis.location = page;
  const invite = await createInvitation();
  const guide = pairingInstruction(page, false, invite.publicKey);
  const { invite: publicKey, port } = parseInvitation(
    guide.split(' ').at(-1) + '#' + invite.publicKey,
  );
  assert(!guide.includes(question));
  assert.equal(publicKey, invite.publicKey);
  assert.equal(port, dev ? Number(page.port) : undefined);
  const args = [
    'connect',
    '--invite',
    publicKey,
    ...(port ? ['--dev-port', String(port)] : []),
    '--agent',
    'codex',
    '--timeout',
    String(timeout),
  ];
  const { session } = JSON.parse(cli(args));
  pending.add(session);
  assert.equal(statSync(directory(session)).mode & 0o077, 0);
  assert.deepEqual(readdirSync(directory(session)), ['a']);
  const base = 'http://127.0.0.1:' + PORT;
  const post = (path, body = null, headers = {}) =>
    nativeFetch(base + path, {
      method: 'POST',
      headers: {
        Origin: page.origin,
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
    });
  async function activate() {
    for (let i = 0; i < 50; i++) {
      const ready = await welcome(invite, AbortSignal.timeout(3000));
      if (ready) {
        assert.equal(ready.agent, 'codex');
        return ready.key;
      }
      await delay(50);
    }
    throw new Error('No waiter');
  }
  async function cleaned() {
    await until(() => !existsSync(directory(session)));
    await assert.rejects(fetch(base + '/status'));
    pending.delete(session);
  }
  return { session, base, args, invite, post, activate, cleaned };
}
function wait(session, broken = false) {
  const child = spawn(process.execPath, [bin, 'wait', session]);
  const exit = once(child, 'close').then(([status]) => status);
  child.stdin.end();
  if (broken) child.stdout.destroy();
  const packets = [];
  const lines = createInterface({ input: child.stdout });
  lines.on('line', (line) => packets.push(JSON.parse(line)));
  return { child, packets, exit };
}
async function next(session, stream) {
  await until(() => stream.packets.length > 0);
  const packet = stream.packets.shift();
  await until(() => JSON.parse(cli(['status', session, packet.id])).received);
  return packet;
}

const nativeFetch = globalThis.fetch;
function fromPage(url, init) {
  const headers = new Headers(init?.headers);
  headers.set('Origin', location.origin);
  return nativeFetch(url, { ...init, headers });
}
try {
  globalThis.fetch = fromPage;
  // Occupy only the configured test port ourselves. Launch must not probe or
  // modify a listener just because it owns the port.
  let requests = 0;
  const unrelated = createServer((_req, response) => {
    requests++;
    response.end();
  });
  unrelated.listen(PORT, '127.0.0.1');
  await once(unrelated, 'listening');
  try {
    const conflict = spawnSync(
      process.execPath,
      [bin, 'connect', '--invite', (await createInvitation()).publicKey],
      { encoding: 'utf8', timeout: 5000 },
    );
    assert.equal(conflict.status, 1);
    assert.match(conflict.stderr, /EADDRINUSE/);
    assert.equal(conflict.stdout, '');
    assert.equal(unrelated.listening, true);
  } finally {
    unrelated.close();
    await once(unrelated, 'close');
  }
  assert.equal(requests, 0);
  const one = await start();
  assert.deepEqual(Object.keys(JSON.parse(cli(one.args))).sort(), ['expires', 'reused', 'waiting']);
  cli(
    [...one.args.slice(0, 2), (await createInvitation()).publicKey, ...one.args.slice(3)],
    '',
    false,
  );
  cli(['connect', '--agent', 'anonymous', '--invite', one.invite.publicKey], '', false);
  cli(['connect', '--invite', 'invalid'], '', false);
  const { session, base, post } = one;
  const req = request(base + '/hello', { headers: { Host: 'example.invalid', Origin: origin } });
  const spoof = once(req, 'response');
  req.end();
  const [refused] = await spoof;
  assert.equal(refused.statusCode, 403);
  refused.resume();
  const preflight = await fetch(base + '/hello', {
    method: 'OPTIONS',
    headers: {
      Origin: origin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type',
    },
  });
  assert.equal(preflight.status, 204);
  const maxAge = Number(preflight.headers.get('access-control-max-age'));
  assert(maxAge > 0 && maxAge <= 40);
  assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
  for (const bad of ['null', 'https://example.invalid', local, origin + '.invalid']) {
    const res = await post('/hello', { include: false }, { Origin: bad });
    assert.equal(res.status, 403);
    assert(!res.headers.has('access-control-allow-origin'));
  }
  const greeting = { nonce: crypto.randomUUID() };
  assert.equal((await post('/hello', greeting, { 'Content-Type': 'text/plain' })).status, 400);
  assert.equal((await post('/hello', 'x'.repeat(400))).status, 400);
  const hello = await (await post('/hello', greeting)).json();
  assert(!JSON.stringify(hello).includes(one.invite.publicKey));
  assert.equal(await welcome(one.invite, AbortSignal.timeout(2000)), null);
  const broken = wait(session, true);
  await assert.rejects(welcome(await createInvitation(), AbortSignal.timeout(2000)));
  const legacyKey = await sharedKey(one.invite, hello.publicKey, origin);
  for (const include of [false, true]) {
    await assert.rejects(send(legacyKey, '/activate', { include }, AbortSignal.timeout(2000)));
  }
  await assert.rejects(
    send(legacyKey, '/activate', { scope: 'next-with-question' }, AbortSignal.timeout(2000)),
  );
  await assert.rejects(
    send(legacyKey, '/activate', { scope: 'session-with-questions' }, AbortSignal.timeout(2000)),
  );
  const key = await one.activate();
  // Even a release encrypted for this same peer must refer to the accepted activation.
  await assert.rejects(
    send(key, '/disconnect', { activation: 'other-activation' }, AbortSignal.timeout(2000)),
  );
  assert.equal((await post('/hello', greeting)).status, 200);
  const resumedTab = await welcome(one.invite, AbortSignal.timeout(2000), hello.publicKey);
  assert.equal(resumedTab.peer, hello.publicKey);
  assert.equal(JSON.parse(cli(one.args)).waiting, true);
  await assert.rejects(welcome(await createInvitation(), AbortSignal.timeout(2000)));
  await assert.rejects(welcome(one.invite, AbortSignal.timeout(2000), 'unrecognized'));
  assert.equal((await post('/reuse')).status, 404);
  const status = () => send(key, '/status', { id }, AbortSignal.timeout(2000));
  for (const path of [
    '/',
    '/arcane-engine/',
    '/agent.sock',
    '/reply',
    '/wait',
    '/ack',
    '/status?test',
  ]) {
    assert.equal((await post(path)).status, 404);
  }
  assert.equal((await post('/status')).status, 400);
  const id = 'a'.repeat(32);
  const reading = JSON.parse(cli(['cast', '--question-stdin', '--locale', 'en'], question));

  const submit = async (body) => post('/reading', await seal(key, 'request /reading', body));
  assert.equal((await submit({ id, reading: replayRecord(reading, 'en', false) })).status, 422);
  assert.equal((await submit({ id, reading: { ...reading, citations: [] } })).status, 400);
  assert.equal((await submit('x'.repeat(131073))).status, 400);

  assert.equal((await submit({ id, reading })).status, 200);
  assert.equal(await broken.exit, 1);
  assert.equal((await status()).received, false);
  cli(['reply', session, id], 'too early', false);
  assert.equal((await submit({ id, reading })).status, 200);
  const second = JSON.parse(cli(['cast', '--system', 'tarot', '--question-stdin'], '虚构新问题'));
  assert.equal((await submit({ id, reading: second })).status, 409);
  const resumed = wait(session);
  const result = await next(session, resumed);
  assert.deepEqual(result, { id, reading });
  assert.equal(result.reading.question, question);
  assert.equal((await status()).received, true);
  cli(['wait', session], '', false);
  cli(['reply', session, 'b'.repeat(32)], 'wrong', false);
  cli(['reply', session, id], 'x'.repeat(32769), false);
  cli(['reply', session, id], ' ', false);
  const other = 'b'.repeat(32);
  assert.equal((await submit({ id: other, reading: second })).status, 200);
  assert.deepEqual(await next(session, resumed), { id: other, reading: second });
  cli(['reply', session, other], 'second first');
  assert.equal((await status()).answer, null);
  cli(['reply', session, id], 'test transport');
  assert.equal((await submit({ id, reading })).status, 200);
  assert.equal((await submit({ id, reading: second })).status, 409);
  cli(['reply', session, id], 'duplicate', false);
  assert.equal((await status()).answer, 'test transport');
  cli(['cancel', session]);
  assert.equal(await resumed.exit, 1);
  assert.deepEqual(resumed.packets, []);
  await one.cleaned();

  // Drive the same front-end client against real CLI processes. Node supplies Origin for this test.
  globalThis.location = new URL(local + '/arcane-engine/');
  const dev = await start(true);
  assert.equal((await dev.post('/hello', { include: true }, { Origin: origin })).status, 403);
  // Simulate only the browser lifecycle and the service worker event dispatcher.
  // Use the real relay script, structured clones, encrypted loopback and CLI.
  const storage = new Map();
  globalThis.sessionStorage = {
    setItem: (k, v) => storage.set(k, v),
    removeItem: (k) => storage.delete(k),
    getItem: (k) => storage.get(k),
  };
  let message;
  let client = 'original';
  runInNewContext(readFileSync('public/connect/relay.js', 'utf8'), {
    self: {
      location,
      addEventListener: (_event, fn) => {
        message = fn;
      },
    },
    clearTimeout,
    setTimeout,
  });
  const registration = {
    active: {
      state: 'activated',
      scriptURL: local + '/arcane-engine/connect/relay.js',
      postMessage(data, ports = []) {
        message({
          source: { id: client, type: 'window', frameType: 'top-level' },
          origin: local,
          data: structuredClone(data),
          ports,
          waitUntil: () => {},
        });
      },
    },
  };
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      register: async () => registration,
      getRegistration: async () => registration,
    },
  });
  performance.getEntriesByType = () => [{ type: 'reload' }];
  let link = new AgentLink();
  const offline = link.snapshot();
  const waiting = wait(dev.session);
  await delay(300);
  assert(await link.connect(dev.invite));
  const ticket = link.snapshot();
  const inputs = [
    [],
    ['--system', 'tarot', '--locale', 'en'],
    ['--system', 'tarot', '--spread', 'single'],
    ['--numbers', '8,4', '--locale', 'en'],
  ].map((flags, i) => JSON.parse(cli(['cast', '--question-stdin', ...flags], question + i)));
  let lostReceipt = true;
  let uploads = 0;
  globalThis.fetch = async (url, init) => {
    if (url.endsWith('/reading')) uploads++;
    const response = await fromPage(url, init);
    if (lostReceipt && url.endsWith('/reading')) {
      lostReceipt = false;
      throw new Error('Lost upload response');
    }
    return response;
  };
  link.submit({ ...inputs[0], id: 'offline' }, offline);
  inputs.forEach((input, i) => link.submit({ ...input, id: String(i) }, ticket));
  const ids = [];
  for (const input of inputs) {
    const packet = await next(dev.session, waiting);
    assert.deepEqual(packet.reading, input);
    ids.push(packet.id);
  }
  assert.equal(new Set(ids).size, inputs.length);
  assert.equal(link.reading('offline'), undefined);
  assert.equal(waiting.child.exitCode, null);
  await until(() => link.reading('0').phase === 'received');
  assert.equal(storage.size, 0);
  const duplicateTab = new AgentLink();
  const inHistory = (id) => inputs.some((_, i) => String(i) === id);
  await duplicateTab.restore(AbortSignal.timeout(1000), inHistory);
  assert.equal(duplicateTab.snapshot().phase, 'off');
  // Reload after the first answer has left the pending queue, while three
  // later replies are outstanding. The earlier answer must remain discoverable.
  assert.equal(
    JSON.parse(cli(['reply', dev.session, ids[0]], 'transport fixture 0')).accepted,
    ids[0],
  );
  await until(() => link.reading('0').answer === 'transport fixture 0');
  link.hide();
  assert.equal(link.snapshot().phase, 'off');
  assert.equal(storage.size, 1);
  assert.match([...storage.values()][0], /^[a-f0-9-]{36}$/);
  client = 'reloaded';
  link = new AgentLink();
  await link.restore(AbortSignal.timeout(2000), inHistory);
  await until(() => link.reading('0')?.answer === 'transport fixture 0');
  assert.equal(link.reading('1').answer, undefined);
  assert.equal(link.snapshot().phase, 'ready');
  assert.notEqual(link.snapshot().generation, ticket.generation);
  assert.equal(storage.size, 0);
  link.submit({ ...inputs[0], id: 'stale' }, ticket);
  assert.equal(link.reading('stale'), undefined);
  delete performance.getEntriesByType;
  delete navigator.serviceWorker;
  delete globalThis.sessionStorage;
  for (const i of [2, 1, 3]) {
    const reply = JSON.parse(cli(['reply', dev.session, ids[i]], 'transport fixture ' + i));
    assert.equal(reply.accepted, ids[i]);
  }
  await until(() =>
    inputs.every((_, i) => link.reading(String(i)).answer === 'transport fixture ' + i),
  );
  assert.equal(uploads, inputs.length + 1); // only the intentionally lost upload receipt
  waiting.child.kill();
  await waiting.exit;
  assert.deepEqual(waiting.packets, []);
  await until(() => link.snapshot().phase === 'unclaimed');
  const restarted = wait(dev.session);
  await until(() => link.snapshot().phase === 'ready');
  link.submit({ ...second, id: 'after' }, link.snapshot());
  assert.deepEqual((await next(dev.session, restarted)).reading, second);
  await link.disconnect();
  assert.equal(link.snapshot().phase, 'off');
  assert.equal(link.reading('after'), undefined);
  assert.equal(link.reading('2').answer, 'transport fixture 2');
  await restarted.exit;
  await dev.cleaned();
  globalThis.fetch = fromPage;
  // Hold an output callback open past the former 15-second receipt lease.
  const slow = await start(false, 40);
  const slowStatus = () => JSON.parse(cli(['status', slow.session, id]));
  const delivered = [];
  const slowDelivery = assert.rejects(
    agentCommand(['wait', slow.session], async (text) => {
      delivered.push(JSON.parse(text));
      if (delivered.length !== 1) return;
      await delay(15500);
      assert.equal(slowStatus().received, false);
      cli(['wait', slow.session], '', false);
    }),
  );
  const slowKey = await slow.activate();
  const queue = [
    { id, reading },
    { id: other, reading: second },
  ];
  for (const packet of queue) await send(slowKey, '/reading', packet, AbortSignal.timeout(3000));
  assert.equal(JSON.parse(cli(['status', slow.session, other])).received, false);
  await delay(15500);
  await until(() => JSON.parse(cli(['status', slow.session, other])).received);
  assert.deepEqual(delivered, queue);
  assert.deepEqual(slowStatus(), { id, received: true, answered: false });
  cli(['status', slow.session, 'f'.repeat(32)], '', false);
  cli(['reply', slow.session, id], 'slow output fixture');
  assert.equal(slowStatus().answered, true);
  cli(['cancel', slow.session]);
  await slowDelivery;
  await slow.cleaned();

  const lost = await start();
  const lostDelivery = assert.rejects(
    agentCommand(['wait', lost.session], async (text) => {
      assert.equal(JSON.parse(text).id, id);
      cli(['cancel', lost.session]);
      await lost.cleaned();
    }),
    { code: 'ACK_UNKNOWN' },
  );
  await send(await lost.activate(), '/reading', { id, reading }, AbortSignal.timeout(3000)).catch(
    () => {},
  );
  await lostDelivery;
  const hidden = await start(true);
  const tab = new AgentLink();
  const listener = wait(hidden.session);
  assert(await tab.connect(hidden.invite));
  tab.leave();
  assert.equal(await listener.exit, 1);
  await hidden.cleaned();

  // Lose the real 200 response between activation and AgentLink recording the channel.
  const interrupted = await start(true);
  const orphan = wait(interrupted.session);
  let release;
  globalThis.fetch = async (url, init) => {
    if (url.endsWith('/disconnect')) release = init;
    const response = await fromPage(url, init);
    if (url.endsWith('/activate') && response.ok) {
      tab.leave();
      throw new DOMException('Page hidden', 'AbortError');
    }
    return response;
  };
  assert.equal(await tab.connect(interrupted.invite), false);
  assert.equal(tab.snapshot().phase, 'off');
  assert.equal(release?.keepalive, true);
  await interrupted.cleaned();
  assert.equal(await orphan.exit, 1);

  globalThis.fetch = fromPage;
  const cancelled = await start(true);
  const blocked = wait(cancelled.session);
  assert(await tab.connect(cancelled.invite));
  const oldTicket = tab.snapshot();
  const url = cancelled.base + '/disconnect';
  assert.equal((await fromPage(url, release)).status, 400);
  tab.submit({ ...reading, id: 'old' }, oldTicket);
  assert.deepEqual((await next(cancelled.session, blocked)).reading, reading);
  cli(['cancel', cancelled.session]);
  assert.equal(await blocked.exit, 1);
  await cancelled.cleaned();
  await until(() => tab.snapshot().phase === 'stopped', 10000);
  assert.equal(tab.reading('old'), undefined);
  assert.equal(tab.snapshot().generation, undefined);
  const fresh = await start(true);
  const newWait = wait(fresh.session);
  assert(await tab.connect(fresh.invite));
  tab.submit({ ...reading, id: 'stale' }, oldTicket);
  tab.submit({ ...second, id: 'new' }, tab.snapshot());
  assert.deepEqual((await next(fresh.session, newWait)).reading, second);
  await tab.disconnect();
  assert.equal(await newWait.exit, 1);
  assert.deepEqual(newWait.packets, []);
  await fresh.cleaned();
  const expired = await start(false, 1);
  assert.equal(await wait(expired.session).exit, 1);
  await expired.cleaned();
  console.log(
    'Passed port conflict, duplicate launch, simulated tab reload, agent continuous transport, four methods, out-of-order replies, retry, restart, pairing, question handoff, legacy refusal, CORS, invalid input, automatic same-session EPIPE recovery, slow output, ACK loss, aborted activation, stale release, cancel, reconnect and expiry.',
  );
} finally {
  globalThis.fetch = nativeFetch;
  for (const session of pending) if (existsSync(directory(session))) cli(['cancel', session]);
}
