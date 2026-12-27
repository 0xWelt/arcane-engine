// @vitest-environment happy-dom
// @vitest-environment-options {"url":"http://127.0.0.1:43268/"}
import { getByLabelText, getByRole, queryByRole } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, createElement, StrictMode, type ComponentProps, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { LocaleProvider } from '../i18n/context.tsx';
import { loadHistory } from '../lib/storage.ts';
import { tarotSystem } from '../systems/tarot/index.ts';
import { zhouyiSystem } from '../systems/zhouyi/index.ts';
import type { DivinationSystem, ReadingDraft, StoredReading } from '../systems/types.ts';
import { AgentLink } from './agent.ts';
import * as reload from './reload.ts';
import numbersV1 from './fixtures/zhouyi-numbers-v1.json';
import { App } from './App.tsx';
import { Stage } from './Stage.tsx';
import { CuePaused } from './useCue.ts';

vi.mock('./bridge.ts', () => import('./bridge.fixture.ts'));
let root: Root;
let user: ReturnType<typeof userEvent.setup>;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  root = createRoot(document.body.appendChild(document.createElement('div')));
  user = userEvent.setup({ delay: null });
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function render(node: ReactNode) {
  act(() =>
    root.render(
      createElement(StrictMode, null, createElement(LocaleProvider, { initial: 'zh-Hans' }, node)),
    ),
  );
}
function button(name: string | RegExp) {
  return getByRole(document.body, 'button', { name });
}
async function click(name: string | RegExp) {
  if (name === 'English' || name === '简体中文') {
    await act(() => user.click(button(/^(设置|Settings)$/)));
    await act(() => user.click(getByRole(document.body, 'radio', { name })));
    await act(() => user.keyboard('{Escape}'));
    return;
  }
  const target = button(name);
  await act(() => user.click(target));
}
function tick(ms = 3000) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}
function finishTimers() {
  // The timer for each next phase is installed by its React commit.
  for (let i = 0; i < 16; i++) tick();
}

function mountStage(system: DivinationSystem) {
  const link = new AgentLink();
  const events: string[] = [];
  const records: StoredReading[] = [];
  function show(
    session: string,
    options: Partial<ComponentProps<typeof Stage>> = {},
    paused = false,
  ) {
    const props: ComponentProps<typeof Stage> = {
      system,
      question: '第一问',
      onQuestion: vi.fn(),
      record: null,
      link,
      agent: link.snapshot(),
      onNew: vi.fn(),
      onBusy: (busy) => events.push(session + (busy ? ' start' : ' release')),
      onComplete: (draft) => {
        events.push(session + ' complete');
        records.push({ ...draft, id: String(records.length) });
      },
      ...options,
    };
    render(createElement(CuePaused, { value: paused }, createElement(Stage, props)));
  }
  show('A');
  return { events, records, show };
}

