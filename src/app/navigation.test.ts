// @vitest-environment happy-dom
// @vitest-environment-options {"url":"http://127.0.0.1:43268/"}
import { getByLabelText, getByRole } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';
import { LocaleProvider } from '../i18n/context.tsx';
import { LOCALE_KEY, type Locale } from '../i18n/locale.ts';
import { importReading } from '../lib/record.ts';
import { castTarot, draftFieldsFromRecord as tarotDraft } from '../systems/tarot/cast.ts';
import { castZhouyi, draftFieldsFromRecord as zhouyiDraft } from '../systems/zhouyi/cast.ts';
import { App } from './App.tsx';

let root: Root;
let user: ReturnType<typeof userEvent.setup>;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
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

function open(path: string) {
  window.history.replaceState(null, '', path);
  act(() => root.render(createElement(LocaleProvider, null, createElement(App))));
}

async function click(role: 'link' | 'button', name: string | RegExp) {
  if (name === 'English' || name === '简体中文') {
    await act(() => user.click(getByRole(document.body, 'button', { name: /^(设置|Settings)$/ })));
    await act(() => user.click(getByRole(document.body, 'radio', { name })));
    await act(() => user.keyboard('{Escape}'));
    return;
  }
  const target = getByRole(document.body, role, { name });
  await act(() => user.click(target));
}

function checkPage(locale: Locale, page: string) {
  const en = locale === 'en';
  const brand = en ? 'Arcane Engine' : '奥术引擎';
  const room = page === 'zhouyi' || page === 'tarot';
  const name = page === 'zhouyi' ? (en ? 'Zhouyi' : '周易') : en ? 'Tarot' : '塔罗';
  const title = room ? name : page ? (en ? 'Room not found' : '未找到房间') : '';
  const link = getByRole(document.body, 'link', {
    name: en ? 'Arcane Engine · Home' : '奥术引擎 · 返回首页',
  });
  expect(link.textContent).toBe(brand);
  expect(link.hasAttribute('aria-current')).toBe(!page);
  expect(document.title).toBe(title ? title + ' · ' + brand : brand);
  expect(document.documentElement.lang).toBe(locale);
  expect(document.querySelector('h1')?.textContent).toBe(room ? name : brand);
  expect(document.querySelector('.lang [aria-checked="true"]')?.getAttribute('lang')).toBe(locale);
  const labels = [...document.querySelectorAll('.inscription')].map((node) => node.textContent);
  const inscriptions = en ? ['64 hexagrams', '78 cards'] : ['六十四卦', '七十八张牌'];
  expect(labels).toEqual(room ? [inscriptions[page === 'zhouyi' ? 0 : 1]] : inscriptions);
  if (!page) {
    expect(document.querySelector('.door-zhouyi')?.getAttribute('aria-description')).toContain(
      en ? 'three coins' : '三钱法',
    );
  }
  if (page === 'zhouyi') {
    const form = document.querySelector<HTMLFormElement>('.invocation')!;
    expect(form.querySelector('.choices, [inputmode="numeric"]')).toBeNull();
    expect(form.querySelectorAll('input')).toHaveLength(1);
    expect(
      getByRole(form, 'checkbox', {
        name: en ? 'Throw all six in sequence' : '自动连掷六次',
        checked: true,
      }),
    ).toBeTruthy();
    expect(form.querySelector('details')?.textContent).toContain(
      en ? 'one line at a time' : '手动逐爻',
    );
    expect(form.innerHTML).not.toMatch(
      /两数|先天数|正整数|two numbers|positive integer|Way of casting/i,
    );
  }
  if (room)
    expect(document.querySelector('textarea')?.placeholder).toBe(
      en ? 'Write your question here' : '把要问的事写在这里',
    );
  if (page && !room)
    expect(document.querySelector('.missing')?.textContent).toBe(
      en ? 'This room is not here.' : '没有这个房间。',
    );
}

it.each(['', 'zhouyi', 'tarot', 'tarot/missing'])(
  'localizes direct visits, language changes and reloads at /%s',
  async (page) => {
    localStorage.setItem(LOCALE_KEY, 'zh-Hans');
    open('/' + page);
    checkPage('zh-Hans', page);
    await click('button', 'English');
    checkPage('en', page);
    act(() => root.render(null));
    open('/' + page);
    checkPage('en', page);
    await click('button', '简体中文');
    checkPage('zh-Hans', page);
    await click('link', '奥术引擎 · 返回首页');
    checkPage('zh-Hans', '');
  },
);

