/** Run after vp run build. An optional argument points to an extracted archive. */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, statSync, readdirSync } from 'node:fs';
import { request } from 'node:http';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { PORT, createInvitation, seal, sharedKey } from '../src/lib/channel.ts';
import { welcome, send } from '../src/app/bridge.ts';
import { AgentLink, pairingInstruction } from '../src/app/agent.ts';
import { agentCommand } from '../src/local/commands.ts';
import { directory } from '../src/local/protocol.ts';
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
async function until(check) {
  for (let i = 0; i < 100; i++) {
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
  const command = guide.split('\n').find((line) => line.startsWith('node src/run-cli.ts connect '));
  assert(!guide.includes(question));
  assert.equal(command.includes('--dev-port ' + page.port), dev);
  const args = [...command.split(' ').slice(2), '--agent', 'codex', '--timeout', String(timeout)];
  const { session } = JSON.parse(cli(args));
  pending.add(session);
  assert.equal(statSync(directory(session)).mode & 0o077, 0);
  assert.deepEqual(readdirSync(directory(session)), ['agent.sock']);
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
  let result = '';
  if (broken) child.stdout.destroy();
  else
    child.stdout.on('data', (data) => {
      result += data;
    });
  child.stdin.end();
  return once(child, 'close').then(([status]) => ({ status, result }));
}

const nativeFetch = globalThis.fetch;
function fromPage(url, init) {
  const headers = new Headers(init?.headers);
  headers.set('Origin', location.origin);
  return nativeFetch(url, { ...init, headers });
}
try {
  globalThis.fetch = fromPage;
  const one = await start();
  cli(one.args, '', false); // busy fixed port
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
  const key = await one.activate();
  assert.equal((await post('/hello', greeting)).status, 409);
  const status = () => send(key, '/status', null, AbortSignal.timeout(2000));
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
  assert.equal((await broken).status, 1);
  assert.equal((await status()).received, false);
  cli(['reply', session, id], 'too early', false);
  assert.equal((await submit({ id, reading })).status, 200);
  assert.equal((await submit({ id: 'b'.repeat(32), reading })).status, 409);
  const result = JSON.parse(cli(['wait', session]));
  assert.deepEqual(result, { id, reading });
  assert.equal(result.reading.question, question);
  assert.equal((await status()).received, true);
  cli(['wait', session], '', false);
  cli(['reply', session, 'b'.repeat(32)], 'wrong', false);
  cli(['reply', session, id], 'x'.repeat(32769), false);
  cli(['reply', session, id], ' ', false);
  cli(['reply', session, id], 'test transport');
  cli(['reply', session, id], 'duplicate', false);
  assert.equal((await status()).answer, 'test transport');
  cli(['cancel', session]);
  await one.cleaned();

  // Drive the same front-end client against real CLI processes. Node supplies Origin for this test.
  globalThis.location = new URL(local + '/arcane-engine/');
  let interruptFirstPoll = true;
  globalThis.fetch = (url, init) => {
    if (interruptFirstPoll && typeof url === 'string' && url.endsWith('/status')) {
      interruptFirstPoll = false;
      return Promise.reject(new Error('Simulated transient failure during a six-line cast'));
    }
    return fromPage(url, init);
  };
  for (const flags of [
    [],
    ['--numbers', '8,4', '--locale', 'en'],
    ['--system', 'tarot', '--locale', 'en'],
    ['--system', 'tarot', '--spread', 'single'],
  ]) {
    const dev = await start(true);
    assert.equal((await dev.post('/hello', { include: true }, { Origin: origin })).status, 403);
    const link = new AgentLink();
    const input = JSON.parse(cli(['cast', '--question-stdin', ...flags], question));
    const brokenOutput = flags.includes('single');
    const waiting = wait(dev.session, brokenOutput);
    await delay(300);
    await link.connect(dev.invite);
    assert.equal(link.snapshot().phase, 'ready');
    const ticket = link.snapshot();
    if (flags.length === 0) {
      await delay(5640);
      assert.equal(link.snapshot().phase, 'failed');
    }
    link.submit({ ...input, id: 'only-this-record' }, ticket);
    if (flags.length === 0) {
      link.retry();
      link.submit(
        { ...input, id: 'different-record', question: 'must stay private' },
        link.snapshot(),
      );
    }
    let received = await waiting;
    if (brokenOutput) {
      assert.equal(received.status, 1);
      await until(() => link.snapshot().phase === 'unclaimed');
      link.submit({ ...input, id: 'late', question: 'never forward' }, link.snapshot());
      received = await wait(dev.session);
      await until(() => link.snapshot().phase === 'received');
      assert.equal(link.snapshot().recordId, 'only-this-record');
    }
    assert.equal(received.status, 0);
    const packet = JSON.parse(received.result);
    assert.deepEqual(packet.reading, input);
    assert.equal(packet.reading.question, question);
    const reply = JSON.parse(cli(['reply', dev.session, packet.id], 'transport fixture'));
    assert.equal(reply.accepted, packet.id);
    await until(() => link.snapshot().phase === 'answered');
    assert.equal(link.snapshot().answer, 'transport fixture');
    await link.disconnect();
    assert.equal(link.snapshot().phase, 'off');
    await dev.cleaned();
  }
  globalThis.fetch = fromPage;
  // Hold an output callback open past the former 15-second receipt lease.
  const slow = await start(false, 40);
  const slowStatus = () => JSON.parse(cli(['status', slow.session, id]));
  const slowDelivery = agentCommand(['wait', slow.session], async (text) => {
    assert.deepEqual(JSON.parse(text), { id, reading });
    await delay(15500);
    assert.equal(slowStatus().received, false);
    cli(['wait', slow.session], '', false);
  });
  await send(await slow.activate(), '/reading', { id, reading }, AbortSignal.timeout(3000));
  await slowDelivery;
  assert.deepEqual(slowStatus(), { id, received: true, answered: false });
  cli(['status', slow.session, 'f'.repeat(32)], '', false);
  cli(['reply', slow.session, id], 'slow output fixture');
  assert.equal(slowStatus().answered, true);
  cli(['cancel', slow.session]);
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
  const cancelled = await start();
  const blocked = wait(cancelled.session);
  await delay(150);
  cli(['cancel', cancelled.session]);
  assert.equal((await blocked).status, 1);
  await cancelled.cleaned();
  const expired = await start(false, 1);
  assert.equal((await wait(expired.session)).status, 1);
  await expired.cleaned();
  console.log(
    'Passed agent transport, four methods, pairing, question handoff, legacy refusal, CORS, invalid input, automatic same-session EPIPE recovery, slow output, ACK loss, cancel and expiry.',
  );
} finally {
  globalThis.fetch = nativeFetch;
  for (const session of pending) if (existsSync(directory(session))) cli(['cancel', session]);
}