describe.each([
  { system: zhouyiSystem, start: '六次摇爻' },
  { system: tarotSystem, start: '洗牌选牌' },
])('$system.id user actions', ({ system, start }) => {
  it('validates without claiming a ticket, then releases only the original ticket on cancel or exit', async () => {
    const { events, show } = mountStage(system);
    show('A', { question: '  ' });
    await click(start);
    expect(events).toEqual([]);
    expect(document.activeElement).toBe(getByRole(document.body, 'textbox'));
    show('A');
    await act(() => user.keyboard('{Control>}{Enter}{/Control}'));
    expect(events).toEqual(['A start']);
    show('B');
    await click('中止');
    expect(events).toEqual(['A start', 'A release']);
    expect((getByRole(document.body, 'textbox') as HTMLTextAreaElement).value).toBe('第一问');
    await click(start);
    show('C');
    render(null);
    finishTimers();
    expect(events).toEqual(['A start', 'A release', 'B start', 'B release']);
  });

  it('pauses for history, resumes and completes once without drawing again after a rerender', async () => {
    const { events, records, show } = mountStage(system);
    const random = vi.spyOn(crypto, 'getRandomValues');
    await click(start);
    const count = random.mock.calls.length;
    expect(count).toBeGreaterThan(0);
    show('B', {}, true);
    finishTimers();
    expect(events).toEqual(['A start']);
    show('B');
    if (system.id === 'tarot') {
      tick();
      await click('选第 6 张');
      await click('自动发牌');
    }
    finishTimers();
    expect(events).toEqual(['A start', 'A complete', 'A release']);
    expect(records).toHaveLength(1);
    expect(random).toHaveBeenCalledTimes(count);
    show('B', { record: records[0] });
    expect(document.activeElement?.id).toBe('result');
    await click('更多操作');
    await click('重温仪式');
    tick();
    await click('跳过演出');
    await click('更多操作');
    await click('重温仪式');
    finishTimers();
    await click('更多操作');
    await click('重温仪式');
    show('C', { record: { ...records[0], id: 'imported', question: '另一问' } });
    expect(document.activeElement?.id).toBe('result');
    await click('更多操作');
    await click('重温仪式');
    render(null);
    finishTimers();
    expect(events).toEqual(['A start', 'A complete', 'A release']);
    expect(random).toHaveBeenCalledTimes(count);
  });

  it('revokes a paused attempt when opening a stored result, with no callback on that result', async () => {
    const { show, events, records } = mountStage(system);
    await click(start);
    await click('跳过演出');
    show('A', { record: records[0] });
    show('B', { question: '第二问' });
    await click(start);
    tick();
    show('B', {}, true);
    show('C', { record: records[0] });
    finishTimers();
    expect(events).toEqual(['A start', 'A complete', 'A release', 'B start', 'B release']);
    expect(records).toHaveLength(1);
  });

  it('never opens an attempt inside either replay path, even without the Stage guard', async () => {
    const { records } = mountStage(system);
    await click(start);
    await click('跳过演出');
    const props = {
      record: records[0],
      question: '第一问',
      onQuestion: vi.fn(),
      onBusy: vi.fn(),
      onComplete: vi.fn(),
      onCancel: vi.fn(),
    };
    const replay = () => render(createElement(system.Cast, props));
    replay();
    await act(() => user.keyboard('{Escape}'));
    render(null);
    replay();
    await click('跳过演出');
    render(null);
    replay();
    finishTimers();
    render(null);
    expect(props.onCancel).toHaveBeenCalledTimes(3);
    expect(props.onBusy).not.toHaveBeenCalled();
    expect(props.onComplete).not.toHaveBeenCalled();
  });

  it('recovers a mid-cast status failure and handles the next cast independently', async () => {
    const service = pairedDesk(system);
    const field = () =>
      getByRole(document.body, 'textbox', { name: /所问/ }) as HTMLTextAreaElement;
    await pair();
    await act(() => user.type(field(), '第一问'));
    await click(start);
    await elapse(4000);
    expect(button('连接本地 Agent')).toBeTruthy();
    expect(document.querySelector('.linked-note')).toBeNull();
    const skip = button('跳过演出');
    act(() => {
      skip.click();
      skip.click();
    });
    await elapse(0);
    const first = loadHistory()[0];
    expect(first.question).toBe('第一问');
    await click('再问一事');
    expect(field().value).toBe('');
    await act(() => user.type(field(), '第二问'));
    await click(start);
    await click('跳过演出');
    expect(loadHistory().map((item) => item.question)).toEqual(['第二问', '第一问']);
    expect(service.readings.map((r) => r.question)).toEqual(['第一问', '第二问']);
    expect(service.readings[0]).toMatchObject({
      question: '第一问',
      detail: first.detail,
    });
    await elapse(1200);
    await click('本机记录');
    await click(/^(周易|塔罗).*第一问/);
    expect(document.body.textContent).toContain('仅首局可见');
    expect(JSON.stringify(localStorage)).not.toContain('仅首局可见');
    await click('已连接 · Codex');
    await click('断开连接');
    expect(document.body.textContent).toContain('仅首局可见');
    await pair();
    await click('更多操作');
    await click('重温仪式');
    await click('跳过演出');
    expect(document.body.textContent).toContain('仅首局可见');
    expect(service.readings).toHaveLength(2);
  });

  it('releases consent on document Escape after a focused action is removed', async () => {
    const service = pairedDesk(system, false);
    await pair();
    await act(() =>
      user.type(getByRole(document.body, 'textbox', { name: /所问/ }), '这次不能发出'),
    );
    if (system.id === 'tarot') {
      await click(start);
      await elapse(1480);
      button('自动发牌').focus();
      await act(() => user.keyboard('{Enter}'));
    } else {
      await act(() => user.click(getByRole(document.body, 'checkbox', { name: '自动连掷六次' })));
      await click('掷初爻');
      await elapse(1040);
      button('再掷一爻').focus();
      for (let i = 1; i < 6; i++) {
        await act(() => user.keyboard('{Enter}'));
        await elapse(1040);
      }
    }
    expect(document.activeElement?.classList.contains('theatre')).toBe(true);
    (document.activeElement as HTMLElement).blur();
    act(() => {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true }),
      );
    });
    expect(button('中止')).toBeTruthy();
    await act(() => user.keyboard('{Escape}'));
    await elapse(0);
    finishTimers();
    expect(service.paths).not.toContain('/disconnect');
    expect(service.readings).toHaveLength(0);
    expect(loadHistory()).toHaveLength(0);
    expect(document.activeElement).toBe(getByRole(document.body, 'textbox', { name: /所问/ }));
  });

  it('renders the active validation error in the new language', async () => {
    pairedDesk(system);
    await click(start);
    expect(getByRole(document.body, 'alert').textContent).toBe('先写下要问的事。');
    await click('English');
    expect(getByRole(document.body, 'alert').textContent).toBe('Enter a question first.');
    await click('简体中文');
    expect(getByRole(document.body, 'alert').textContent).toBe('先写下要问的事。');
    await act(() => user.type(getByRole(document.body, 'textbox', { name: /所问/ }), '问'));
    await click(start);
    expect(queryByRole(document.body, 'alert')).toBeNull();
    await click('中止');
    expect(queryByRole(document.body, 'alert')).toBeNull();
  });

  it('revokes a paired attempt even if the connection fails before the user leaves', async () => {
    const service = pairedDesk(system);
    await pair();
    await act(() => user.type(getByRole(document.body, 'textbox', { name: /所问/ }), '不交接'));
    await click(start);
    await elapse(4000);
    if (system.id === 'tarot') await click('中止');
    else await act(() => user.click(getByRole(document.body, 'link', { name: '塔罗' })));
    await elapse(0);
    expect(service.paths).toEqual(['/hello', '/status']);
    expect(loadHistory()).toHaveLength(0);
    expect(button('连接本地 Agent')).toBeTruthy();
  });
});

function pairedDesk(
  system: DivinationSystem,
  failStatus = true,
  delivery: (index: number) => { received: boolean; waiting?: boolean; answer?: string } = () => ({
    received: true,
    answer: '仅首局可见',
  }),
) {
  window.history.replaceState(null, '', '/' + system.id);
  const readings: ReadingDraft[] = [];
  const paths: string[] = [];
  const ids: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const path = new URL(url).pathname;
      paths.push(path);
      if (path === '/hello') return Response.json({ expires: Date.now() + 60000 });
      if (path === '/disconnect') return Response.json({ closed: true });
      if (path === '/reading') {
        if (typeof init.body !== 'string') throw new Error('Missing reading payload');
        const payload = JSON.parse(init.body);
        const id = payload.id;
        ids.push(id);
        readings.push(payload.reading);
        return Response.json({ waiting: true, accepted: id });
      }
      const id = JSON.parse(init.body as string)?.id;
      if (path === '/status' && ids.includes(id))
        return Response.json({ id, waiting: true, ...delivery(ids.indexOf(id)) });
      if (path === '/status' && !failStatus) return Response.json({ id: null, waiting: true });
      throw new Error('offline');
    }),
  );
  render(createElement(App));
  expect(paths).toHaveLength(0);
  return { paths, readings };
}

