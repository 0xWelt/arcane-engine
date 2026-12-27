// @vitest-environment happy-dom
// @vitest-environment-options {"url":"http://127.0.0.1:43268/"}
import { readFileSync } from 'node:fs';
import { getByRole, queryByRole } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import type { DetachedWindowAPI } from 'happy-dom';
import { act, createElement, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vite-plus/test';
import { LocaleProvider } from '../i18n/context.tsx';
import { LOCALE_KEY } from '../i18n/locale.ts';
import { importReading } from '../lib/record.ts';
import { castTarot, draftFieldsFromRecord as tarotDraft } from '../systems/tarot/cast.ts';
import { castZhouyi, draftFieldsFromRecord } from '../systems/zhouyi/cast.ts';
import { App } from './App.tsx';
import { geometry } from './reveal.ts';
import { THEME_KEY } from './theme.ts';

const key = 'arcane-engine.history.v1';
const question = 'Fixture only';
const sample = {
  ...draftFieldsFromRecord(castZhouyi({ method: 'numbers', question, numbers: { a: 8, b: 4 } })),
  id: 'sample',
};
let root: Root;
let user: ReturnType<typeof userEvent.setup>;
const html = document.documentElement;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  localStorage.clear();
  localStorage.setItem(LOCALE_KEY, 'zh-Hans');
  window.history.replaceState(null, '', '/tarot');
  root = createRoot(document.body.appendChild(document.createElement('div')));
  user = userEvent.setup({ delay: null });
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'startViewTransition');
});
function open() {
  act(() =>
    root.render(
      createElement(StrictMode, null, createElement(LocaleProvider, null, createElement(App))),
    ),
  );
}
function button(name: string | RegExp) {
  return getByRole(document.body, 'button', { name });
}
function radio(name: string) {
  return getByRole(document.body, 'radio', { name });
}
const click = (target: Element) => act(() => user.click(target));
const press = (keys: string) => act(() => user.keyboard(keys));
const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
function installTransition(fn: unknown) {
  Object.defineProperty(document, 'startViewTransition', { configurable: true, value: fn });
}
function expectClean() {
  expect(document.querySelector('.wave-halo')).toBeNull();
  expect(html.dataset.reveal).toBeUndefined();
  expect(html.style.getPropertyValue('--wave-reach')).toBe('');
  expect(html.style.getPropertyValue('--wave-size')).toBe('');
  expect(html.style.getPropertyValue('--wave-scale')).toBe('');
}

it('covers the farthest viewport corner at phone and desktop sizes', () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [1366, 768],
  ]) {
    for (const [x, y] of [
      [0, 0],
      [w - 3, 37],
      [w / 2, h / 2],
      [7, h - 33],
    ]) {
      const point = geometry(x, y, w, h);
      for (const dx of [x, w - x])
        for (const dy of [y, h - y]) expect(point.radius).toBeGreaterThan(Math.hypot(dx, dy));
    }
  }
});
it('reveals from the pointer or radio center and cleans up on finish and interruption', async () => {
  const transitions: { apply: () => void; finish: () => void; skip: ReturnType<typeof vi.fn> }[] =
    [];
  installTransition((apply: () => void) => {
    let resolve!: () => void;
    const promise = new Promise<void>((done) => {
      resolve = done;
    });
    const skip = vi.fn();
    transitions.push({ apply, finish: resolve, skip });
    return { ready: Promise.resolve(), finished: promise, skipTransition: skip };
  });
  open();
  const launcher = button('设置');
  expect(launcher.textContent).toBe('设置');
  await click(launcher);
  expect(document.activeElement).toBe(radio('简体中文'));
  act(() => {
    radio('English').dispatchEvent(
      new MouseEvent('click', { bubbles: true, detail: 1, clientX: 24, clientY: 98 }),
    );
  });
  expect(html.style.getPropertyValue('--wave-x')).toBe('24px');
  expect(html.style.getPropertyValue('--wave-y')).toBe('98px');
  const size = parseFloat(html.style.getPropertyValue('--wave-size'));
  const scale = Number(html.style.getPropertyValue('--wave-scale'));
  expect((size * scale) / 2).toBeCloseTo(parseFloat(html.style.getPropertyValue('--wave-reach')));
  act(() => transitions[0].apply());
  expect(html.lang).toBe('en');
  expect(launcher.textContent).toBe('Settings');
  const dark = radio('Dark');
  vi.spyOn(dark, 'getBoundingClientRect').mockReturnValue(new DOMRect(101, 52, 60, 44));
  radio('Light').focus();
  await press('{ArrowRight}');
  expect(document.activeElement).toBe(dark);
  expect(html.style.getPropertyValue('--wave-x')).toBe('131px');
  expect(html.style.getPropertyValue('--wave-y')).toBe('74px');
  expect(transitions[0].skip).toHaveBeenCalledOnce();
  await act(async () => {
    transitions[0].finish();
    transitions[1].apply();
  });
  expect(html.dataset.theme).toBe('dark');
  expect(document.querySelectorAll('.wave-halo')).toHaveLength(1);
  await act(async () => transitions[1].finish());
  expectClean();
  await press('{Escape}');
  expect(document.activeElement).toBe(launcher);
});
it('settles rapid choices exactly once, rejects stale callbacks and clears on unmount', async () => {
  const calls: (() => void)[] = [];
  installTransition((apply: () => void) => {
    calls.push(apply);
    return { ready: Promise.resolve(), finished: new Promise(() => {}), skipTransition: vi.fn() };
  });
  open();
  await click(button('设置'));
  await click(radio('English'));
  await click(radio('简体中文'));
  act(() => {
    calls[1]();
    calls[0]();
  });
  expect(localStorage.getItem(LOCALE_KEY)).toBe('zh-Hans');
  advance(1600);
  expectClean();
  await click(radio('深色'));
  act(() => root.render(null));
  act(() => calls[2]());
  expectClean();
  expect(localStorage.getItem(THEME_KEY)).toBeNull();
});

