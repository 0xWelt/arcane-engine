import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vite-plus/test';
import { LocaleProvider } from '../i18n/context.tsx';
import { castZhouyi } from '../systems/zhouyi/cast.ts';
import { castTarot } from '../systems/tarot/cast.ts';
import { AgentPanel, Interpretation } from './AgentPanel.tsx';
import { AgentLink, pairingInstruction } from './agent.ts';
import { ReadingActions } from './ReadingActions.tsx';

it('offers bilingual opt-in sharing without leaking the question into controls', () => {
  const record = { ...castTarot({ question: 'private' }), id: 'local' };
  for (const initial of ['en', 'zh-Hans'] as const) {
    const html = renderToStaticMarkup(
      createElement(
        LocaleProvider,
        { initial },
        createElement(ReadingActions, { record, linked: false, onNew: vi.fn(), onReplay: vi.fn() }),
      ),
    );
    expect(html).toContain(initial === 'en' ? 'Copy for AI' : '复制给 AI');
    expect(html).toContain(initial === 'en' ? 'Copy with my question' : '复制给 AI · 含问题');
    expect(html).not.toContain('type="checkbox"');
    expect(html).not.toMatch(/checked|private/);
  }
});

import { invite } from './bridge.fixture.ts';
vi.mock('./bridge.ts', () => import('./bridge.fixture.ts'));
const sha = '1'.repeat(40);
const page = { origin: 'https://0xwelt.github.io', pathname: '/arcane-engine/tarot' };
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('offers pairing without connecting until explicitly requested', async () => {
  const link = new AgentLink();
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('location', page);
  const html = renderToStaticMarkup(createElement(AgentPanel, { link, state: link.snapshot() }));
  expect(html).toContain('连接 Agent');
  const record = { ...castTarot({ question: 'private' }), id: 'a' };
  link.submit(record, link.snapshot());
  await link.connect({ ...invite, publicKey: 'https://example.org' }, false);
  expect(fetch).not.toHaveBeenCalled();
  expect(pairingInstruction(page, false, invite.publicKey, 'main')).toBeNull();
  expect(pairingInstruction(page, false, invite.publicKey + '; echo bad', sha)).toBeNull();
});

it('binds the next completed cast, retries the same sanitized payload, and checks disconnect receipts', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ expires: Date.now() + 60000 }))
    .mockRejectedValueOnce(new Error())
    .mockImplementationOnce((_url, init) => Response.json({ accepted: JSON.parse(init.body).id }))
    .mockResolvedValueOnce(Response.json({ closed: false }))
    .mockResolvedValueOnce(Response.json({ closed: true }));
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  const stale = link.snapshot();
  await link.connect(invite, false);
  const ready = link.snapshot();
  const record = { ...castTarot({ question: 'private', locale: 'en' }), id: 'a' };
  link.submit(record, stale);
  expect(fetch).toHaveBeenCalledTimes(1);
  link.submit(record, ready);
  link.submit({ ...record, id: 'b' }, ready);
  await vi.advanceTimersByTimeAsync(0);
  expect(link.snapshot().phase).toBe('failed');
  link.retry();
  await vi.advanceTimersByTimeAsync(0);
  expect(link.snapshot()).toMatchObject({ phase: 'waiting', recordId: 'a' });
  const payload = fetch.mock.calls[1][1].body;
  expect(payload).toBe(fetch.mock.calls[2][1].body);
  expect(payload).not.toContain('private');
  expect(JSON.parse(payload).reading.locale).toBe('en');
  await link.disconnect();
  expect(link.snapshot().phase).toBe('uncertain');
  await link.disconnect();
  expect(link.snapshot().phase).toBe('off');
  await vi.advanceTimersByTimeAsync(65000);
  expect(fetch).toHaveBeenCalledTimes(5);
});

it('renders only the matching answer as inert text', () => {
  const state = {
    phase: 'answered',
    include: false,
    recordId: 'first',
    answer: '<img src=x> [link](https://example.com)',
  } as const;
  const render = (id: string) => renderToStaticMarkup(createElement(Interpretation, { state, id }));
  expect(render('other')).toBe('');
  expect(render('first')).toContain('&lt;img src=x&gt;');
  expect(render('first')).not.toMatch(/<img|<a /);
});