it('keeps sharing choices and focus stable across delivery polls until More reopens', async () => {
  let waiting = false;
  const service = pairedDesk(zhouyiSystem, false, () => ({ received: false, waiting }));
  await pair();
  await act(() => user.type(getByRole(document.body, 'textbox'), '测试问题'));
  await click('六次摇爻');
  await click('跳过演出');
  await elapse(0);
  const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  const blob = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fixture');
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const items = () => [...document.querySelectorAll('.more + dialog .action-item')];
  const more = button('更多操作');
  await click('更多操作');
  const copy = button('复制给 AI');
  const download = button('导出 JSON · 不含问题');
  await act(() => user.tab());
  expect(document.activeElement).toBe(copy);
  await elapse(1200);
  expect(button('连接本地 Agent')).toBeTruthy();
  expect(document.querySelector('.agent-reading')?.textContent).toContain('自动继续');
  expect(document.activeElement).toBe(copy);
  expect(items()[1]).toBe(copy);
  expect(items()[2]).toBe(download);
  await act(() => user.keyboard('{Enter}'));
  expect(clipboard.mock.calls[0][0]).toContain('测试问题');
  expect(document.activeElement).toBe(more);
  expect(button('复制给 AI')).toBeTruthy();

  await click('更多操作');
  expect(items()[1]).toBe(download);
  await act(() => user.pointer({ target: download, keys: '[MouseLeft>]' }));
  waiting = true;
  await elapse(1200);
  expect(button('已连接 · Codex')).toBeTruthy();
  expect(items()[1]).toBe(download);
  expect(document.activeElement).toBe(download);
  await act(() => user.pointer({ target: download, keys: '[/MouseLeft]' }));
  expect(JSON.parse(await (blob.mock.calls[0][0] as Blob).text()).question).toBe('');
  expect(document.activeElement).toBe(more);
  await click('更多操作');
  expect(items()[1]).toBe(button('复制给 AI'));
  expect(items()[2]).toBe(download);
  expect(service.readings).toHaveLength(1);
});

it('keeps a live reading and reply while changing settings, with manual copy in More', async () => {
  const service = pairedDesk(zhouyiSystem, false);
  await pair();
  await act(() => user.type(getByRole(document.body, 'textbox'), '测试问题'));
  await click('六次摇爻');
  await click('跳过演出');
  await elapse(0);
  expect(service.readings[0].question).toBe('测试问题');
  expect(document.querySelector('.result-text > .agent-reading[data-pending]')).toBeTruthy();
  expect(document.querySelector('.quick-copy')).toBeNull();
  await click('English');
  await elapse(1200);
  expect(document.querySelector('.agent-reading')?.textContent).toContain('仅首局可见');
  expect(button('Connected · Codex')).toBeTruthy();
  expect(document.querySelector('.quick-copy')).toBeNull();
  const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  await click('More actions');
  await click('Copy for AI');
  expect(clipboard.mock.calls.at(-1)?.[0]).toContain('测试问题');
  expect(clipboard.mock.calls.at(-1)?.[0]).not.toContain('仅首局可见');
  expect(service.readings).toHaveLength(1);
  expect(loadHistory()).toHaveLength(1);
});