it('uses touch viewport coordinates even for a zero-detail tap after scrolling', async () => {
  installTransition(undefined);
  // An unknown pseudo-element invalidates its entire selector list.
  const style = document.createElement('style');
  style.textContent = readFileSync('src/app/reveal.css', 'utf8').replace(
    /[^{}]*::view-transition[^{]*\{[^{}]*\}/g,
    '',
  );
  document.body.appendChild(style);
  open();
  await click(button('设置'));
  const choice = radio('深色');
  vi.spyOn(choice, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 30, 120, 44));
  vi.stubGlobal('scrollY', 500);
  act(() => {
    choice.dispatchEvent(
      new PointerEvent('click', {
        bubbles: true,
        pointerType: 'touch',
        clientX: 42,
        clientY: 70,
        detail: 0,
      }),
    );
  });
  expect(html.style.getPropertyValue('--wave-x')).toBe('42px');
  expect(html.style.getPropertyValue('--wave-y')).toBe('70px');
  const halo = document.querySelector('.wave-fallback')!;
  expect(getComputedStyle(halo).animation).toContain('trace-edge');
  expect(html.dataset.theme).toBe('dark');
  advance(800);
  expectClean();
});
it.each(['missing', 'throw', 'rejected', 'reduced'])(
  'keeps settings usable when capture is %s',
  async (mode) => {
    const start = vi.fn(() => {
      if (mode === 'throw') throw new Error('not available');
      return {
        ready: Promise.reject(new Error('skipped')),
        finished: Promise.resolve(),
        skipTransition: vi.fn(),
      };
    });
    installTransition(mode === 'missing' ? undefined : start);
    if (mode === 'reduced')
      vi.spyOn(window, 'matchMedia').mockImplementation(
        () =>
          ({
            matches: true,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
          }) as unknown as MediaQueryList,
      );
    open();
    const field = getByRole(document.body, 'textbox') as HTMLTextAreaElement;
    await act(() => user.type(field, question));
    await click(button('设置'));
    await click(radio('English'));
    expect(html.lang).toBe('en');
    expect(field.value).toBe(question);
    if (mode === 'reduced') {
      expect(start).not.toHaveBeenCalled();
      expectClean();
    } else expect(document.querySelector('.wave-fallback')).toBeTruthy();
    await click(radio('Light'));
    expect(html.dataset.theme).toBe('light');
    advance(1800);
    expectClean();
    await click(getByRole(document.body, 'dialog'));
    expect(button('Settings').getAttribute('aria-expanded')).toBe('false');
  },
);
it('pauses a shuffle for preferences and keeps Escape inside the panel', async () => {
  open();
  await act(() => user.type(getByRole(document.body, 'textbox'), question));
  await click(button('洗牌选牌'));
  await click(button('设置'));
  advance(4000);
  expect(document.querySelector('.pack.shuffle')).toBeTruthy();
  await press('{Escape}');
  advance(1480);
  expect(button('自动发牌')).toBeTruthy();
  expect(localStorage.getItem(key)).toBeNull();
});