it('expires locally and ignores stale status responses for another request', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ expires: Date.now() + 3000 }))
    .mockImplementationOnce((_url, init) => Response.json({ accepted: JSON.parse(init.body).id }))
    .mockResolvedValueOnce(Response.json({ id: 'wrong', received: true, answer: 'wrong reading' }));
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  await link.connect(invite, true);
  link.submit({ ...castTarot({ question: 'test' }), id: 'a' }, link.snapshot());
  await vi.advanceTimersByTimeAsync(1300);
  expect(link.snapshot().phase).toBe('failed');
  expect(link.snapshot().answer).toBeUndefined();
  await vi.advanceTimersByTimeAsync(2000);
  expect(link.snapshot().phase).toBe('expired');
  await link.disconnect();
  expect(fetch).toHaveBeenCalledTimes(3);
});

it('gives the exact developer command only on valid loopback desk routes', () => {
  for (const en of [true, false]) {
    for (const path of ['/arcane-engine/', '/arcane-engine/zhouyi', '/arcane-engine/tarot/']) {
      const official = pairingInstruction({ ...page, pathname: path }, en, invite.publicKey, sha);
      expect(official).toContain(
        `https://raw.githubusercontent.com/0xWelt/arcane-engine/${sha}/.agents/skills/arcane-engine/SKILL.md`,
      );
      expect(official).not.toContain('--dev-port');
    }
    for (const [port, path] of [
      [43817, '/arcane-engine/tarot'],
      [43123, '/'],
      [1024, '/zhouyi/'],
      [65535, '/arcane-engine/'],
    ] as const) {
      const testPage = new URL('http://127.0.0.1:' + port + path + '?test=never-copy#secret');
      const message = pairingInstruction(testPage, en, invite.publicKey, sha);
      expect(message).toContain(
        'node src/run-cli.ts connect --invite ' + invite.publicKey + ' --dev-port ' + port,
      );
      expect(message).not.toMatch(/官网|github|never-copy|secret/);
    }
  }
});

it('neither prompts nor fetches for unrelated sites, invalid ports, paths and framed desks', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  const unsupported = [
    ...[
      'http://localhost:43817',
      'http://127.0.0.1:80',
      'http://127.0.0.1:1023',
      'http://127.0.0.1:65536',
      'http://127.0.0.1:043817',
      'http://127.0.0.1:43817; echo unsafe',
      'http://127.0.0.1:43817.example.org',
      'https://127.0.0.1:43817',
      'http://[::1]:43817',
      'https://0xwelt.github.io.evil.test',
      'null',
    ].map((origin) => ({ ...page, origin })),
    { ...page, pathname: '/arcane-engine//' },
    { ...page, pathname: '/another-project/' },
    { origin: 'http://127.0.0.1:43817', pathname: '/other' },
  ];
  for (const address of unsupported) {
    vi.stubGlobal('location', address);
    expect(pairingInstruction(address, false, invite.publicKey, sha)).toBeNull();
    const markup = renderToStaticMarkup(
      createElement(AgentPanel, { link, state: link.snapshot() }),
    );
    expect(markup).toContain('当前地址不支持连接');
    expect(markup).not.toContain('<button');
    await link.connect(invite, false);
  }
  vi.stubGlobal('location', page);
  vi.stubGlobal('window', { top: {}, self: {} });
  await link.connect(invite, false);
  expect(fetch).not.toHaveBeenCalled();
});

it('retries only the greeting while the agent starts and rejects an unrelated listener', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json(null))
    .mockRejectedValueOnce(new Error());
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  const pending = link.connect(invite, true);
  await vi.advanceTimersByTimeAsync(2999);
  expect(link.snapshot().phase).toBe('pairing');
  await vi.advanceTimersByTimeAsync(1);
  expect(await pending).toBe(false);
  expect(link.snapshot()).toEqual({ phase: 'invalid', include: false });
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(
    Array(2).fill('http://127.0.0.1:43124/hello'),
  );
});