async function elapse(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function pair() {
  await click('连接本地 Agent');
  await click('复制指令');
  await elapse(0);
  expect(button('已连接 · Codex')).toBeTruthy();
}

it('switches between actual saved readings during a throw and replay without adding a duplicate', async () => {
  window.history.replaceState(null, '', '/zhouyi');
  render(createElement(App));
  const field = () => getByRole(document.body, 'textbox', { name: /所问/ });
  await act(() => user.type(field(), '第一问'));
  await click('六次摇爻');
  await click('跳过演出');
  expect(loadHistory()).toHaveLength(1);
  await act(() => user.click(getByRole(document.body, 'link', { name: '塔罗' })));
  await act(async () => {
    await user.clear(field());
    await user.type(field(), '第二问');
  });
  await click('洗牌选牌');
  await click('跳过演出');
  const saved = loadHistory();
  expect(saved.map((item) => item.question)).toEqual(['第二问', '第一问']);
  await click('再问一事');
  await act(() => user.type(field(), '中止这一局'));
  await click('洗牌选牌');
  await click('本机记录');
  await click(/^周易.*第一问/);
  expect(window.location.pathname).toBe('/zhouyi');
  expect(queryByRole(document.body, 'textbox')).toBeNull();
  const random = vi.spyOn(crypto, 'getRandomValues');
  await click('更多操作');
  await click('重温仪式');
  await click('本机记录');
  await click(/^塔罗.*第二问/);
  expect(window.location.pathname).toBe('/tarot');
  await click('更多操作');
  await click('重温仪式');
  await click('跳过演出');
  finishTimers();
  expect(loadHistory()).toEqual(saved);
  expect(random).not.toHaveBeenCalled();
});

it('keeps manual throws selected after cancel and completes all six from the keyboard', async () => {
  const { events, records } = mountStage(zhouyiSystem);
  const toggle = () => getByRole(document.body, 'checkbox', { name: '自动连掷六次' });
  await act(() => user.click(toggle()));
  expect(events).toEqual([]);
  await click('掷初爻');
  await act(() => user.keyboard('{Escape}'));
  expect(events).toEqual(['A start', 'A release']);
  expect((toggle() as HTMLInputElement).checked).toBe(false);
  expect(document.activeElement).toBe(getByRole(document.body, 'textbox', { name: /所问/ }));
  await act(() => user.keyboard('{Control>}{Enter}{/Control}'));
  for (let line = 1; line < 6; line++) {
    tick();
    tick();
    expect(document.querySelectorAll('.line-register b')).toHaveLength(line);
    button('再掷一爻').focus();
    await act(() => user.keyboard('{Enter}'));
  }
  finishTimers();
  expect(events).toEqual(['A start', 'A release', 'A start', 'A complete', 'A release']);
  expect(records[0].detail).toMatchObject({
    method: 'coins',
    numbers: null,
    coinFaces: expect.any(Array),
  });
});

it('round-trips a pre-change v1 number reading while paired and sends only the next coin cast', async () => {
  async function finishSequence() {
    // Let connection polls settle between cues and stay within the fixture's one-minute session.
    for (let i = 0; i < 18 && !document.querySelector('.result'); i++) await elapse(1100);
    expect(document.querySelector('.result')).toBeTruthy();
  }
  const service = pairedDesk(zhouyiSystem, false);
  await pair();
  const random = vi.spyOn(crypto, 'getRandomValues');
  await click('本机记录');
  const file = new File([JSON.stringify(numbersV1)], 'numbers.json', { type: 'application/json' });
  await act(() => user.upload(getByLabelText(document.body, '记录文件'), file));
  const saved = loadHistory();
  expect(saved).toHaveLength(1);
  expect(saved[0].detail).toEqual(numbersV1.detail);
  expect(document.querySelector('.result-meta')?.textContent).toContain(numbersV1.methodLabel);
  expect(document.querySelector('.result-meta h2')?.textContent).toBe(numbersV1.title);
  expect(document.querySelector('.facts')?.textContent).toContain('上卦取 3，下卦取 8');
  expect(document.querySelector('.tiyong')?.textContent).toContain('体 · 下卦坤 · 地 · 土');
  expect(document.querySelector('.tiyong')?.textContent).toContain('用 · 上卦离 · 火 · 火');
  expect(document.querySelector('.rule')?.textContent).toBe(numbersV1.readingNote);
  expect(document.querySelector('.cite-primary blockquote')?.textContent).toBe(
    numbersV1.citations[0].text,
  );
  const blob = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fixture');
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await click('更多操作');
  await click('导出 JSON · 含问题');
  expect(JSON.parse(await (blob.mock.calls[0][0] as Blob).text())).toEqual(numbersV1);
  await click('English');
  const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  await click('Copy for AI');
  const copied = clipboard.mock.calls[0][0];
  expect(copied).toContain('plum blossom numerology (two numbers)');
  expect(copied).toContain('Form trigram: lower trigram 坤');
  expect(copied).toContain('Function trigram: upper trigram 离');
  expect(copied).toContain(numbersV1.citations[0].text);
  expect(copied).not.toContain('Coin faces');
  await click('More actions');
  await click('Replay');
  expect(document.querySelector('.lots')?.textContent).toBe('3Upper8Lower');
  expect(document.querySelector('.bronze')).toBeNull();
  await finishSequence();
  expect(document.querySelector('.original blockquote')?.textContent).toBe(
    numbersV1.citations[0].text,
  );
  expect(random).not.toHaveBeenCalled();
  expect(loadHistory()).toEqual(saved);
  expect(service.readings).toEqual([]);
  await click('New question');
  const field = getByRole(document.body, 'textbox') as HTMLTextAreaElement;
  expect(field.value).toBe('');
  expect(document.querySelector('.invocation')?.textContent).not.toMatch(/numbers/i);
  await act(() => user.type(field, 'A new question'));
  await click('Cast all six lines');
  await finishSequence();
  await elapse(0);
  expect(service.readings).toHaveLength(1);
  expect(service.readings[0]).toMatchObject({
    question: 'A new question',
    detail: { method: 'coins', numbers: null },
  });
  expect(loadHistory()[1]).toEqual(saved[0]);
});

it('supports keyboard selection and manual, sequential reveals without focus falling off the table', async () => {
  const { events, records } = mountStage(tarotSystem);
  await click('洗牌选牌');
  tick();
  for (const index of [1, 2, 3]) {
    if (index === 1) await act(() => user.tab());
    expect(document.activeElement?.getAttribute('aria-label')).toBe('选第 ' + index + ' 张');
    await act(() => user.keyboard('{Enter}'));
  }
  tick();
  tick();
  for (const label of ['过去', '现在', '未来']) {
    expect(document.activeElement?.getAttribute('aria-label')).toBe('翻开 · ' + label);
    await act(() => user.keyboard('{Enter}'));
  }
  finishTimers();
  expect(events).toEqual(['A start', 'A complete', 'A release']);
  expect(records).toHaveLength(1);
});

it('guides first pairing in English and lets the user cancel or retry a timed out prompt', async () => {
  window.history.replaceState(null, '', '/tarot');
  const fetch = vi.fn((_url: string, _init: RequestInit) => new Promise<Response>(() => {}));
  vi.stubGlobal('fetch', fetch);
  render(createElement(App));
  await click('English');
  await click('Connect local agent');
  expect(document.body.textContent).toContain('Allow local access');
  expect(document.body.textContent).not.toMatch(/cloud model|Only the next question/);
  expect(fetch).not.toHaveBeenCalled();
  const submit = () => click('Copy instructions');
  await submit();
  expect(document.body.textContent).toContain('Copied.');
  expect(document.activeElement).toBe(button('Close'));
  expect(button('Connect local agent').dataset.connected).toBe('false');
  expect(document.body.textContent).not.toContain('cancel the old session');
  await elapse(21000);
  expect(document.body.textContent).toContain('Still waiting');
  await click('Cancel connection');
  expect(document.activeElement).toBe(button('Close'));
  expect(fetch.mock.calls[0][1].signal?.aborted).toBe(true);
  await submit();
  await elapse(300000);
  expect(document.body.textContent).toContain('Connection timed out');

  await submit();
  await click('Close');
  expect(fetch.mock.calls[2][1].signal?.aborted).toBe(true);
});

it.each([false, true])(
  'retries the copied invitation in place without a second copy (en=%s)',
  async (en) => {
    const service = pairedDesk(tarotSystem);
    if (en) await click('English');
    const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const connect = en ? 'Connect local agent' : '连接本地 Agent';
    await click(connect);
    const receiver = globalThis.fetch;
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('Not recognized')));
    await click(en ? 'Copy instructions' : '复制指令');
    await elapse(0);
    expect(document.body.textContent).toContain(
      en ? 'Unrecognized local response' : '无法确认本机服务',
    );
    await click(en ? 'Close' : '关闭');
    await click(connect);
    vi.stubGlobal('fetch', receiver);
    await click(en ? 'Retry without copying' : '原地重试，无需复制');
    await elapse(0);
    expect(clipboard).toHaveBeenCalledTimes(1);
    expect(service.paths).toEqual(['/hello']);
    expect(button(en ? 'Connected · Codex' : '已连接 · Codex')).toBeTruthy();
  },
);