async function reading(anonymous = false) {
  localStorage.setItem(key, JSON.stringify([{ ...sample, question: anonymous ? '' : question }]));
  open();
  await click(button('本机记录'));
  await click(button(/^周易/));
}

async function tarotResult(width: number, spread: 'single' | 'three') {
  const { happyDOM } = window as typeof window & { happyDOM: DetachedWindowAPI };
  const original = window.innerWidth;
  happyDOM.setViewport({ width });
  onTestFinished(() => happyDOM.setViewport({ width: original }));
  const style = document.createElement('style');
  style.textContent = readFileSync('src/app/reading.css', 'utf8');
  document.body.appendChild(style);
  const reading = castTarot({
    question,
    spread,
    drawn: [
      { cardId: 'major-15', upright: true },
      { cardId: 'pentacles-3', upright: false },
      { cardId: 'pentacles-page', upright: true },
    ].slice(0, spread === 'single' ? 1 : 3),
  });
  localStorage.setItem(key, JSON.stringify([{ ...tarotDraft(reading), id: 'spread' }]));
  localStorage.setItem(LOCALE_KEY, 'en');
  open();
  await click(button('History'));
  await click(button(/^Tarot /));
  return document.querySelector('.plates')!;
}

it.each([320, 390])('shares caption rows for mixed-length card names at %i px', async (width) => {
  const plates = await tarotResult(width, 'three');
  expect(getComputedStyle(plates).gridTemplateRows).toBe('repeat(4, auto)');
  const captions = [...plates.querySelectorAll('figcaption')];
  for (const caption of captions) {
    expect(getComputedStyle(caption.parentElement!).gridTemplateRows).toBe('subgrid');
    expect(getComputedStyle(caption).gridTemplateRows).toBe('subgrid');
    expect(getComputedStyle(caption).gridRow).toBe('2 / -1');
  }
  const rows = () => captions.map((c) => [...c.childNodes].map((node) => node.textContent));
  expect(rows()).toEqual([
    ['Past', 'The Devil', 'upright'],
    ['Present', 'Three of Pentacles', 'reversed'],
    ['Future', 'Page of Pentacles', 'upright'],
  ]);
  expect(getComputedStyle(button('Copy for AI')).minHeight).toBe('44px');
  expect(getComputedStyle(button('More actions')).width).toBe('36px');
  await click(button('Settings'));
  await click(radio('简体中文'));
  await press('{Escape}');
  expect(rows()).toEqual([
    ['过去', '恶魔', '正位'],
    ['现在', '星币三', '逆位'],
    ['未来', '星币侍从', '正位'],
  ]);
  await click(button('更多操作'));
  expect(button('重温仪式')).toBeTruthy();
});

it('centers a single card across the spread with content-sized caption rows', async () => {
  const plates = await tarotResult(390, 'single');
  expect(plates.children).toHaveLength(1);
  const plate = getComputedStyle(plates.firstElementChild!);
  expect(plate.gridColumn).toBe('1 / -1');
  expect(plate.justifySelf).toBe('center');
  expect(getComputedStyle(plates).gridTemplateRows).toBe('repeat(4, auto)');
});