it.each([true, false])(
  'keeps the first coin reading after the four-second status failure (include=%s)',
  async (include) => {
    vi.useFakeTimers();
    vi.stubGlobal('location', page);
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ expires: Date.now() + 60000 }))
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementationOnce((_url, init) =>
        Response.json({ accepted: JSON.parse(init.body).id }),
      );
    vi.stubGlobal('fetch', fetch);
    const link = new AgentLink();
    await link.connect(invite, include);
    const start = link.snapshot();
    const a = { ...castZhouyi({ question: 'first-private', rng: () => 0 }), id: 'a' };
    const b = { ...castZhouyi({ question: 'second-private', rng: () => 1 }), id: 'b' };
    await vi.advanceTimersByTimeAsync(4000);
    expect(link.snapshot().phase).toBe('failed');
    await vi.advanceTimersByTimeAsync(1640);
    link.submit(a, start);
    expect(link.snapshot()).toMatchObject({ phase: 'failed', recordId: 'a' });
    link.retry();
    link.submit(b, link.snapshot());
    await vi.advanceTimersByTimeAsync(0);
    expect(link.snapshot()).toMatchObject({ phase: 'waiting', recordId: 'a' });
    expect(fetch).toHaveBeenCalledTimes(3);
    const payload = fetch.mock.calls[2][1].body;
    expect(JSON.parse(payload).reading).toMatchObject({
      question: include ? 'first-private' : '',
      detail: a.detail,
    });
    expect(payload).not.toContain('second-private');
  },
);

it('does not transfer permission on interruption, disconnection, expiry or re-pairing', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  const fetch = vi.fn(async (url: string) =>
    url.endsWith('/hello')
      ? Response.json({ expires: Date.now() + 1000 })
      : Response.json({ closed: true }),
  );
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  const record = { ...castZhouyi({ question: 'private' }), id: 'aborted' };
  await link.connect(invite, true);
  const interrupted = link.snapshot();
  link.abortCast(interrupted);
  link.submit(record, interrupted);
  await vi.advanceTimersByTimeAsync(0);
  expect(link.snapshot().phase).toBe('off');
  await link.connect(invite, true);
  const old = link.snapshot();
  await link.disconnect();
  await link.connect(invite, false);
  const current = link.snapshot();
  link.submit(record, old);
  link.abortCast(old);
  expect(link.snapshot()).toBe(current);
  await vi.advanceTimersByTimeAsync(1001);
  link.submit(record, current);
  expect(link.snapshot().phase).toBe('expired');
  expect(fetch.mock.calls.some(([path]) => path.endsWith('/reading'))).toBe(false);
});

function delayedPair() {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  let respond!: (response: Response) => void;
  const delayed = new Promise<Response>((resolve) => {
    respond = resolve;
  });
  const fetch = vi
    .fn<(url: string, init: RequestInit) => Promise<Response>>()
    .mockReturnValueOnce(delayed)
    .mockImplementation(async (url) =>
      url.endsWith('/hello')
        ? Response.json({ expires: Date.now() + 60000 })
        : Response.json({ id: null, waiting: true }),
    );
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  const pending = link.connect(invite, true);
  return {
    fetch,
    link,
    pending,
    signal: fetch.mock.calls[0][1].signal,
    respond: () => respond(Response.json({ expires: Date.now() + 8000 })),
  };
}

it('gives initial permission more than 10s without extending server expiry', async () => {
  const { link, respond, pending, signal } = delayedPair();
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  try {
    await vi.advanceTimersByTimeAsync(11000);
    expect(signal?.aborted).toBe(false);
    expect(link.snapshot().phase).toBe('pairing');
    respond();
    await pending;
    expect(link.snapshot().phase).toBe('ready');
    await vi.advanceTimersByTimeAsync(4000);
    expect(timeout).toHaveBeenCalledWith(90000);
    await vi.advanceTimersByTimeAsync(4000);
    expect(link.snapshot().phase).toBe('expired');
  } finally {
    timeout.mockRestore();
  }
});