it.each(['button', 'manual', 'retry', 'late'] as const)(
  'keeps recovery pinned until a complete new copy after five failures (%s)',
  async (action) => {
    const bridge = await import('./bridge.ts');
    const first = await bridge.createInvitation();
    const replacement = { ...first, publicKey: 'B' + 'b'.repeat(86) };
    vi.spyOn(bridge, 'createInvitation')
      .mockResolvedValueOnce(first)
      .mockResolvedValue(replacement);
    const welcome = vi.spyOn(bridge, 'welcome');
    const service = pairedDesk(tarotSystem);
    const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({ expires: Date.now() + 60000, peer: 'original' }),
    );
    await pair();
    await elapse(9000);
    await click('连接本地 Agent');
    const field = getByRole(document.body, 'textbox', { name: '启动指令' }) as HTMLTextAreaElement;
    expect(field.value).not.toContain(replacement.publicKey);
    expect(field.value).toBe(clipboard.mock.calls[0][0]);
    expect(welcome).toHaveBeenCalledTimes(1);
    if (action === 'late') {
      let resolve!: () => void;
      clipboard.mockImplementationOnce(
        () =>
          new Promise<void>((done) => {
            resolve = done;
          }),
      );
      await click('复制指令');
      expect(button('原地重试，无需复制').hasAttribute('disabled')).toBe(true);
      await click('复制指令');
      await click('关闭');
      await click('连接本地 Agent');
      await act(async () => resolve());
      expect(welcome).toHaveBeenCalledTimes(1);
      expect(clipboard).toHaveBeenCalledTimes(2);
    } else if (action !== 'button') {
      clipboard.mockRejectedValueOnce(new Error('denied'));
      await click('复制指令');
      expect(field.value.slice(field.selectionStart, field.selectionEnd)).toBe(field.value);
      expect(welcome).toHaveBeenCalledTimes(1);
    }
    if (action === 'button') await click('复制指令');
    else if (action === 'manual') {
      act(() => field.setSelectionRange(1, 5));
      await act(() => user.copy());
      expect(welcome).toHaveBeenCalledTimes(1);
      act(() => field.select());
      await act(() => user.copy());
    } else await click('原地重试，无需复制');
    await elapse(0);
    expect(welcome).toHaveBeenCalledTimes(2);
    const resuming = action === 'retry' || action === 'late';
    expect(welcome.mock.calls[1][0]).toBe(resuming ? first : replacement);
    expect(welcome.mock.calls[1][2]).toBe(resuming ? 'original' : undefined);
    expect(button('已连接 · Codex')).toBeTruthy();
    expect(service.readings).toEqual([]);
  },
);

it('pairs mid-cast for the next fresh reading only, never the open cast, export, import or replay', async () => {
  const service = pairedDesk(tarotSystem);
  const field = () => getByRole(document.body, 'textbox', { name: /所问/ });
  await act(() => user.type(field(), '第一问'));
  await click('洗牌选牌');
  await pair();
  await click('跳过演出');
  expect(service.paths).toEqual(['/hello']);
  const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  await click('复制给 AI');
  expect(clipboard.mock.calls[0][0]).toContain('第一问');
  const blob = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fixture');
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await click('更多操作');
  await click('导出 JSON · 不含问题');
  const text = await (blob.mock.calls[0][0] as Blob).text();
  expect(JSON.parse(text).question).toBe('');
  await click('本机记录');
  const input = getByLabelText(document.body, '记录文件');
  await act(() =>
    user.upload(input, new File([text], 'anonymous.json', { type: 'application/json' })),
  );
  expect(loadHistory().map((r) => r.question)).toEqual(['', '第一问']);
  expect(document.querySelector('.question-quote')).toBeNull();
  await click('更多操作');
  await click('重温仪式');
  await click('跳过演出');
  expect(service.paths).toEqual(['/hello']);
  await click('再问一事');
  await act(() => user.type(field(), '第二问'));
  await click('洗牌选牌');
  await click('跳过演出');
  expect(service.readings.map((r) => r.question)).toEqual(['第二问']);
});

