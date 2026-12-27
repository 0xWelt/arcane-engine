import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vite-plus/test';
import { LocaleProvider } from '../i18n/context.tsx';
import { castZhouyi } from '../systems/zhouyi/cast.ts';
import { castTarot } from '../systems/tarot/cast.ts';
import { AgentPanel, Interpretation } from './AgentPanel.tsx';
import { AgentLink, pairingInstruction } from './agent.ts';
import { ReadingActions } from './ReadingActions.tsx';

it('offers one bilingual copy action without leaking the question into controls', () => {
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
    expect(html).not.toContain(initial === 'en' ? 'Copy with my question' : '复制给 AI · 含问题');
    expect(html).not.toContain('type="checkbox"');
    expect(html).not.toMatch(/checked|private/);
  }
});

import { parseInvitation } from '../lib/invitation.ts';
import { invite } from './bridge.fixture.ts';
vi.mock('./bridge.ts', () => import('./bridge.fixture.ts'));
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
  expect(html).toContain('未连接');
  const record = { ...castTarot({ question: 'private' }), id: 'a' };
  link.submit(record, link.snapshot());
  await link.connect({ ...invite, publicKey: 'https://example.org' });
  expect(fetch).not.toHaveBeenCalled();
  expect(pairingInstruction(page, false, invite.publicKey + '; echo bad')).toBeNull();
});

it('binds each completed cast, retries the same original payload, and checks disconnect receipts', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ expires: Date.now() + 60000 }))
    .mockRejectedValueOnce(new Error())
    .mockImplementationOnce((_url, init) =>
      Response.json({ waiting: true, accepted: JSON.parse(init.body).id }),
    )
    .mockResolvedValueOnce(Response.json({ closed: false }))
    .mockResolvedValueOnce(Response.json({ closed: true }));
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  const stale = link.snapshot();
  await link.connect(invite);
  const ready = link.snapshot();
  const record = { ...castTarot({ question: 'private', locale: 'en' }), id: 'a' };
  link.submit(record, stale);
  expect(fetch).toHaveBeenCalledTimes(1);
  link.submit(record, ready);
  link.submit(record, ready);
  await vi.advanceTimersByTimeAsync(0);
  expect(link.snapshot().phase).toBe('failed');
  link.retry();
  await vi.advanceTimersByTimeAsync(0);
  expect(link.reading('a')).toMatchObject({ phase: 'waiting', recordId: 'a' });
  const payload = fetch.mock.calls[1][1].body;
  expect(payload).toBe(fetch.mock.calls[2][1].body);
  expect(JSON.parse(payload).reading.question).toBe('private');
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
    .mockImplementationOnce((_url, init) =>
      Response.json({ waiting: true, accepted: JSON.parse(init.body).id }),
    )
    .mockResolvedValueOnce(Response.json({ id: 'wrong', received: true, answer: 'wrong reading' }));
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  await link.connect(invite);
  link.submit({ ...castTarot({ question: 'test' }), id: 'a' }, link.snapshot());
  await vi.advanceTimersByTimeAsync(1300);
  expect(link.snapshot().phase).toBe('failed');
  expect(link.reading('a')?.answer).toBeUndefined();
  await vi.advanceTimersByTimeAsync(2000);
  expect(link.reading('a')).toBeUndefined();
  expect(link.snapshot().phase).toBe('expired');
  await link.disconnect();
  expect(fetch).toHaveBeenCalledTimes(4);
});

