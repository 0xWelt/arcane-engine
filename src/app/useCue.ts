import {
  createContext,
  useContext,
  useEffectEvent,
  useLayoutEffect,
  useSyncExternalStore,
} from 'react';

export const CuePaused = createContext(false);

const motionQuery = '(prefers-reduced-motion: reduce)';

function subscribe(notify: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
}

export function useStill() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(motionQuery).matches,
    () => true,
  );
}

/** One cue per phase. A change of language, theme or surrounding UI must not restart it. */
export function useCue(phase: unknown, delay: number | null, next: () => void) {
  const paused = useContext(CuePaused);
  const fire = useEffectEvent(next);
  useLayoutEffect(() => {
    if (paused || delay === null) return;
    const timer = window.setTimeout(fire, delay);
    return () => window.clearTimeout(timer);
  }, [phase, delay, paused]);
}