it('copies the current question and keeps each JSON export independent', async () => {
  await reading();
  expect(queryByRole(document.body, 'checkbox')).toBeNull();
  expect(queryByRole(document.body, 'button', { name: /导出/ })).toBeNull();
  const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  const downloads = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fixture');
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const more = button('更多操作');
  await click(button('复制给 AI'));
  expect(clipboard.mock.calls[0][0]).toContain(question);
  expect(document.querySelector('.copy-feedback')?.textContent).toBe('已复制');
  advance(3000);
  expect(document.querySelector('.copy-feedback')?.textContent).toBe('');
  for (const label of ['含问题', '不含问题']) {
    await click(more);
    await click(button('导出 JSON · ' + label));
  }
  const exported = await Promise.all(
    downloads.mock.calls.map(async ([blob]) =>
      importReading(JSON.parse(await (blob as Blob).text())),
    ),
  );
  expect(exported.map((item) => item.question)).toEqual([question, '']);
  await click(button('再问一事'));
  expect(document.activeElement?.id).toBe('question');
});
it('offers no inclusion options on an anonymous import', async () => {
  await reading(true);
  const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  await click(button('复制给 AI'));
  expect(clipboard.mock.calls[0][0]).not.toContain(question);
  expect(clipboard.mock.calls[0][0]).toContain('不要猜测');
  await click(button('更多操作'));
  expect(queryByRole(document.body, 'button', { name: /· 含问题/ })).toBeNull();
  expect(button('导出 JSON · 不含问题')).toBeTruthy();
});
it('never opens an old manual fallback after starting another question', async () => {
  await reading();
  let fail!: () => void;
  vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(
    () =>
      new Promise((_resolve, reject) => {
        fail = () => reject(new Error('denied'));
      }),
  );
  await click(button('复制给 AI'));
  await click(button('再问一事'));
  await act(async () => fail());
  expect(document.querySelector('.copy-manual')).toBeNull();
  expect((getByRole(document.body, 'textbox') as HTMLTextAreaElement).value).toBe('');
});
it('selects manual copy text after denial and discards it on dismissal', async () => {
  await reading();
  const clipboard = vi
    .spyOn(navigator.clipboard, 'writeText')
    .mockRejectedValue(new Error('denied'));
  await click(button('复制给 AI'));
  const field = getByRole(document.body, 'textbox') as HTMLTextAreaElement;
  expect(field.value).toBe(clipboard.mock.calls[0][0]);
  expect(field.value).toContain(question);
  expect(field.selectionEnd).toBe(field.value.length);
  await press('{Escape}');
  expect(document.querySelector('.copy-manual')).toBeNull();
  await click(button('复制给 AI'));
  expect((getByRole(document.body, 'textbox') as HTMLTextAreaElement).value).toContain(question);
});

it.each([
  [320, 'en'],
  [390, 'en'],
  [320, 'zh-Hans'],
  [390, 'zh-Hans'],
] as const)(
  'keeps the connection control keyboard accessible at %i px in %s',
  async (width, locale) => {
    const { happyDOM } = window as typeof window & { happyDOM: DetachedWindowAPI };
    const original = window.innerWidth;
    happyDOM.setViewport({ width });
    onTestFinished(() => happyDOM.setViewport({ width: original }));
    const style = document.createElement('style');
    style.textContent =
      readFileSync('src/app/controls.css', 'utf8') + readFileSync('src/app/handoff.css', 'utf8');
    document.body.appendChild(style);
    localStorage.setItem(LOCALE_KEY, locale);
    open();
    const en = locale === 'en';
    const trigger = button(en ? 'Connect local agent' : '连接本地 Agent');
    expect(trigger.querySelector('svg')).toBeTruthy();
    expect(trigger.querySelector('.compact')?.textContent).toBe(
      en ? 'Connect agent' : '连接 Agent',
    );
    expect(getComputedStyle(trigger).minHeight).toBe('44px');
    expect(getComputedStyle(document.querySelector('.topbar')!).gridTemplateColumns).toBe(
      'auto 1fr',
    );
    trigger.focus();
    await press('{Enter}');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const panel = getByRole(document.body, 'dialog');
    expect(panel.querySelector('input')).toBeNull();
    expect(panel.querySelectorAll('button')).toHaveLength(2);
    const guide = panel.querySelector('textarea')!;
    expect(guide.readOnly).toBe(true);
    expect(getComputedStyle(guide).overflowWrap).toBe('anywhere');
    expect(getComputedStyle(guide).resize).toBe('none');
    expect(getComputedStyle(guide).overflow).toBe('hidden');
    expect(getComputedStyle(panel).overflowY).toBe('auto');
    const copy = button(en ? 'Copy instructions' : '复制指令');
    expect(copy.querySelector('svg')).toBeTruthy();
    if (en) {
      const detail = copy.querySelector('.copy-detail')!;
      expect(getComputedStyle(detail).display === 'none').toBe(width === 320);
    }
    expect(copy.compareDocumentPosition(guide) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await click(button(en ? 'Close' : '关闭'));
    expect(document.activeElement).toBe(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  },
);