it('copies just a sentence and a fragment on matching official and preview routes', () => {
  for (const en of [true, false]) {
    for (const path of ['/arcane-engine/', '/arcane-engine/zhouyi', '/arcane-engine/tarot/']) {
      const official = pairingInstruction({ ...page, pathname: path }, en, invite.publicKey);
      const link = 'https://0xwelt.github.io/arcane-engine/connect/#' + invite.publicKey;
      expect(official).toBe(
        (en
          ? 'Read this guide in a local terminal. Fetch and verify just the bridge, reuse or connect, then keep interpreting. No search, other apps or repo. '
          : '请用本机终端直读此说明，只取并校验所需文件，复用或连接后持续解读。勿搜索、查其他应用或下载仓库。 ') +
          link,
      );
      expect(parseInvitation(link).invite).toBe(invite.publicKey);
    }
    for (const [port, path] of [
      [43817, '/arcane-engine/tarot'],
      [43123, '/'],
      [1024, '/zhouyi/'],
      [65535, '/arcane-engine/'],
    ] as const) {
      const testPage = new URL('http://127.0.0.1:' + port + path + '?test=never-copy#secret');
      const message = pairingInstruction(testPage, en, invite.publicKey);
      const link = message!.split(' ').at(-1)!;
      expect(parseInvitation(link)).toEqual({ port, invite: invite.publicKey });
      expect(message).not.toMatch(
        /node|--dev-port|github|never-copy|secret|https:|默认分支|default branch/,
      );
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
    expect(pairingInstruction(address, false, invite.publicKey)).toBeNull();
    const markup = renderToStaticMarkup(
      createElement(AgentPanel, { link, state: link.snapshot() }),
    );
    expect(markup).toContain('当前地址不支持连接');
    expect(markup).not.toContain('<button');
    await link.connect(invite);
  }
  vi.stubGlobal('location', page);
  vi.stubGlobal('window', { top: {}, self: {} });
  await link.connect(invite);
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
  const pending = link.connect(invite);
  await vi.advanceTimersByTimeAsync(2999);
  expect(link.snapshot().phase).toBe('pairing');
  await vi.advanceTimersByTimeAsync(1);
  expect(await pending).toBe(false);
  expect(link.snapshot()).toEqual({ phase: 'invalid' });
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(
    Array(2).fill('http://127.0.0.1:43124/hello'),
  );
});

it('keeps the first coin reading after the four-second status failure', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ expires: Date.now() + 60000 }))
    .mockRejectedValueOnce(new Error('offline'))
    .mockImplementationOnce((_url, init) =>
      Response.json({ waiting: true, accepted: JSON.parse(init.body).id }),
    );
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  await link.connect(invite);
  const start = link.snapshot();
  const a = { ...castZhouyi({ question: 'first-private', rng: () => 0 }), id: 'a' };
  await vi.advanceTimersByTimeAsync(4000);
  expect(link.snapshot().phase).toBe('failed');
  link.submit(a, start);
  await vi.advanceTimersByTimeAsync(0);
  expect(link.reading('a')).toMatchObject({ phase: 'waiting', recordId: 'a' });
  expect(fetch).toHaveBeenCalledTimes(3);
  const payload = fetch.mock.calls[2][1].body;
  expect(JSON.parse(payload).reading).toMatchObject({
    question: 'first-private',
    detail: a.detail,
  });
  expect(payload).not.toContain('second-private');
});

it('does not transfer permission on disconnection, expiry or re-pairing', async () => {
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
  await link.connect(invite);
  const old = link.snapshot();
  await link.disconnect();
  await link.connect(invite);
  const current = link.snapshot();
  link.submit(record, old);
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
  const pending = link.connect(invite);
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
    });
    await link.connect(invite);
    const next = link.snapshot();
    expect(next).toMatchObject({ phase: 'ready' });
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