it('keeps the selected locale when going back and forward between rooms', async () => {
  localStorage.setItem(LOCALE_KEY, 'zh-Hans');
  open('/');
  await click('link', /六十四卦 周易/);
  await click('link', '塔罗');
  await click('button', 'English');
  await act(async () => window.history.back());
  checkPage('en', 'zhouyi');
  await act(async () => window.history.forward());
  checkPage('en', 'tarot');
  await click('link', 'Arcane Engine · Home');
  checkPage('en', '');
});

const historyKey = 'arcane-engine.history.v1';
const question = '原问题 / original';
const castAt = new Date('2026-12-01T02:00:00Z');
const tarot = tarotDraft(
  castTarot({
    question,
    castAt,
    locale: 'zh-Hans',
    spread: 'single',
    drawn: [{ cardId: 'cups-2', upright: false }],
  }),
);
const zhouyi = zhouyiDraft(
  castZhouyi({ question, castAt, locale: 'en', method: 'numbers', numbers: { a: 3, b: 8 } }),
);

it('distinguishes two identical anonymous history entries by accessible name', async () => {
  const rows = ['first', 'second'].map((id) => ({ ...tarot, id, question: '' }));
  localStorage.setItem(historyKey, JSON.stringify(rows));
  localStorage.setItem(LOCALE_KEY, 'en');
  open('/');
  await click('button', 'History');
  await click('button', /^Delete · 2 · .*Two of Cups/);
  expect(JSON.parse(localStorage.getItem(historyKey)!)).toEqual([rows[0]]);
});

function tick() {
  act(() => {
    vi.advanceTimersByTime(3000);
  });
}

it('updates coin and saved number cues in place without a second cast', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  localStorage.setItem(LOCALE_KEY, 'zh-Hans');
  const saved = JSON.stringify([{ ...zhouyi, id: 'numbers' }]);
  localStorage.setItem(historyKey, saved);
  open('/zhouyi');
  await act(() => user.type(getByRole(document.body, 'textbox'), question));
  await act(() => user.click(getByRole(document.body, 'checkbox', { name: '自动连掷六次' })));
  const random = vi.spyOn(crypto, 'getRandomValues');
  await click('button', '掷初爻');
  const count = random.mock.calls.length;
  await click('button', 'English');
  expect(document.querySelector('.cue')?.textContent).toBe('Casting the first line');
  tick();
  expect(document.querySelector('.cash')?.getAttribute('aria-label')).toMatch(
    /^(Inscribed, 2|Plain, 3)$/,
  );
  await click('button', 'Cancel');
  await click('button', 'History');
  await click('button', /^Zhouyi .*original/);
  await click('button', 'More actions');
  await click('button', 'Replay');
  expect(document.querySelector('.cue')?.textContent).toBe('Drawing the first line');
  tick();
  expect(document.querySelector('.cue')?.textContent).toBe('1 line complete.');
  await click('button', '简体中文');
  expect(document.querySelector('.cue')?.textContent).toBe('已得 1 爻。');
  await click('button', '跳过演出');
  expect(random.mock.calls.length).toBe(count);
  expect(localStorage.getItem(historyKey)).toBe(saved);
});

it('updates the selected card cues during a single draw and automatic replay without redrawing', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  localStorage.setItem(LOCALE_KEY, 'en');
  open('/tarot');
  await click('button', 'Single');
  await act(() => user.type(getByRole(document.body, 'textbox'), question));
  const random = vi.spyOn(crypto, 'getRandomValues');
  const cue = () => document.querySelector('.cue')?.textContent;
  await click('button', 'Shuffle and choose');
  const count = random.mock.calls.length;
  await click('button', '简体中文');
  expect(cue()).toContain('洗牌');
  tick();
  await click('button', 'English');
  expect(cue()).toBe('Choose a card');
  await click('button', 'Pick card 1');
  tick();
  tick();
  expect(cue()).toBe('Turn the card');
  await click('button', 'Turn the card');
  expect(cue()).toBe('Card revealed');
  tick();
  await click('button', 'More actions');
  await click('button', 'Replay');
  tick();
  expect(cue()).toBe('Dealing');
  tick();
  tick();
  tick();
  expect(cue()).toBe('Revealing');
  await click('button', '简体中文');
  expect(cue()).toBe('正在翻牌');
  await click('button', '跳过演出');
  expect(random.mock.calls.length).toBe(count);
  expect(JSON.parse(localStorage.getItem(historyKey)!)).toHaveLength(1);
});