it('leaves no paused cue or pending pairing after navigating back to an unsupported URL', async () => {
  window.history.replaceState(null, '', '/tarot');
  let respond!: (r: Response) => void;
  const fetch = vi.fn(
    (_url: string, _init: RequestInit) =>
      new Promise<Response>((resolve) => {
        respond = resolve;
      }),
  );
  vi.stubGlobal('fetch', fetch);
  render(createElement(App));
  await click('连接本地 Agent');
  await click('复制指令');
  act(() => {
    window.history.pushState(null, '', '/unavailable');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(queryByRole(document.body, 'dialog')).toBeNull();
  await act(() => user.click(getByRole(document.body, 'link', { name: '塔罗' })));
  await act(async () => {
    respond(Response.json({ expires: Date.now() + 60000 }));
  });
  expect(button('连接本地 Agent')).toBeTruthy();
  await act(() => user.type(getByRole(document.body, 'textbox', { name: /所问/ }), '继续'));
  await click('洗牌选牌');
  tick();
  expect(button('自动发牌')).toBeTruthy();
  expect(fetch.mock.calls[0][1].signal?.aborted).toBe(true);
});

it.each(['zh-Hans', 'en'])(
  'keeps the pairing instructions compact and selects the full text on copy failure (%s)',
  async (locale) => {
    const en = locale === 'en';
    const service = pairedDesk(zhouyiSystem);
    await act(() =>
      user.type(getByRole(document.body, 'textbox', { name: /所问/ }), 'NeverShareThisDraft'),
    );
    if (en) await click('English');
    await click(en ? 'Connect local agent' : '连接本地 Agent');
    const copy = en ? 'Copy instructions' : '复制指令';
    const instructions = en ? 'Agent instructions' : '启动指令';
    const clipboard = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockRejectedValueOnce(new Error('denied'));
    expect(
      queryByRole(document.body, 'button', {
        name: /查看指令|View instructions|Hide instructions|收起指令/,
      }),
    ).toBeNull();
    const initial = (
      getByRole(document.body, 'textbox', { name: instructions }) as HTMLTextAreaElement
    ).value;
    expect(initial).toContain('http://127.0.0.1:43268/connect/');
    expect(document.querySelector('.agent-panel')?.textContent).not.toMatch(/Mac|Linux|Windows/);
    expect(service.paths).toEqual([]);
    await click(copy);
    const command = clipboard.mock.calls[0][0];
    expect(command).toBe(initial);
    expect(command).toContain('http://127.0.0.1:43268/connect/');
    const text = getByRole(document.body, 'textbox', { name: instructions }) as HTMLTextAreaElement;
    expect(document.activeElement === text).toBe(true);
    expect(text.value.slice(text.selectionStart, text.selectionEnd)).toBe(command);
    expect(document.querySelector('.agent-panel input')).toBeNull();
    const panel = getByRole(document.body, 'dialog');
    expect(panel.textContent).not.toMatch(
      /cloud model|Only the next question|云端模型|仅发送下一局/,
    );
    expect(panel.textContent).toContain(en ? 'Allow local access' : '请点允许');
    expect(panel.textContent).toContain(en ? 'shared only with your agent' : '只与你的 Agent 共享');
    expect(panel.textContent).toContain(
      en ? 'never uploaded to Arcane Engine.' : '不会上传到奥术引擎。',
    );
    expect(button(copy).getAttribute('aria-describedby')).toBe('pair-help');
    expect(command).not.toMatch(/共享|uploaded/);
    expect(panel.textContent).toContain(en ? 'Copy failed' : '复制失败');
    expect(command).not.toContain('NeverShareThisDraft');
    expect(location.href).not.toContain('NeverShareThisDraft');

    expect(service.paths).toEqual([]);
    await act(() => user.copy());
    await elapse(0);
    expect(service.paths).toEqual(['/hello']);
    expect(button(en ? 'Connected · Codex' : '已连接 · Codex')).toBeTruthy();
  },
);

it('does not cancel a cast when Escape belongs to an open dialog', async () => {
  const service = pairedDesk(tarotSystem);
  await pair();
  await act(() => user.type(getByRole(document.body, 'textbox', { name: /所问/ }), '保留本局'));
  await click('洗牌选牌');
  await click('已连接 · Codex');
  expect(document.body.textContent).not.toContain('直到断开或到期');
  await act(() => user.keyboard('{Escape}'));
  const modal = document.querySelector('dialog[open]') as HTMLDialogElement | null;
  if (modal) act(() => modal.close());
  await elapse(1480);
  expect(button('自动发牌')).toBeTruthy();
  expect(service.paths).toEqual(['/hello']);
  await click('中止');
  expect(service.paths).toEqual(['/hello']);
});

it.each([true, false])(
  'connects on manual full copy only and updates the active language (en=%s)',
  async (en) => {
    const service = pairedDesk(tarotSystem, false);
    if (en) await click('English');
    await click(en ? 'Connect local agent' : '连接本地 Agent');
    const text = getByRole(document.body, 'textbox', {
      name: en ? 'Agent instructions' : '启动指令',
    }) as HTMLTextAreaElement;
    expect(text.value).toContain('http://127.0.0.1:43268/connect/');
    expect(text.value).not.toMatch(/Pairing code|配对码/);
    act(() => {
      text.focus();
      text.setSelectionRange(1, 10);
    });
    await act(() => user.copy());
    expect(service.paths).toEqual([]);
    await act(() => user.keyboard('{Control>}a{/Control}'));
    expect(text.selectionEnd - text.selectionStart).toBe(text.value.length);
    expect(service.paths).toEqual([]);
    const guide = text.value;
    let copied = '';
    await act(async () => {
      copied = (await user.copy())?.getData('text/plain') ?? '';
    });
    expect(copied).toBe(guide);
    await elapse(0);
    expect(service.paths).toEqual(['/hello']);
    expect(button(en ? 'Connected · Codex' : '已连接 · Codex')).toBeTruthy();
    await click(en ? '简体中文' : 'English');
    await click(en ? '已连接 · Codex' : 'Connected · Codex');
    expect(document.body.textContent).not.toContain(
      en ? '自动发送原问题和结果' : 'Each new reading and its question',
    );
    await click(en ? '断开连接' : 'Disconnect');
    expect(service.paths).toEqual(['/hello', '/disconnect']);
    expect(button(en ? '连接本地 Agent' : 'Connect local agent')).toBeTruthy();
  },
);

it('refits the instructions on resize without native content sizing or a connection', async () => {
  const service = pairedDesk(zhouyiSystem);
  vi.stubGlobal('CSS', { supports: () => false, escape: CSS.escape });
  const height = vi
    .spyOn(HTMLTextAreaElement.prototype, 'scrollHeight', 'get')
    .mockReturnValue(280);
  await click('连接本地 Agent');
  const guide = getByRole(document.body, 'textbox', { name: '启动指令' });
  expect(parseFloat(guide.style.height)).toBeGreaterThanOrEqual(280);
  for (const size of [640, 320]) {
    height.mockReturnValue(size);
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(parseFloat(guide.style.height)).toBe(size + 1);
    expect(guide.style.width).toBe('');
  }
  expect(service.paths).toEqual([]);
});

it('never starts a delayed clipboard request after the user closes the guide', async () => {
  const service = pairedDesk(zhouyiSystem);
  let finish!: () => void;
  vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  await click('连接本地 Agent');
  await click('复制指令');
  await click('关闭');
  await act(async () => {
    finish();
  });
  expect(service.paths).toEqual([]);
});

it.each([true, false])(
  'keeps an expired activation in the dialog with a new invitation (en=%s)',
  async (en) => {
    window.history.replaceState(null, '', '/tarot');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ expires: Date.now() - 1 })),
    );
    render(createElement(App));
    if (en) await click('English');
    await click(en ? 'Connect local agent' : '连接本地 Agent');
    const copy = en ? 'Copy instructions' : '复制指令';
    await click(copy);
    await elapse(0);
    expect(getByRole(document.body, 'dialog')).toBeTruthy();
    expect(document.body.textContent).toContain(en ? 'Session expired' : '会话已过期');
    expect(button(copy).hasAttribute('disabled')).toBe(false);
    expect(document.body.textContent).not.toContain('Codex');
  },
);

