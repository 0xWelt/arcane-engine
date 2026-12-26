// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vite-plus/test';
import { CuePaused } from '../../app/useCue.ts';
import { castTarot } from './cast.ts';
import { TarotCast } from './CastPanel.tsx';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each(['single', 'three'] as const)(
  'moves only picked leaves and reveals %s in replay order',
  (spread) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const drawn = [
      { cardId: 'major-0', upright: false },
      { cardId: 'major-6', upright: true },
      { cardId: 'major-18', upright: false },
    ].slice(0, spread === 'single' ? 1 : 3);
    const record = { ...castTarot({ question: '选牌', spread, drawn }), id: 'replay' };
    const props = {
      question: record.question,
      record,
      onQuestion: vi.fn(),
      onBusy: vi.fn(),
      onComplete: vi.fn(),
      onCancel: vi.fn(),
    };
    const random = vi.spyOn(crypto, 'getRandomValues');
    const node = document.createElement('div');
    const root = createRoot(node);
    const show = (value = false) =>
      act(() => root.render(createElement(CuePaused, { value }, createElement(TarotCast, props))));
    function tick(ms: number) {
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    }
    try {
      show();
      const fan = node.querySelectorAll('.leaf');
      expect(fan).toHaveLength(9);
      for (const leaf of fan) expect(leaf.querySelectorAll('.gilt')).toHaveLength(4);
      tick(1480);
      for (const i of drawn.keys()) {
        tick(350);
        const placed = node.querySelectorAll('.placed');
        expect(placed).toHaveLength(i + 1);
        expect(placed[i].getAttribute('style')).toBe(fan[i].getAttribute('style'));
        expect(fan[i].classList.contains('is-picked')).toBe(true);
        expect(node.querySelector('.scan')).toBeNull();
      }
      tick(490);
      tick(720);
      show(true);
      tick(3000);
      expect(node.querySelector('.pack[data-paused]')).toBeTruthy();
      expect(node.querySelector('.scan')).toBeNull();
      show();
      for (const [i, face] of drawn.entries()) {
        tick(i === 0 ? 60 : 960);
        const scans = node.querySelectorAll('.scan');
        expect(scans).toHaveLength(i + 1);
        expect(scans[i].getAttribute('src')).toContain(face.cardId + '.jpg');
        expect(scans[i].classList.contains('is-reversed')).toBe(!face.upright);
      }
      tick(2400);
      expect(props.onCancel).toHaveBeenCalledTimes(1);
      expect(props.onBusy).not.toHaveBeenCalled();
      expect(props.onComplete).not.toHaveBeenCalled();
      expect(random).not.toHaveBeenCalled();
    } finally {
      act(() => root.unmount());
    }
  },
);