it('queues both casts behind a slow permission prompt and restores the 10s polling bound', async () => {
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
      expect(body.reading.question).toBe(paths.length === 3 ? 'first' : 'next');
      return Response.json({ waiting: true, accepted: body.id });
    }
    return Response.json({ id: null, waiting: true });
  });
  vi.stubGlobal('fetch', fetch);
  try {
    const link = new AgentLink();
    await link.connect(invite);
    const ticket = link.snapshot();
    await vi.advanceTimersByTimeAsync(50000);
    link.submit({ ...castTarot({ question: 'first' }), id: 'a' }, ticket);
    link.submit({ ...castTarot({ question: 'next' }), id: 'b' }, ticket);
    expect(paths).toEqual(['/hello', '/status']);
    expect(link.reading('a')).toMatchObject({ phase: 'sending', recordId: 'a' });
    waiting.shift()!();
    await vi.advanceTimersByTimeAsync(50000);
    expect(paths).toEqual(['/hello', '/status', '/reading']);
    waiting.shift()!();
    await vi.advanceTimersByTimeAsync(1200);
    expect(link.reading('a')?.phase).toBe('waiting');
    expect(link.reading('b')?.phase).toBe('sending');
    waiting.shift()!();
    await vi.advanceTimersByTimeAsync(1200);
    expect(link.reading('b')?.phase).toBe('waiting');
    expect(timeout.mock.calls.map(([n]) => n)).toEqual([90000, 90000, 90000, 10000]);
    await vi.advanceTimersByTimeAsync(50000);
    expect(link.snapshot().phase).toBe('expired');
    expect(fetch.mock.calls[4][1].signal?.aborted).toBe(true);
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
  await link.connect(invite);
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
  const inactive = [
    'off',
    'pairing',
    'invalid',
    'timeout',
    'expired',
    'stopped',
    'occupied',
    'incompatible',
  ] as const;
  const phases = [...inactive, 'ready', 'unclaimed', 'failed', 'closing', 'uncertain'] as const;
  for (const phase of phases) {
    const connected = phase === 'ready';
    for (const agent of ['codex', 'claude-code', 'local'] as const) {
      for (const initial of ['zh-Hans', 'en'] as const) {
        const state = {
          phase,
          agent,
          generation: inactive.some((item) => item === phase) ? undefined : Symbol(),
        };
        const html = renderToStaticMarkup(
          createElement(LocaleProvider, { initial }, createElement(AgentPanel, { link, state })),
        );
        const en = initial === 'en';
        const name = {
          codex: 'Codex',
          'claude-code': 'Claude Code',
          local: en ? 'Local agent' : '本地 Agent',
        }[agent];
        const label = connected
          ? (en ? 'Connected · ' : '已连接 · ') + name
          : en
            ? 'Connect local agent'
            : '连接本地 Agent';
        expect(html).toContain('aria-label="' + label + '"');
        expect(html).toContain('<span>' + label + '</span>');
        if (en) expect(html).not.toMatch(/[\u4e00-\u9fff]/);
        expect(html).toContain(`data-connected="${connected}"`);
        if (!connected) {
          expect(html.split('</button>')[0]).not.toMatch(/Codex|Claude Code/);
          expect(html).toContain(`aria-description="${en ? 'Not connected' : '未连接'}"`);
        }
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
      return Response.json({ waiting: true, accepted: id });
    }
    return Response.json(
      init.body === 'null' ? { id: null, waiting } : { id, waiting, received, answer },
    );
  });
  const link = new AgentLink();
  await link.connect(invite);
  const ticket = link.snapshot();
  const first = { ...castTarot({ question: 'first' }), id: 'first' };
  link.submit(first, ticket);
  await vi.advanceTimersByTimeAsync(1200);
  expect(link.reading('first')).toMatchObject({ phase: 'unclaimed', recordId: 'first' });
  for (const initial of ['zh-Hans', 'en'] as const) {
    const state = link.reading('first')!;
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
  expect(link.reading('other')).toBeUndefined();
  waiting = true;
  await vi.advanceTimersByTimeAsync(1200);
  expect(link.reading('first')?.phase).toBe('waiting');
  received = true;
  await vi.advanceTimersByTimeAsync(1200);
  expect(link.reading('first')?.phase).toBe('received');
  answer = 'read this one only';
  await vi.advanceTimersByTimeAsync(1200);
  expect(link.reading('first')).toMatchObject({ phase: 'answered', recordId: 'first', answer });
  expect(paths).toEqual([
    '/hello',
    '/reading',
    '/status',
    '/status',
    '/status',
    '/status',
    '/status',
  ]);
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
      return Response.json({ waiting: true, accepted });
    })
    .mockRejectedValueOnce(new Error('network interrupted'))
    .mockImplementation((_url, init) =>
      Response.json({
        id: init.body === 'null' ? null : accepted,
        received: false,
        waiting: false,
      }),
    );
  vi.stubGlobal('fetch', fetch);
  const link = new AgentLink();
  await link.connect(invite);
  link.submit({ ...castTarot({ question: 'private' }), id: 'original' }, link.snapshot());
  await vi.advanceTimersByTimeAsync(1200);
  expect(link.snapshot().phase).toBe('failed');
  link.retry();
  await vi.advanceTimersByTimeAsync(0);
  expect(link.reading('original')).toMatchObject({ phase: 'unclaimed', recordId: 'original' });
  expect(fetch.mock.calls.map(([url]) => new URL(url).pathname)).toEqual([
    '/hello',
    '/reading',
    '/status',
    '/status',
  ]);
  await vi.advanceTimersByTimeAsync(60000);
  expect(link.snapshot().phase).toBe('expired');
});