it.each([
  [zhouyiSystem, tarotSystem, false],
  [zhouyiSystem, tarotSystem, true],
  [tarotSystem, zhouyiSystem, false],
  [tarotSystem, zhouyiSystem, true],
  [tarotSystem, tarotSystem, true],
  [zhouyiSystem, zhouyiSystem, false],
] as const)(
  'keeps one connection on %s after starting %s (already answered=%s)',
  async (first, next, answered) => {
    let ready = answered;
    if (!answered) {
      const media = window.matchMedia('(prefers-reduced-motion: reduce)');
      Object.defineProperty(media, 'matches', { value: true });
      vi.spyOn(window, 'matchMedia').mockReturnValue(media);
    }
    const service = pairedDesk(first, false, (index) => ({
      received: true,
      ...(index === 1 ? { answer: '仅新局可见' } : ready ? { answer: '仅原局可见' } : {}),
    }));
    await pair();
    async function run(q: string, system: DivinationSystem) {
      await act(() => user.type(getByRole(document.body, 'textbox', { name: /所问/ }), q));
      await click(system.id === 'zhouyi' ? '六次摇爻' : '洗牌选牌');
      await click('跳过演出');
      await elapse(1200);
    }
    await run('虚构原问题', first);
    const label = (system: DivinationSystem) => (system.id === 'zhouyi' ? '周易' : '塔罗');
    expect(document.querySelector('.agent-reading')?.textContent).toContain(
      answered ? '仅原局可见' : '等待解读',
    );
    if (first === next) await click('再问一事');
    else await act(() => user.click(getByRole(document.body, 'link', { name: label(next) })));
    expect(document.querySelector('.linked-note')).toBeNull();
    expect(document.body.textContent).not.toMatch(/关联局|断开重连/);
    await run('另一局原问题', next);
    expect(window.location.pathname).toBe('/' + next.id);
    expect(document.querySelector('.agent-trigger')?.textContent).toBe('已连接 · Codex');
    expect(document.body.textContent).not.toMatch(/已送达|等待解读|仅原局可见/);
    expect(document.querySelector('.agent-reading')?.textContent).toContain('仅新局可见');
    await click('更多操作');
    const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await click('复制给 AI');
    expect(clipboard.mock.calls[0][0]).toContain('另一局原问题');
    expect(clipboard.mock.calls[0][0]).not.toContain('虚构原问题');
    await click('更多操作');
    await click('重温仪式');
    await click('跳过演出');
    const focus = document.activeElement;
    ready = true;
    await elapse(1200);
    expect(document.activeElement).toBe(focus);
    expect(window.location.pathname).toBe('/' + next.id);
    expect(document.querySelector('.agent-reading')?.textContent).toContain('仅新局可见');
    expect(document.body.textContent).not.toContain('仅原局可见');
    await click('本机记录');
    await click(/^(周易|塔罗).*虚构原问题/);
    expect(window.location.pathname).toBe('/' + first.id);
    expect(document.querySelector('.question-quote')?.textContent).toBe('虚构原问题');
    expect(document.querySelector('.agent-reading')?.textContent).toContain('仅原局可见');
    expect(service.readings.map((r) => r.question)).toEqual(['虚构原问题', '另一局原问题']);
    expect(JSON.stringify(localStorage)).not.toMatch(/仅原局可见|仅新局可见/);
    await elapse(61000);
    expect(button('连接本地 Agent')).toBeTruthy();
    expect(document.querySelector('.agent-reading')?.textContent).toContain('仅原局可见');
  },
);

it('looks up answered and pending IDs after same-tab reload without replaying or restoring deletions', async () => {
  let handoff: reload.Grant | undefined;
  vi.spyOn(reload, 'handoff').mockImplementation((_worker, grant) => {
    handoff = structuredClone(grant);
    return true;
  });
  vi.spyOn(reload, 'takeHandoff').mockImplementation(async () => {
    const grant = handoff;
    handoff = undefined;
    return grant;
  });
  let secondReady = false;
  const service = pairedDesk(zhouyiSystem, false, (index) => ({
    received: true,
    answer: index === 0 ? '解读甲' : secondReady ? '解读乙' : undefined,
  }));
  async function refresh() {
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
      root.unmount();
    });
    expect(JSON.stringify(handoff)).not.toMatch(/虚构问题|解读甲|解读乙/);
    document.body.replaceChildren();
    root = createRoot(document.body.appendChild(document.createElement('div')));
    render(createElement(App));
    await elapse(1200);
    expect(button('已连接 · Codex')).toBeTruthy();
    expect(document.querySelector('.agent-reading')).toBeNull();
  }
  async function cast(question: string, action: string) {
    await act(() => user.type(getByRole(document.body, 'textbox', { name: /所问/ }), question));
    await click(action);
    await click('跳过演出');
    await elapse(1200);
  }
  await pair();
  await cast('虚构问题甲', '六次摇爻');
  const answer = () => document.querySelector('.agent-reading p')?.textContent;
  expect(answer()).toBe('解读甲');
  await refresh();
  await act(() => user.click(getByRole(document.body, 'link', { name: '塔罗' })));
  await cast('虚构问题乙', '洗牌选牌');
  expect(answer()).toContain('等待解读');
  await click('本机记录');
  await click(/^周易.*虚构问题甲/);
  expect(answer()).toBe('解读甲');
  await refresh();
  await click('本机记录');
  await click(/^塔罗.*虚构问题乙/);
  expect(answer()).toContain('等待解读');
  secondReady = true;
  await elapse(1200);
  expect(answer()).toBe('解读乙');
  await click('本机记录');
  await click(/^删除.*虚构问题甲/);
  await click('关闭');
  const before = service.paths.filter((p) => p === '/status').length;
  await refresh();
  expect(service.paths.filter((p) => p === '/status')).toHaveLength(before + 1);
  expect(loadHistory().map((r) => r.question)).toEqual(['虚构问题乙']);
  await click('本机记录');
  await click(/^塔罗.*虚构问题乙/);
  expect(answer()).toBe('解读乙');
  expect(service.readings.map((r) => r.question)).toEqual(['虚构问题甲', '虚构问题乙']);
  expect(localStorage.getItem('arcane-engine.history.v1')).not.toMatch(/解读甲|解读乙/);
});

