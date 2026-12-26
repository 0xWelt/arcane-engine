import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vite-plus/test';
import { LocaleProvider } from '../i18n/context.tsx';
import { castZhouyi } from '../systems/zhouyi/cast.ts';
import { castTarot } from '../systems/tarot/cast.ts';
import { AgentPanel, Interpretation } from './AgentPanel.tsx';
import { AgentLink, pairingInstruction, parseCode } from './agent.ts';
import { ReadingActions } from './ReadingActions.tsx';

it('offers bilingual opt-in sharing without leaking the question into controls', () => {
  const record = { ...castTarot({ question: 'private' }), id: 'local' };
  for (const initial of ['en', 'zh-Hans'] as const) {
    const html = renderToStaticMarkup(
      createElement(LocaleProvider, { initial }, createElement(ReadingActions, { record })),
    );
    expect(html).toContain(initial === 'en' ? 'Copy for AI interpretation' : '复制给 AI 解读');
    expect(html).toContain('type="checkbox"');
    expect(html).not.toMatch(/checked|private/);
  }
});

const code = 'AE1.54044.' + 'x'.repeat(43);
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
  expect(html).toContain('连接本地 Agent');
  const record = { ...castTarot({ question: 'private' }), id: 'a' };
  link.submit(record, link.snapshot());
  await link.pair('https://example.org', false);
  expect(fetch).not.toHaveBeenCalled();
  expect(parseCode(code, page).base).toBe('http://127.0.0.1:54044');
  for (const bad of [
    'url',
    'AE1.80.' + 'x'.repeat(43),
    code + '?x',
    code.replace('54044', '70000'),
  ])
    expect(() => parseCode(bad, page)).toThrow();
  expect(() => parseCode(code, { ...page, pathname: '/other/' })).toThrow();
  expect(() => parseCode(code, { ...page, origin: 'https://example.org' })).toThrow();
});

it('binds the next completed cast, retries the same sanitized payload, and checks disconnect receipts', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ token: 'y'.repeat(43), expires: Date.now() + 60000 }))
    .mockRejectedValueOnce(new Error())
    .mockImplementationOnce((_url, init) => Response.json({ accepted: JSON.parse(init.body).id }))
    .mockResolvedValueOnce(Response.json({ closed: false }))
    .mockResolvedValueOnce(Response.json({ closed: true }));
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  const stale = link.snapshot();
  await link.pair(code, false);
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
    .mockResolvedValueOnce(Response.json({ token: 'y'.repeat(43), expires: Date.now() + 3000 }))
    .mockImplementationOnce((_url, init) => Response.json({ accepted: JSON.parse(init.body).id }))
    .mockResolvedValueOnce(Response.json({ id: 'wrong', received: true, answer: 'wrong reading' }));
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  await link.pair(code, true);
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
      const official = pairingInstruction({ ...page, pathname: path }, en);
      expect(official).toContain('https://github.com/0xWelt/arcane-engine');
      expect(official).not.toContain('--dev-port');
    }
    for (const [port, path] of [
      [43817, '/arcane-engine/tarot'],
      [43123, '/'],
      [1024, '/zhouyi/'],
      [65535, '/arcane-engine/'],
    ] as const) {
      const testPage = new URL('http://127.0.0.1:' + port + path + '?test=never-copy#secret');
      const message = pairingInstruction(testPage, en);
      expect(message).toContain('vp exec node bin/arcane-engine.js connect --dev-port ' + port);
      expect(message).not.toMatch(/官网|github|never-copy|secret/);
      expect(parseCode(code, testPage).base).toBe('http://127.0.0.1:54044');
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
    expect(pairingInstruction(address, false)).toBeNull();
    expect(() => parseCode(code, address)).toThrow();
    const markup = renderToStaticMarkup(
      createElement(AgentPanel, { link, state: link.snapshot() }),
    );
    expect(markup).toContain('当前地址不支持配对');
    expect(markup).not.toContain('<button');
    await link.pair(code, false);
  }
  vi.stubGlobal('location', page);
  vi.stubGlobal('window', { top: {}, self: {} });
  await link.pair(code, false);
  expect(fetch).not.toHaveBeenCalled();
});