it('discards a deleted record during polling without disrupting the next delivery', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  let finish!: () => void;
  const uploads: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/hello')) return Response.json({ expires: Date.now() + 60000 });
    const { id } = JSON.parse(init.body as string);
    if (url.endsWith('/reading')) {
      uploads.push(id);
      return Response.json({ accepted: id, waiting: true });
    }
    if (id === uploads[0])
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
    return Response.json({
      id,
      received: true,
      waiting: true,
      answer: id === uploads[0] ? 'deleted' : 'current',
    });
  });
  const link = new AgentLink();
  await link.connect(invite);
  const ticket = link.snapshot();
  const cast = castTarot({ question: 'same question' });
  link.submit({ ...cast, id: 'first' }, ticket);
  await vi.advanceTimersByTimeAsync(1200);
  link.removeRecord('first');
  link.submit({ ...cast, id: 'second' }, ticket);
  finish();
  await vi.advanceTimersByTimeAsync(1200);
  expect(link.reading('first')).toBeUndefined();
  expect(link.reading('second')?.answer).toBe('current');
  expect(new Set(uploads).size).toBe(2);
  link.leave();
  link.submit({ ...cast, id: 'late' }, ticket);
  expect(link.reading('second')).toBeUndefined();
  expect(link.snapshot().phase).toBe('off');
  expect(uploads).toHaveLength(2);
});

it.each(['failed', 'unclaimed'])(
  'bounds retries after %s and retires all pending tickets',
  async (reason) => {
    vi.useFakeTimers();
    vi.stubGlobal('location', page);
    let connected = false;
    const uploads: string[] = [];
    const fetch = vi.fn(async (url: string, init: RequestInit) => {
      if (url.endsWith('/hello')) return Response.json({ expires: Date.now() + 300000 });
      const body = JSON.parse(init.body as string);
      if (url.endsWith('/reading')) {
        uploads.push(body.reading.question);
        return Response.json({ accepted: body.id, waiting: true });
      }
      if (!connected && reason === 'failed') throw new TypeError('No listener');
      return Response.json({ id: body?.id ?? null, waiting: connected, received: false });
    });
    vi.stubGlobal('fetch', fetch);
    const link = new AgentLink();
    await link.connect(invite);
    const ticket = link.snapshot();
    const record = { ...castTarot({ question: 'private' }), id: 'first' };
    link.submit(record, ticket);
    await vi.advanceTimersByTimeAsync(1200);
    expect(link.snapshot().phase).toBe(reason);
    if (reason === 'unclaimed') {
      await vi.advanceTimersByTimeAsync(90000);
      expect(link.snapshot().generation).toBe(ticket.generation);
    }
    await vi.advanceTimersByTimeAsync(6000);
    expect(link.snapshot()).toEqual({ phase: 'stopped' });
    expect(link.reading('first')).toBeUndefined();
    const calls = fetch.mock.calls.length;
    link.retry();
    await vi.advanceTimersByTimeAsync(20000);
    expect(fetch).toHaveBeenCalledTimes(calls);
    connected = true;
    expect(await link.connect(invite)).toBe(true);
    link.submit({ ...record, id: 'stale' }, ticket);
    await vi.advanceTimersByTimeAsync(5000);
    expect(uploads).toEqual(['private']);
    expect(link.snapshot().generation).not.toBe(ticket.generation);
  },
);

it('cancels the recovery deadline after the same waiter returns', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  let waiting = false;
  vi.stubGlobal('fetch', async (url: string) =>
    url.endsWith('/hello')
      ? Response.json({ expires: Date.now() + 300000 })
      : Response.json({ id: null, waiting }),
  );
  const link = new AgentLink();
  await link.connect(invite);
  const ticket = link.snapshot();
  await vi.advanceTimersByTimeAsync(4000);
  expect(link.snapshot().phase).toBe('unclaimed');
  waiting = true;
  await vi.advanceTimersByTimeAsync(100000);
  expect(link.snapshot()).toEqual(ticket);
});

