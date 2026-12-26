import { useEffect, useRef } from 'react';
import { drawInstrument, plate, sky, type Luminary } from './armillary.ts';

function drawingContext(canvas: HTMLCanvasElement) {
  try {
    return canvas.getContext('2d');
  } catch {
    // A blocked canvas must leave the illustrated links usable.
    return null;
  }
}

export function Orrery({ id }: { id: Luminary }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const door = canvas.parentElement!;
    const context = drawingContext(canvas);
    if (!context) return;
    const ctx = context;
    const still = matchMedia('(prefers-reduced-motion: reduce), (update: slow)');
    let visible = !window.IntersectionObserver;
    let overBudget = 0;
    let frame = 0;
    let previous = 0;
    let elapsed = id === 'zhouyi' ? -100 : -220;
    let x = 0;
    let y = 0;
    let targetX = 0;
    let targetY = 0;

    function request() {
      if (!visible || document.hidden || frame || !canvas.isConnected) return;
      frame = requestAnimationFrame(paint);
    }

    function paint(now: number) {
      frame = 0;
      const dt = previous ? Math.min(64, now - previous) : 16;
      if (dt < 14) {
        request();
        return;
      }
      previous = now;
      const fixed = overBudget >= 3 || still.matches;
      elapsed = fixed ? 1500 : Math.min(1500, elapsed + dt);
      const lift = (1 - Math.max(0, elapsed) / 1500) ** 3;
      const ease = 1 - Math.exp(-dt / 105);
      x = fixed ? 0 : x + (targetX - x) * ease;
      y = fixed ? 0 : y + (targetY - y) * ease;
      const start = performance.now();
      ctx.clearRect(0, 0, plate, sky);
      drawInstrument(ctx, id, { x, y, lift });
      // Ignore isolated stalls. Repeated slow frames fall back to one still render.
      if (!fixed) overBudget = performance.now() - start > 16 ? overBudget + 1 : 0;
      if (
        !fixed &&
        (lift || overBudget >= 3 || Math.abs(targetX - x) + Math.abs(targetY - y) > 0.003)
      )
        request();
      else previous = 0;
    }

    function sync() {
      if (frame) cancelAnimationFrame(frame);
      frame = previous = 0;
      if (still.matches) targetX = targetY = 0;
      // The drawing ends well above the lettering. Never allocate a full-window canvas.
      const width = Math.min(plate, Math.ceil(door.clientWidth * Math.min(2, devicePixelRatio)));
      if (!width || !visible || document.hidden) return;
      if (canvas.width !== width) {
        canvas.width = width;
        canvas.height = Math.round((width * sky) / plate);
      }
      ctx.setTransform(width / plate, 0, 0, width / plate, 0, 0);
      request();
    }
    const resize = window.ResizeObserver && new ResizeObserver(sync);
    resize?.observe(door);
    const intersection =
      window.IntersectionObserver &&
      new IntersectionObserver((entries) => {
        visible = entries.at(-1)!.isIntersecting;
        sync();
      });
    intersection?.observe(canvas);

    function aim(a: number, b: number) {
      if (overBudget >= 3 || still.matches) return;
      targetX = Math.max(-1, Math.min(1, a));
      targetY = Math.max(-1, Math.min(1, b));
      request();
    }
    function pointer(event: PointerEvent) {
      if (!event.isPrimary || overBudget >= 3 || still.matches) return;
      const rect = door.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      aim(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        ((event.clientY - rect.top) / rect.height) * 2 - 1,
      );
    }
    function focus() {
      if (door.matches(':focus-visible')) aim(id === 'zhouyi' ? 0.72 : -0.72, 0.45);
    }
    function reset(event: Event) {
      if ('isPrimary' in event && !event.isPrimary) return;
      aim(0, 0);
    }
    function release(event: PointerEvent) {
      if (event.pointerType === 'touch') reset(event);
    }
    const controller = new AbortController();
    const options = { signal: controller.signal, passive: true };
    door.addEventListener('pointerdown', pointer, options);
    door.addEventListener('pointermove', pointer, options);
    door.addEventListener('pointerup', release, options);
    door.addEventListener('pointercancel', reset, options);
    door.addEventListener('pointerleave', reset, options);
    door.addEventListener('focus', focus, options);
    door.addEventListener('blur', reset, options);
    document.addEventListener('visibilitychange', sync, options);
    window.addEventListener('resize', sync, options);
    still.addEventListener('change', sync, options);
    sync();
    return () => {
      controller.abort();
      intersection?.disconnect();
      resize?.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [id]);

  return <canvas className="orrery" ref={ref} width={plate} height={sky} aria-hidden="true" />;
}