it('asks for a fresh copy of malformed codes before requesting any permissions', async () => {
  const fetch = vi.fn().mockRejectedValue(new Error());
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('location', page);
  const link = new AgentLink();
  for (const bad of ['', 'A', 'AE1.1.invalid', code + ' extra', 'https://example.invalid']) {
    await link.pair(bad, true);
    expect(link.snapshot()).toEqual({ phase: 'malformed', include: false });
    for (const initial of ['zh-Hans', 'en'] as const) {
      const html = renderToStaticMarkup(
        createElement(
          LocaleProvider,
          { initial },
          createElement(AgentPanel, { link, state: link.snapshot() }),
        ),
      );
      expect(html).toContain(initial === 'en' ? 'Copy the complete code' : '重新复制完整配对码');
      expect(html).not.toMatch(/permission|访问权限/);
    }
  }
  expect(fetch).not.toHaveBeenCalled();
  await link.pair(code, false);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(link.snapshot().phase).toBe('invalid');
});

it.each([true, false])(
  'keeps the first coin reading after the four-second status failure (include=%s)',
  async (include) => {
    vi.useFakeTimers();
    vi.stubGlobal('location', page);
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ token: 'y'.repeat(43), expires: Date.now() + 60000 }))
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementationOnce((_url, init) =>
        Response.json({ accepted: JSON.parse(init.body).id }),
      );
    vi.stubGlobal('fetch', fetch);
    const link = new AgentLink();
    await link.pair(code, include);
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
    url.endsWith('/pair')
      ? Response.json({ token: 'y'.repeat(43), expires: Date.now() + 1000 })
      : Response.json({ closed: true }),
  );
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  const record = { ...castZhouyi({ question: 'private' }), id: 'aborted' };
  await link.pair(code, true);
  const interrupted = link.snapshot();
  link.abortCast(interrupted);
  link.submit(record, interrupted);
  await vi.advanceTimersByTimeAsync(0);
  expect(link.snapshot().phase).toBe('off');
  await link.pair(code, true);
  const old = link.snapshot();
  await link.disconnect();
  await link.pair(code, false);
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
      url.endsWith('/pair')
        ? Response.json({ token: 'z'.repeat(43), expires: Date.now() + 60000 })
        : Response.json({ id: null }),
    );
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  const pending = link.pair(code, true);
  return {
    fetch,
    link,
    pending,
    signal: fetch.mock.calls[0][1].signal,
    respond: () => respond(Response.json({ token: 'q'.repeat(43), expires: Date.now() + 8000 })),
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
      await vi.advanceTimersByTimeAsync(89999);
      expect(signal?.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
    }
    expect(signal?.aborted).toBe(true);
    expect(link.snapshot()).toEqual({
      phase: reason === 'cancel' ? 'off' : 'timeout',
      include: false,
    });
    await link.pair(code, false);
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
    if (path === '/pair')
      return Response.json({ token: 'y'.repeat(43), expires: Date.now() + 150000 });
    await new Promise<void>((done) => waiting.push(done));
    if (path === '/reading') {
      const body = JSON.parse(init.body as string);
      expect(body.reading.question).toBe('first');
      return Response.json({ accepted: body.id });
    }
    return Response.json({ id: null });
  });
  vi.stubGlobal('fetch', fetch);
  try {
    const link = new AgentLink();
    await link.pair(code, true);
    const ticket = link.snapshot();
    await vi.advanceTimersByTimeAsync(50000);
    link.submit({ ...castTarot({ question: 'first' }), id: 'a' }, ticket);
    link.submit({ ...castTarot({ question: 'next' }), id: 'b' }, ticket);
    expect(paths).toEqual(['/pair', '/status']);
    expect(link.snapshot()).toMatchObject({ phase: 'sending', recordId: 'a' });
    waiting.shift()!();
    await vi.advanceTimersByTimeAsync(50000);
    expect(paths).toEqual(['/pair', '/status', '/reading']);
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
    if (url.endsWith('/pair'))
      return Response.json({ token: 'y'.repeat(43), expires: Date.now() + 60000 });
    if (url.endsWith('/disconnect')) return Response.json({ closed: true });
    await new Promise<void>((done) => {
      release = done;
    });
    return Response.json({ id: null });
  });
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  await link.pair(code, true);
  await vi.advanceTimersByTimeAsync(4000);
  link.submit({ ...castTarot({ question: 'do not send' }), id: 'a' }, link.snapshot());
  await link.disconnect();
  expect(fetch.mock.calls[1][1].signal?.aborted).toBe(true);
  release();
  await vi.advanceTimersByTimeAsync(10000);
  expect(link.snapshot().phase).toBe('off');
  expect(fetch).toHaveBeenCalledTimes(3);
});