it('refuses extra paths, credentials, queries and non-loopback test links', () => {
  for (const base of [
    'https://evil.invalid/arcane-engine/connect/',
    'https://name@0xwelt.github.io/arcane-engine/connect/',
    'https://0xwelt.github.io/connect/',
    'http://127.0.0.1:1234/connect/?port=8888',
    'http://localhost:43123/connect/',
    'http://127.0.0.1:65536/connect/',
    'http://127.0.0.1:1023/connect/',
    'http://127.0.0.1:043123/connect/',
  ]) {
    expect(() => parseInvitation(base + '#' + invite.publicKey)).toThrow();
  }
  for (const suffix of ['?abc', '#x', '/', '; echo bad', '\n'])
    expect(() =>
      parseInvitation(
        'https://0xwelt.github.io/arcane-engine/connect/#' + invite.publicKey + suffix,
      ),
    ).toThrow();
});

it('ignores a cancelled late recovery and never carries its accepted IDs into a fresh grant', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  const link = new AgentLink();
  let hellos = 0;
  let finish!: () => void;
  const release = vi.fn();
  const paths: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    paths.push(path);
    const body = JSON.parse(init.body as string);
    if (path === '/hello') {
      const attempt = ++hellos;
      if (attempt === 2)
        await new Promise<void>((resolve) => {
          finish = resolve;
        });
      return {
        json: async () => ({
          peer: attempt === 3 ? 'new' : 'old',
          expires: Date.now() + 60000,
          release,
        }),
      };
    }
    if (path === '/reading') return Response.json({ accepted: body.id, waiting: true });
    throw new Error('offline');
  });
  await link.connect(invite);
  const previous = link.snapshot();
  link.submit({ ...castTarot({ question: 'earlier' }), id: 'old' }, previous);
  await vi.advanceTimersByTimeAsync(6200);
  expect(link.snapshot().phase).toBe('stopped');
  expect(link.invitationForCopy()).toBeUndefined();
  const late = link.retryPair();
  expect(await link.retryPair()).toBe(false);
  link.cancelPair();
  const fresh = { ...invite, publicKey: 'B' + 'x'.repeat(86) };
  expect(await link.connect(fresh)).toBe(true);
  const ready = link.snapshot();
  finish();
  expect(await late).toBe(false);
  link.submit({ ...castTarot({ question: 'started earlier' }), id: 'skipped' }, previous);
  await vi.advanceTimersByTimeAsync(1600);
  expect(release).not.toHaveBeenCalled();
  expect(link.snapshot()).toBe(ready);
  expect(link.reading('old')).toBeUndefined();
  expect(paths.slice(-2)).toEqual(['/hello', '/hello']);
  expect(paths.filter((path) => path === '/reading')).toHaveLength(1);
  link.leave();
});

it('expires a stalled recovery and ignores its late result after a fresh pairing', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('location', page);
  const link = new AgentLink();
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ peer: 'old', expires: Date.now() + 12000 }))
    .mockRejectedValue(new Error('offline'));
  vi.stubGlobal('fetch', fetch);
  expect(await link.connect(invite)).toBe(true);
  await vi.advanceTimersByTimeAsync(9000);
  expect(link.snapshot().phase).toBe('stopped');
  let resolve!: (response: Response) => void;
  fetch.mockImplementationOnce(
    () =>
      new Promise<Response>((done) => {
        resolve = done;
      }),
  );
  const stale = link.retryPair();
  const signal = fetch.mock.calls.at(-1)![1].signal;
  await vi.advanceTimersByTimeAsync(3000);
  expect(signal.aborted).toBe(true);
  expect(link.snapshot()).toEqual({ phase: 'expired' });
  expect(await link.retryPair()).toBe(false);
  fetch.mockResolvedValueOnce(Response.json({ peer: 'fresh', expires: Date.now() + 60000 }));
  expect(await link.connect({ ...invite, publicKey: 'B' + 'x'.repeat(86) })).toBe(true);
  const fresh = link.snapshot();
  resolve(Response.json({ peer: 'old', expires: Date.now() + 90000 }));
  expect(await stale).toBe(false);
  expect(link.snapshot()).toBe(fresh);
  link.leave();
});
