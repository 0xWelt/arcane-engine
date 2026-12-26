// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vite-plus/test';
import { CuePaused } from '../../app/useCue.ts';
import { castZhouyi } from './cast.ts';
import { LineTable, ZhouyiCast } from './CastPanel.tsx';
import { firstThrow } from './sequence.ts';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('shares one frame clock and cancels it on pause, visibility loss, landing and unmount', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const detail = castZhouyi({
    question: '投掷',
    method: 'coins',
    coinFaces: Array.from({ length: 6 }, () => ['back', 'character', 'character']),
  }).detail;
  const node = document.createElement('div');
  const root = createRoot(node);
  const random = vi.spyOn(crypto, 'getRandomValues');
  function show(paused = false, count = 0) {
    act(() =>
      root.render(
        createElement(
          CuePaused,
          { value: paused },
          createElement(LineTable, { detail, step: { ...firstThrow, count } }),
        ),
      ),
    );
  }
  function hide(value: boolean) {
    hidden.mockReturnValue(value);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
  }
  try {
    show();
    const first = node.innerHTML;
    expect(vi.getTimerCount()).toBe(1);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    const flying = node.innerHTML;
    expect(flying).not.toEqual(first);
    show(true);
    expect(vi.getTimerCount()).toBe(0);
    act(() => {
      vi.advanceTimersByTime(1900);
    });
    show();
    expect(node.innerHTML).toEqual(flying);
    hide(true);
    expect(vi.getTimerCount()).toBe(0);
    hide(false);
    expect(vi.getTimerCount()).toBe(1);
    act(() => {
      vi.advanceTimersByTime(1040);
    });
    expect(vi.getTimerCount()).toBe(0);
    expect(node.innerHTML).not.toMatch(/NaN|Infinity/);
    show(false, 1);
    expect(vi.getTimerCount()).toBe(1);
    expect(random).not.toHaveBeenCalled();
  } finally {
    act(() => root.unmount());
  }
  expect(vi.getTimerCount()).toBe(0);
});

function tick(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

it.each([2, 6])('keeps the original throw through pause and %i manual lines', (count) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
    ],
  });
  const node = document.body.appendChild(document.createElement('div'));
  const root = createRoot(node);
  const random = vi.spyOn(crypto, 'getRandomValues');
  const props = {
    question: '原问',
    record: null,
    onQuestion: vi.fn(),
    onCancel: vi.fn(),
    onBusy: vi.fn(),
    onComplete: vi.fn(),
  };
  const show = (value = false) =>
    act(() => root.render(createElement(CuePaused, { value }, createElement(ZhouyiCast, props))));
  const click = (selector: string) => act(() => node.querySelector<HTMLElement>(selector)!.click());
  try {
    show();
    click('input[type=checkbox]');
    click('.begin');
    const draws = random.mock.calls.length;
    expect(draws).toBeGreaterThan(0);
    tick(150);
    show(true);
    tick(5000);
    expect(node.querySelectorAll('.line-register b')).toHaveLength(0);
    show();
    const rows = [];
    for (let i = 0; i < count; i++) {
      click('.controls .btn-primary');
      expect(node.querySelectorAll('.line-register b')).toHaveLength(i);
      tick(1040);
      expect(node.querySelectorAll('.line-register b')).toHaveLength(i + 1);
      rows.push(
        Array.from(node.querySelectorAll('.cash'), (coin) => coin.getAttribute('data-land')),
      );
      if (i + 1 < count) {
        tick(5000);
        expect(node.querySelectorAll('.is-tossing')).toHaveLength(0);
        click('.controls .btn-primary');
      }
    }
    if (count < 6) {
      click('.controls .btn-primary');
      tick(180);
      click('.controls button:last-child');
      click('.controls button:last-child');
    }
    tick(1300);
    tick(2100);
    expect(props.onBusy.mock.calls).toEqual([[true], [false]]);
    expect(props.onComplete).toHaveBeenCalledTimes(1);
    expect(props.onComplete.mock.calls[0][0].detail.coinFaces.slice(0, count)).toEqual(rows);
    expect(random).toHaveBeenCalledTimes(draws);
  } finally {
    act(() => root.unmount());
    node.remove();
  }
});

it('replays a legacy character-back nine without frames, scoring changes or delivery', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const media = window.matchMedia.bind(window);
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    media(query.includes('prefers-reduced-motion') ? '(min-width: 0px)' : query),
  );
  const frame = vi.spyOn(window, 'requestAnimationFrame');
  const random = vi.spyOn(crypto, 'getRandomValues');
  const record = {
    ...castZhouyi({
      question: '旧局',
      conventionId: 'character-back',
      coinFaces: Array.from({ length: 6 }, () => ['back', 'back', 'back']),
    }),
    id: 'saved',
  };
  const saved = structuredClone(record);
  const node = document.createElement('div');
  const root = createRoot(node);
  const props = {
    question: record.question,
    record,
    onQuestion: vi.fn(),
    onBusy: vi.fn(),
    onComplete: vi.fn(),
    onCancel: vi.fn(),
  };
  try {
    act(() => root.render(createElement(ZhouyiCast, props)));
    tick(0);
    expect(node.querySelectorAll('.cash[data-land="character"]')).toHaveLength(3);
    expect(node.querySelector('.line-register b')?.textContent).toBe('9 · 老阳');
    for (let n = 0; n < 12; n++) tick(0);
    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(props.onComplete).not.toHaveBeenCalled();
    expect(props.onBusy).not.toHaveBeenCalled();
    expect(frame).not.toHaveBeenCalled();
    expect(random).not.toHaveBeenCalled();
    expect(record).toEqual(saved);
  } finally {
    act(() => root.unmount());
  }
});