it.each([tarot, zhouyi])(
  'reads a saved $systemId in the other language without changing the v1 export or history',
  async (record) => {
    const en = record.locale !== 'en';
    const raw = JSON.stringify([{ ...record, id: 'old' }]);
    localStorage.setItem(historyKey, raw);
    localStorage.setItem(LOCALE_KEY, en ? 'en' : 'zh-Hans');
    const random = vi.spyOn(crypto, 'getRandomValues');
    open('/');
    await click('button', en ? 'History' : '本机记录');
    const time = '2026-12-01 10:00:00' + (en ? ' (Beijing time)' : '（北京时间）');
    expect(document.querySelector('.history-open')?.textContent).toContain(time);
    await click('button', en ? /^Tarot .*Two of Cups \(reversed\)/ : /^周易 .*晋之否/);
    expect(document.querySelector('.facts')?.textContent).toContain(time);
    expect(document.querySelector('.question-quote')?.textContent).toBe(question);
    expect(document.querySelector('.cite-text')?.getAttribute('lang')).toBe(en ? 'en' : 'zh-Hans');
    const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await click('button', en ? 'Copy for AI' : '复制给 AI');
    const copied = clipboard.mock.calls[0][0];
    expect(copied).toContain(en ? 'Arcane Engine · Tarot' : '奥术引擎 · 周易');
    expect(copied).toContain(question);
    const download = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fixture');
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await click('button', en ? 'More actions' : '更多操作');
    await click('button', en ? 'Export JSON · Without question' : '导出 JSON · 不含问题');
    const exported = importReading(JSON.parse(await (download.mock.calls[0][0] as Blob).text()));
    expect(exported).toMatchObject({
      locale: record.locale,
      timeLabel: record.timeLabel,
      detail: record.detail,
      question: '',
    });
    await click('button', en ? '简体中文' : 'English');
    expect(document.querySelector('.facts')?.textContent).toContain(en ? '逆位' : '(Beijing time)');
    expect(document.querySelector('.result')?.textContent).toContain(
      en ? '附义' : 'Lower: 坤 Kūn · Upper: 离 Lí',
    );
    const source = document.querySelector<HTMLDetailsElement>('.original')!;
    expect(source.open).toBe(false);
    expect(source.querySelector('blockquote')?.lang).toBe(en ? 'en' : 'zh-Hans');
    source.open = true;
    await click('button', en ? 'English' : '简体中文');
    await click('button', en ? '简体中文' : 'English');
    expect(document.querySelector<HTMLDetailsElement>('.original')?.open).toBe(false);
    await click('button', en ? '更多操作' : 'More actions');
    await click('button', en ? '重温仪式' : 'Replay');
    await click('button', en ? '跳过演出' : 'Skip');
    expect(document.querySelector('.original blockquote')?.textContent).toBe(
      source.querySelector('blockquote')?.textContent,
    );
    expect(random).not.toHaveBeenCalled();
    expect(localStorage.getItem(historyKey)).toBe(raw);
  },
);

it.each(['zh-Hans', 'en'])(
  'localizes the ledger, import errors and clearing damaged records (%s)',
  async (locale) => {
    const en = locale === 'en';
    localStorage.setItem(historyKey, '[null]');
    localStorage.setItem(LOCALE_KEY, locale);
    open('/');
    expect(getByRole(document.body, 'alert').textContent).toContain(en ? 'unreadable' : '无法读取');
    await click('button', en ? 'History' : '本机记录');
    const field = getByLabelText(document.body, en ? 'Reading file' : '记录文件');
    await act(() =>
      user.upload(field, new File(['{}'], 'invalid.json', { type: 'application/json' })),
    );
    expect(document.querySelector('.import-reading [role="alert"]')?.textContent).toContain(
      en ? 'Cannot open' : '无法打开',
    );
    expect(localStorage.getItem(historyKey)).toBe('[null]');
    await click('button', en ? 'Clear' : '清空');
    await click(
      'button',
      en ? 'Delete all including unreadable records?' : '确认连同损坏记录全部删除？',
    );
    expect(document.querySelector('.session-note')?.textContent).toBe(
      en ? 'Local history cleared.' : '已清空本机历史。',
    );
    await click('button', en ? 'History' : '本机记录');
    expect(document.querySelector('.empty')?.textContent).toContain(
      en ? 'History stays' : '历史保存在',
    );
    expect(localStorage.getItem(historyKey)).toBeNull();
  },
);
