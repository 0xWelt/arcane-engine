// @vitest-environment happy-dom
import userEvent from '@testing-library/user-event';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vite-plus/test';
import { instrument, plate, sky } from './armillary.ts';
import { Foyer } from './Foyer.tsx';
import { Orrery } from './Orrery.tsx';

it.each(['zhouyi', 'tarot'] as const)(
  'keeps the near sides clear of the %s print and frame',
  (id) => {
    let top = Infinity;
    let bottom = -Infinity;
    let nearest = Infinity;
    for (const x of [-1, 0, 1])
      for (const y of [-1, 0, 1])
        for (const lift of [0, 0.5, 1]) {
          const { center, outer, inner } = instrument(id, { x, y, lift });
          for (const ring of [outer, inner]) {
            const { at, roll, edge } = ring;
            const half = ring === outer ? 26 : 10;
            for (let i = 0; i < 360; i++)
              for (const height of [-half, half]) {
                const t = (i * Math.PI) / 180;
                const [u, v] = at(t, height);
                const row = center[1] + u * Math.sin(roll) + v * Math.cos(roll);
                top = Math.min(top, row);
                bottom = Math.max(bottom, row);
                if (t >= edge && t <= Math.PI - edge) nearest = Math.min(nearest, Math.hypot(u, v));
              }
            // Equal marks on the front of a wheel are magnified by perspective.
            expect(at(Math.PI / 2, 0, 1)[1] - at(Math.PI / 2)[1]).toBeGreaterThan(
              at(-Math.PI / 2)[1] - at(-Math.PI / 2, 0, 1)[1],
            );
          }
        }
    expect(top).toBeGreaterThan(48);
    expect(bottom).toBeLessThan(sky - 72);
    expect(nearest).toBeGreaterThan(200);
  },
);

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each(['blocked', 'unsupported'])('keeps both keyboard links when canvas is %s', async (mode) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
    if (mode === 'blocked') throw new DOMException('Blocked', 'SecurityError');
    return null;
  });
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  const onNavigate = vi.fn();
  const user = userEvent.setup({ delay: null });
  try {
    act(() =>
      root.render(createElement(Foyer, { missing: false, href: (id) => '/' + id, onNavigate })),
    );
    for (const id of ['zhouyi', 'tarot']) {
      const link = document.querySelector('a[href="/' + id + '"]')!;
      expect(link.querySelector('img')?.src).toContain('/ritual/' + id + '.webp');
      expect(link.querySelector('canvas')?.getAttribute('aria-hidden')).toBe('true');
      await user.tab();
      expect(document.activeElement).toBe(link);
      await user.keyboard('{Enter}');
      expect(onNavigate).toHaveBeenLastCalledWith(id);
    }
  } finally {
    act(() => root.unmount());
  }
});

it('stops at rest, offscreen, on reduced motion and after unmount', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const frames = new Map<number, FrameRequestCallback>();
  let seq = 0;
  let now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    frames.set(++seq, fn);
    return seq;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  function advance() {
    now += 32;
    const pending = [...frames.values()];
    frames.clear();
    for (const callback of pending) callback(now);
  }
  let visible: (on: boolean) => void;
  const disconnect = vi.fn();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        visible = (on) => callback([{ isIntersecting: on }]);
      }
      observe() {}
      disconnect = disconnect;
    },
  );
  const motion = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', () => motion);
  vi.stubGlobal('devicePixelRatio', 4);
  const draw = vi.fn();
  const noop = () => {};
  const context = {
    clearRect: draw,
    save: noop,
    restore: noop,
    translate: noop,
    setTransform: noop,
    rotate: noop,
    beginPath: noop,
    rect: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    bezierCurveTo: noop,
    clip: noop,
    fill: noop,
    createLinearGradient: () => ({ addColorStop: noop }),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );
  const door = document.body.appendChild(document.createElement('a'));
  const width = vi.spyOn(door, 'clientWidth', 'get').mockReturnValue(700);
  vi.spyOn(door, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 214, 234));
  const root = createRoot(door);
  const move = () =>
    door.dispatchEvent(
      new PointerEvent('pointermove', { clientX: 590, clientY: 250, isPrimary: true }),
    );
  try {
    act(() => root.render(createElement(Orrery, { id: 'tarot' })));
    expect(frames.size).toBe(0);
    visible!(true);
    advance();
    expect(door.querySelector('canvas')?.width).toBe(plate);
    expect(draw).toHaveBeenCalledOnce();
    expect(frames.size).toBe(1);
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(frames.size).toBe(0);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(frames.size).toBe(1);
    visible!(false);
    expect(frames.size).toBe(0);
    visible!(true);
    for (let i = 0; i < 70; i++) advance();
    expect(frames.size).toBe(0);
    // A 240px portrait viewport at 4x DPR still uses a 2x backing store.
    width.mockReturnValue(214);
    window.dispatchEvent(new Event('resize'));
    advance();
    expect(door.querySelector('canvas')?.width).toBe(428);
    expect(door.querySelector('canvas')?.height).toBe(Math.round((428 * sky) / plate));
    door.dispatchEvent(new PointerEvent('pointermove', { isPrimary: false, pointerType: 'touch' }));
    expect(frames.size).toBe(0);
    const touch = new PointerEvent('pointerdown', {
      pointerType: 'touch',
      isPrimary: true,
      clientX: 35,
      clientY: 78,
      cancelable: true,
    });
    expect(door.dispatchEvent(touch)).toBe(true);
    advance();
    expect(frames.size).toBe(1);
    door.dispatchEvent(
      new PointerEvent('pointercancel', { isPrimary: true, pointerType: 'touch' }),
    );
    for (let i = 0; i < 30; i++) advance();
    expect(frames.size).toBe(0);
    vi.spyOn(door, 'matches').mockImplementation((selector) => selector === ':focus-visible');
    door.dispatchEvent(new FocusEvent('focus'));
    advance();
    expect(frames.size).toBe(1);
    door.dispatchEvent(new FocusEvent('blur'));
    for (let i = 0; i < 30; i++) advance();
    expect(frames.size).toBe(0);
    move();
    expect(frames.size).toBe(1);
    motion.matches = true;
    motion.dispatchEvent(new Event('change'));
    advance();
    move();
    expect(frames.size).toBe(0);
    motion.matches = false;
    motion.dispatchEvent(new Event('change'));
    expect(frames.size).toBe(1);
  } finally {
    act(() => root.unmount());
  }
  move();
  expect(disconnect).toHaveBeenCalledOnce();
  expect(frames.size).toBe(0);
});
