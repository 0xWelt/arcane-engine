import { flushSync } from 'react-dom';
import { useLayoutEffect, useRef, type MouseEvent } from 'react';

export function geometry(x: number, y: number, width: number, height: number) {
  return {
    x,
    y,
    radius: Math.ceil(Math.hypot(Math.max(x, width - x), Math.max(y, height - y))) + 2,
  };
}

export function origin(button: HTMLElement, event?: MouseEvent) {
  const rect = button.getBoundingClientRect();
  return event && (event.detail > 0 || (event.nativeEvent as PointerEvent).pointerType === 'touch')
    ? geometry(event.clientX, event.clientY, window.innerWidth, window.innerHeight)
    : geometry(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
        window.innerWidth,
        window.innerHeight,
      );
}

export function useReveal() {
  const active = useRef<((commit: boolean) => void) | null>(null);
  useLayoutEffect(() => () => active.current?.(false), []);

  return (button: HTMLElement, point: ReturnType<typeof geometry>, change: () => void) => {
    active.current?.(true);
    // A preceding capture may still have had its update queued when this event arrived.
    if (button.getAttribute('aria-checked') === 'true') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      change();
      return;
    }
    const root = document.documentElement;
    root.style.setProperty('--wave-x', point.x + 'px');
    root.style.setProperty('--wave-y', point.y + 'px');
    root.style.setProperty('--wave-reach', point.radius + 'px');
    // Keep the ring texture inside the captured viewport, then scale its own layer.
    const size = Math.max(1, Math.min(window.innerWidth, window.innerHeight, 1024) - 16);
    root.style.setProperty('--wave-size', size + 'px');
    root.style.setProperty('--wave-scale', String((2 * point.radius) / size));
    const halo = document.createElement('div');
    halo.className = 'wave-halo';
    halo.setAttribute('aria-hidden', 'true');
    let transition: ViewTransition | undefined;
    let committed = false;
    let timer: number;
    function apply() {
      if (committed || active.current !== stop) return;
      committed = true;
      flushSync(change);
    }
    function stop(commit: boolean) {
      if (active.current !== stop) return;
      if (commit) apply();
      active.current = null;
      window.clearTimeout(timer);
      transition?.skipTransition();
      halo.remove();
      delete root.dataset.reveal;
      for (const name of ['--wave-x', '--wave-y', '--wave-reach', '--wave-size', '--wave-scale'])
        root.style.removeProperty(name);
    }
    function fallback() {
      if (active.current !== stop) return;
      transition = undefined;
      delete root.dataset.reveal;
      apply();
      halo.classList.add('wave-fallback');
      document.body.append(halo);
      if (halo.showPopover) {
        halo.popover = 'manual';
        try {
          halo.showPopover();
        } catch {
          halo.removeAttribute('popover');
        }
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(() => stop(true), 790);
    }
    active.current = stop;
    if (!document.startViewTransition) {
      fallback();
      return;
    }
    root.dataset.reveal = '';
    // Never leave the interface waiting for a suspended or rejected capture.
    timer = window.setTimeout(() => stop(true), 1500);
    try {
      transition = document.startViewTransition(() => {
        if (active.current !== stop) return;
        apply();
        document.body.append(halo);
      });
      const current = transition;
      void current.ready.catch(fallback);
      void current.finished.then(() => {
        if (transition === current) stop(true);
      }, fallback);
    } catch {
      fallback();
    }
  };
}
