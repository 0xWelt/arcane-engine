/** Run after vp run build. An optional argument points to an extracted archive. */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, statSync, readdirSync } from 'node:fs';
import { request } from 'node:http';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { AgentLink, pairingInstruction } from '../src/app/agent.ts';
import { agentCommand } from '../src/local/commands.ts';
import { directory } from '../src/local/protocol.ts';
import { replayRecord } from '../src/lib/record.ts';

const root = resolve(process.argv[2] ?? '.');
const bin = join(root, 'bin/arcane-engine.js');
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
  assert(!run.stderr.includes(question));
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
function start(dev = false, timeout = 20) {
  const page = new URL((dev ? local : origin) + '/arcane-engine/tarot');
  const guide = pairingInstruction(page, false);
  assert(guide);
  const selected = guide.match(
    /^vp exec node bin\/arcane-engine\.js connect --dev-port (\d+)$/m,
  )?.[1];
  assert.equal(selected, dev ? page.port : undefined);
  const { session } = JSON.parse(
    cli(['connect', '--timeout', String(timeout), ...(selected ? ['--dev-port', selected] : [])]),
  );
  pending.add(session);
  assert.equal(statSync(directory(session)).mode & 0o077, 0);
  assert.deepEqual(readdirSync(directory(session)), ['agent.sock']);
  const code = cli(['pair', session]).trim();
  const [, port, key] = code.split('.');
  const base = 'http://127.0.0.1:' + port;
  const post = (path, body = null, token = key, headers = {}) =>
    nativeFetch(base + path, {
      method: 'POST',
      headers: {
        Origin: dev ? local : origin,
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
    });
  async function cleaned() {
    await until(() => !existsSync(directory(session)));
    await assert.rejects(fetch(base + '/status'));
    pending.delete(session);
  }
  return { session, base, code, post, cleaned };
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
try {
  const one = start();
  const { session, base, post } = one;
  const req = request(base + '/pair', { headers: { Host: 'example.invalid', Origin: origin } });
  const spoof = once(req, 'response');
  req.end();
  const [refused] = await spoof;
  assert.equal(refused.statusCode, 403);
  refused.resume();
  const preflight = await fetch(base + '/pair', {
    method: 'OPTIONS',
    headers: {
      Origin: origin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization, content-type',
    },
  });
  assert.equal(preflight.status, 204);
  const maxAge = Number(preflight.headers.get('access-control-max-age'));
  assert(maxAge > 0 && maxAge <= 20);
  assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
  for (const bad of ['null', 'https://example.invalid', local, origin + '.invalid']) {
    const res = await post('/pair', { include: false }, undefined, { Origin: bad });
    assert.equal(res.status, 403);
    assert(!res.headers.has('access-control-allow-origin'));
  }
  assert.equal((await post('/pair', { include: false }, 'wrong')).status, 403);
  assert.equal(
    (await post('/pair', { include: false }, undefined, { 'Content-Type': 'text/plain' })).status,
    400,
  );
  assert.equal((await post('/pair', 'x'.repeat(400))).status, 400);
  const { token } = await (await post('/pair', { include: false })).json();
  assert(token);
  assert.equal((await post('/pair', { include: false })).status, 403);
  cli(['pair', session], '', false);
  for (const path of [
    '/',
    '/arcane-engine/',
    '/agent.sock',
    '/reply',
    '/wait',
    '/ack',
    '/status?test',
  ]) {
    assert.equal((await post(path, null, token)).status, 404);
  }
  assert.equal((await post('/status')).status, 403);
  const id = 'a'.repeat(32);
  const raw = JSON.parse(cli(['cast', '--question-stdin', '--locale', 'en'], question));
  const reading = replayRecord(raw, 'en', false);
  const submit = (body) => post('/reading', body, token);
  assert.equal((await submit({ id, reading: raw })).status, 422);
  assert.equal((await submit({ id, reading: { ...reading, citations: [] } })).status, 400);
  assert.equal((await submit('x'.repeat(131073))).status, 400);
  const broken = wait(session, true);
  await delay(150);
  assert.equal((await submit({ id, reading })).status, 200);
  assert.equal((await broken).status, 1);
  assert.equal((await (await post('/status', null, token)).json()).received, false);
  cli(['reply', session, id], 'too early', false);
  assert.equal((await submit({ id, reading })).status, 200);
  assert.equal((await submit({ id: 'b'.repeat(32), reading })).status, 409);
  const result = JSON.parse(cli(['wait', session]));
  assert.deepEqual(result, { id, reading });
  assert(!JSON.stringify(result).includes(question));
  assert.equal((await (await post('/status', null, token)).json()).received, true);
  cli(['wait', session], '', false);
  cli(['reply', session, 'b'.repeat(32)], 'wrong', false);
  cli(['reply', session, id], 'x'.repeat(32769), false);
  cli(['reply', session, id], ' ', false);
  cli(['reply', session, id], 'test transport');
  cli(['reply', session, id], 'duplicate', false);
  assert.equal((await (await post('/status', null, token)).json()).answer, 'test transport');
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
    const headers = new Headers(init?.headers);
    headers.set('Origin', local);
    return nativeFetch(url, { ...init, headers });
  };
  for (const flags of [
    [],
    ['--numbers', '8,4'],
    ['--system', 'tarot', '--locale', 'en'],
    ['--system', 'tarot', '--spread', 'single'],
  ]) {
    const dev = start(true);
    assert.equal(
      (await dev.post('/pair', { include: true }, undefined, { Origin: origin })).status,
      403,
    );
    const link = new AgentLink();
    const input = JSON.parse(cli(['cast', '--question-stdin', ...flags], question));
    const waiting = wait(dev.session);
    await link.pair(dev.code, true);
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
    const received = await waiting;
    assert.equal(received.status, 0);
    const packet = JSON.parse(received.result);
    assert.deepEqual(packet.reading, input);
    cli(['reply', dev.session, packet.id], 'transport fixture');
    await until(() => link.snapshot().phase === 'answered');
    assert.equal(link.snapshot().answer, 'transport fixture');
    await link.disconnect();
    assert.equal(link.snapshot().phase, 'off');
    await dev.cleaned();
  }
  globalThis.fetch = nativeFetch;
  // Hold an output callback open past the former 15-second receipt lease.
  const slow = start(false, 40);
  const slowToken = (await (await slow.post('/pair', { include: false })).json()).token;
  assert.equal((await slow.post('/reading', { id, reading }, slowToken)).status, 200);
  const slowStatus = () => JSON.parse(cli(['status', slow.session, id]));
  await agentCommand(['wait', slow.session], async (text) => {
    assert.deepEqual(JSON.parse(text), { id, reading });
    await delay(15500);
    assert.equal(slowStatus().received, false);
    cli(['wait', slow.session], '', false);
  });
  assert.deepEqual(slowStatus(), { id, received: true, answered: false });
  cli(['status', slow.session, 'f'.repeat(32)], '', false);
  cli(['reply', slow.session, id], 'slow output fixture');
  assert.equal(slowStatus().answered, true);
  cli(['cancel', slow.session]);
  await slow.cleaned();

  const lost = start();
  const lostToken = (await (await lost.post('/pair', { include: false })).json()).token;
  assert.equal((await lost.post('/reading', { id, reading }, lostToken)).status, 200);
  await assert.rejects(
    agentCommand(['wait', lost.session], async (text) => {
      assert.equal(JSON.parse(text).id, id);
      cli(['cancel', lost.session]);
      await lost.cleaned();
    }),
    { code: 'ACK_UNKNOWN' },
  );
  const cancelled = start();
  const blocked = wait(cancelled.session);
  await delay(150);
  cli(['cancel', cancelled.session]);
  assert.equal((await blocked).status, 1);
  await cancelled.cleaned();
  const expired = start(false, 1);
  assert.equal((await wait(expired.session)).status, 1);
  await expired.cleaned();
  console.log(
    'Passed agent transport, four methods, pairing, redaction, CORS, invalid input, EPIPE recovery, slow output, ACK loss, cancel and expiry.',
  );
} finally {
  globalThis.fetch = nativeFetch;
  for (const session of pending) if (existsSync(directory(session))) cli(['cancel', session]);
}