it('automatically retries the failed upload and never shares a post-disconnect cast', async () => {
  const service = pairedDesk(tarotSystem, false);
  await pair();
  const field = () => getByRole(document.body, 'textbox', { name: /所问/ });
  await act(() => user.type(field(), '原问题甲'));
  await click('洗牌选牌');
  vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'));
  await click('跳过演出');
  await elapse(0);
  expect(button('重试本局')).toBeTruthy();
  await click('再问一事');
  await act(() => user.type(field(), '新问题乙'));
  const focus = document.activeElement;
  await elapse(2400);
  expect(document.activeElement).toBe(focus);
  expect(document.querySelector('.agent-reading')).toBeNull();
  await click('已连接 · Codex');
  expect(document.querySelector('.agent-panel')?.textContent).not.toMatch(
    /原问题甲|新问题乙|仅首局可见/,
  );
  await click('断开连接');
  await click('洗牌选牌');
  await click('跳过演出');
  await pair();
  await elapse(5000);
  expect(service.readings.map((r) => r.question)).toEqual(['原问题甲']);
  expect(document.querySelector('.agent-reading')).toBeNull();
  await click('本机记录');
  await click(/^塔罗.*原问题甲/);
  expect(document.querySelector('.agent-reading')?.textContent).toContain('仅首局可见');
});

it.each(['zh-Hans', 'en'])(
  'shows and copies one short official invitation (%s)',
  async (locale) => {
    const en = locale === 'en';
    const service = pairedDesk(tarotSystem, false);
    if (en) await click('English');
    vi.stubGlobal(
      'location',
      new URL('https://0xwelt.github.io/arcane-engine/tarot?never-copy#ignored'),
    );
    const bridge = await import('./bridge.ts');
    const created = vi.spyOn(bridge, 'createInvitation');
    const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await click(en ? 'Connect local agent' : '连接本地 Agent');
    const field = getByRole(document.body, 'textbox', {
      name: en ? 'Agent instructions' : '启动指令',
    }) as HTMLTextAreaElement;
    const shown = field.value;
    expect(shown.match(/https?:\/\/\S+/g)).toEqual([
      'https://0xwelt.github.io/arcane-engine/connect/',
    ]);
    expect(shown).not.toMatch(/--dev-port|never-copy|ignored|codeload|raw\.githubusercontent/);
    act(() => {
      field.focus();
      field.select();
    });
    expect(service.paths).toEqual([]);
    await click(en ? 'Copy instructions' : '复制指令');
    await elapse(0);
    expect(clipboard.mock.calls).toEqual([[shown]]);
    expect(created).toHaveBeenCalledTimes(1);
    expect(service.paths).toEqual(['/hello']);
    created.mockRestore();
  },
);

it.each([false, true])(
  'can stop retries and explicitly copy a fresh invitation (en=%s)',
  async (en) => {
    const service = pairedDesk(tarotSystem);
    await pair();
    if (en) await click('English');
    await elapse(4000);
    const trigger = en ? 'Connect local agent' : '连接本地 Agent';
    await click(trigger);
    await click(en ? 'Stop retrying and reconnect' : '停止重试并重新连接');
    expect(getByRole(document.body, 'dialog').textContent).toContain(
      en ? 'Disconnect unconfirmed' : '未确认旧会话断开',
    );
    expect(button(en ? 'Copy instructions' : '复制指令')).toBeTruthy();
    await elapse(20000);
    expect(service.paths).toEqual(['/hello', '/status']);
    await click(en ? 'Copy instructions' : '复制指令');
    await elapse(0);
    expect(service.paths).toEqual(['/hello', '/status', '/hello']);
    expect(button(en ? 'Connected · Codex' : '已连接 · Codex')).toBeTruthy();
  },
);

it.each(['timer', 'focus', 'pageshow', 'visibilitychange', 'click', 'rebuild', 'copying'] as const)(
  'expires the recovery offer without affecting a fresh invitation (%s)',
  async (event) => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    const bridge = await import('./bridge.ts');
    const first = await bridge.createInvitation();
    const fresh = { ...first, publicKey: 'B' + 'b'.repeat(86) };
    vi.spyOn(bridge, 'createInvitation').mockResolvedValueOnce(first).mockResolvedValue(fresh);
    const welcome = vi.spyOn(bridge, 'welcome');
    const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const service = pairedDesk(tarotSystem);
    const en = event === 'focus' || event === 'pageshow';
    if (en) await click('English');
    const trigger = en ? 'Connect local agent' : '连接本地 Agent';
    const copy = en ? 'Copy instructions' : '复制指令';
    const retry = en ? 'Retry without copying' : '原地重试，无需复制';
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({ expires: Date.now() + 12000, peer: 'original' }),
    );
    await click(trigger);
    await click(copy);
    await elapse(9000);
    expect(service.paths.filter((path) => path === '/status')).toHaveLength(5);
    await click(trigger);
    expect(button(retry)).toBeTruthy();
    const field = () => document.querySelector<HTMLTextAreaElement>('#pair-text')!;
    expect(field().value).not.toContain(fresh.publicKey);
    const candidate = field().value;
    let resolve!: () => void;
    if (event === 'copying') {
      clipboard.mockImplementationOnce(
        () =>
          new Promise<void>((done) => {
            resolve = done;
          }),
      );
      await click(copy);
    }
    if (event === 'rebuild') {
      await click(copy);
      await elapse(3500);
    } else {
      if (event === 'timer' || event === 'copying') {
        await elapse(4000);
      } else {
        vi.setSystemTime(Date.now() + 4000);
        if (event === 'click') await click(retry);
        else
          act(() => {
            (event === 'visibilitychange' ? document : window).dispatchEvent(new Event(event));
          });
      }
      expect(queryByRole(document.body, 'button', { name: retry }) === null).toBe(true);
      expect(getByRole(document.body, 'dialog').textContent).toContain(
        en ? 'Session expired' : '会话已过期',
      );
      expect(field().value).toBe(candidate);
      expect(welcome).toHaveBeenCalledTimes(1);
      if (event === 'copying') await act(async () => resolve());
      else await click(copy);
      await elapse(0);
    }
    expect(button(en ? 'Connected · Codex' : '已连接 · Codex')).toBeTruthy();
    expect(welcome).toHaveBeenCalledTimes(2);
    expect(welcome.mock.calls[1][0]).toBe(fresh);
    expect(welcome.mock.calls[1][2]).toBeUndefined();
    expect(clipboard).toHaveBeenCalledTimes(2);
  },
);