it.each(['cancel', 'timeout'])(
  'ignores a late pair response after %s even if a new session is ready',
  async (reason) => {
    const { link, fetch, pending, signal, respond } = delayedPair();
    const stale = link.snapshot();
    if (reason === 'cancel') link.cancelPair();
    else {
      await vi.advanceTimersByTimeAsync(299999);
      expect(signal?.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
    }
    expect(signal?.aborted).toBe(true);
    expect(link.snapshot()).toEqual({
      phase: reason === 'cancel' ? 'off' : 'timeout',
      include: false,
    });
    await link.connect(invite, false);
    const next = link.snapshot();
    expect(next).toMatchObject({ phase: 'ready', include: false });
    respond();
    await pending;
    link.submit({ ...castZhouyi({ question: 'cancelled' }), id: 'discarded' }, stale);
    expect(link.snapshot()).toBe(next);
    expect(fetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(8500);
    expect(link.snapshot()).toBe(next);
    expect(fetch.mock.calls.filter(([url]) => url.endsWith('/reading'))).toHaveLength(0);
  },
);

it('queues exactly one cast behind a slow permission prompt and restores the 10s polling bound', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  const waiting: (() => void)[] = [];
  const paths: string[] = [];
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    paths.push(path);
    if (path === '/hello') return Response.json({ expires: Date.now() + 150000 });
    await new Promise<void>((done) => waiting.push(done));
    if (path === '/reading') {
      const body = JSON.parse(init.body as string);
      expect(body.reading.question).toBe('first');
      return Response.json({ accepted: body.id });
    }
    return Response.json({ id: null, waiting: true });
  });
  vi.stubGlobal('fetch', fetch);
  try {
    const link = new AgentLink();
    await link.connect(invite, true);
    const ticket = link.snapshot();
    await vi.advanceTimersByTimeAsync(50000);
    link.submit({ ...castTarot({ question: 'first' }), id: 'a' }, ticket);
    link.submit({ ...castTarot({ question: 'next' }), id: 'b' }, ticket);
    expect(paths).toEqual(['/hello', '/status']);
    expect(link.snapshot()).toMatchObject({ phase: 'sending', recordId: 'a' });
    waiting.shift()!();
    await vi.advanceTimersByTimeAsync(50000);
    expect(paths).toEqual(['/hello', '/status', '/reading']);
    waiting.shift()!();
    await vi.advanceTimersByTimeAsync(1200);
    expect(link.snapshot().phase).toBe('waiting');
    expect(timeout.mock.calls.map(([n]) => n)).toEqual([90000, 90000, 10000]);
    await vi.advanceTimersByTimeAsync(50000);
    expect(link.snapshot().phase).toBe('expired');
    expect(fetch.mock.calls[3][1].signal?.aborted).toBe(true);
  } finally {
    timeout.mockRestore();
  }
});

it('aborts a slow status check on disconnect and ignores its late reply', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  let release!: () => void;
  const fetch = vi.fn(async (url: string, _init: RequestInit) => {
    if (url.endsWith('/hello')) return Response.json({ expires: Date.now() + 60000 });
    if (url.endsWith('/disconnect')) return Response.json({ closed: true });
    await new Promise<void>((done) => {
      release = done;
    });
    return Response.json({ id: null, waiting: true });
  });
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  await link.connect(invite, true);
  await vi.advanceTimersByTimeAsync(4000);
  link.submit({ ...castTarot({ question: 'do not send' }), id: 'a' }, link.snapshot());
  await link.disconnect();
  expect(fetch.mock.calls[1][1].signal?.aborted).toBe(true);
  release();
  await vi.advanceTimersByTimeAsync(10000);
  expect(link.snapshot().phase).toBe('off');
  expect(fetch).toHaveBeenCalledTimes(3);
});

it('localizes all connection statuses, tool labels and accessible button names', () => {
  vi.stubGlobal('location', page);
  const link = new AgentLink();
  const labels = {
    off: ['连接 Agent', 'Connect agent'],
    pairing: ['连接中…', 'Connecting…'],
    invalid: ['连接 Agent', 'Connect agent'],
    timeout: ['重新连接', 'Reconnect'],
    ready: ['已连接', 'Connected'],
    checking: ['正在检查', 'Checking…'],
    sending: ['发送中…', 'Sending…'],
    waiting: ['等待接收', 'Awaiting agent'],
    unclaimed: ['接收暂停', 'Delivery paused'],
    received: ['等待解读', 'Interpreting…'],
    answered: ['解读已送达', 'Reading ready'],
    failed: ['检查连接', 'Check access'],
    closing: ['正在断开', 'Disconnecting…'],
    uncertain: ['请检查连接', 'Check agent'],
    expired: ['重新连接', 'Reconnect'],
  };
  for (const phase of Object.keys(labels) as (keyof typeof labels)[]) {
    const connected = !['off', 'invalid', 'pairing', 'timeout', 'expired'].includes(phase);
    for (const agent of ['codex', 'claude-code', 'local'] as const) {
      for (const initial of ['zh-Hans', 'en'] as const) {
        const state = { phase, include: false, agent };
        const html = renderToStaticMarkup(
          createElement(LocaleProvider, { initial }, createElement(AgentPanel, { link, state })),
        );
        const en = initial === 'en';
        const name = {
          codex: 'Codex',
          'claude-code': 'Claude Code',
          local: en ? 'Local agent' : '本地 Agent',
        }[agent];
        const label = labels[phase][en ? 1 : 0] + (connected ? ' · ' + name : '');
        expect(html).toContain('aria-label="' + label + '"');
        expect(html).toContain('<span>' + label + '</span>');
        if (en) expect(html).not.toMatch(/[\u4e00-\u9fff]/);
        if (!connected) expect(html).not.toMatch(/Codex|Claude Code/);
      }
    }
  }
});

it('localizes short source headings without editing reply text or inventing a tool name', () => {
  const answer = '原话 “The Fool” · 引文不变';
  for (const initial of ['zh-Hans', 'en'] as const) {
    const en = initial === 'en';
    for (const agent of ['codex', 'claude-code', 'local', undefined] as const) {
      const state = {
        phase: 'answered',
        agent,
        answer,
        recordId: 'first',
        include: false,
      } as const;
      const html = renderToStaticMarkup(
        createElement(
          LocaleProvider,
          { initial },
          createElement(Interpretation, { id: 'first', state }),
        ),
      );
      const name = agent === 'codex' ? 'Codex' : agent === 'claude-code' ? 'Claude Code' : null;
      const title = name
        ? en
          ? 'Reading by ' + name
          : name + ' 解读'
        : en
          ? 'Agent interpretation'
          : 'Agent 解读';
      expect(html).toContain('<h2>' + title + '</h2>');
      expect(html).toContain('<p>' + answer + '</p>');
    }
  }
});

it('detects a dropped wait and resumes only the accepted reading without resubmission', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  let id = '';
  let waiting = false;
  let received = false;
  let answer: string | null = null;
  const paths: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    paths.push(path);
    if (path === '/hello') return Response.json({ expires: Date.now() + 60000 });
    if (path === '/reading') {
      id = JSON.parse(init.body as string).id;
      return Response.json({ accepted: id });
    }
    return Response.json({ id, waiting, received, answer });
  });
  const link = new AgentLink();
  await link.connect(invite, true);
  const ticket = link.snapshot();
  const first = { ...castTarot({ question: 'first' }), id: 'first' };
  link.submit(first, ticket);
  await vi.advanceTimersByTimeAsync(1200);
  expect(link.snapshot()).toMatchObject({ phase: 'unclaimed', recordId: 'first' });
  for (const initial of ['zh-Hans', 'en'] as const) {
    const state = link.snapshot();
    const html = renderToStaticMarkup(
      createElement(
        LocaleProvider,
        { initial },
        createElement(Interpretation, { state, id: 'first' }),
      ),
    );
    expect(html).toContain(initial === 'en' ? 'resumes automatically' : '自动继续');
    expect(html).not.toMatch(/Delivered|已送达|first/);
  }
  link.submit({ ...first, id: 'other', question: 'unrelated' }, link.snapshot());
  link.retry();
  waiting = true;
  await vi.advanceTimersByTimeAsync(1200);
  expect(link.snapshot().phase).toBe('waiting');
  received = true;
  waiting = false;
  await vi.advanceTimersByTimeAsync(1200);
  expect(link.snapshot().phase).toBe('received');
  answer = 'read this one only';
  await vi.advanceTimersByTimeAsync(1200);
  expect(link.snapshot()).toMatchObject({ phase: 'answered', recordId: 'first', answer });
  expect(paths).toEqual(['/hello', '/reading', '/status', '/status', '/status', '/status']);
});

it('only checks status on retry after the local service accepted a record', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  let accepted = '';
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ expires: Date.now() + 60000 }))
    .mockImplementationOnce((_url, init) => {
      accepted = JSON.parse(init.body).id;
      return Response.json({ accepted });
    })
    .mockRejectedValueOnce(new Error('network interrupted'))
    .mockImplementation(() => Response.json({ id: accepted, received: false, waiting: false }));
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  await link.connect(invite, false);
  link.submit({ ...castTarot({ question: 'private' }), id: 'original' }, link.snapshot());
  await vi.advanceTimersByTimeAsync(1200);
  expect(link.snapshot().phase).toBe('failed');
  link.retry();
  await vi.advanceTimersByTimeAsync(0);
  expect(link.snapshot()).toMatchObject({ phase: 'unclaimed', recordId: 'original' });
  expect(fetch.mock.calls.map(([url]) => new URL(url).pathname)).toEqual([
    '/hello',
    '/reading',
    '/status',
    '/status',
  ]);
  await vi.advanceTimersByTimeAsync(60000);
  expect(link.snapshot().phase).toBe('expired');
});
