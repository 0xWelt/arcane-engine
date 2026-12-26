import type { ZhouyiDetail } from './present.ts';

export type ThrowStep = { count: number; phase: 'throw' | 'rest' | 'change' };

export const firstThrow: ThrowStep = { count: 0, phase: 'throw' };

export function advance(step: ThrowStep): ThrowStep | null {
  switch (step.phase) {
    case 'throw':
      return { count: step.count + 1, phase: 'rest' };
    case 'rest':
      return { count: step.count, phase: step.count === 6 ? 'change' : 'throw' };
    case 'change':
      return null;
  }
}

export function cueDelay(detail: ZhouyiDetail, step: ThrowStep, auto: boolean, still: boolean) {
  if (step.phase === 'change') return still ? 0 : 2100;
  if (step.phase === 'throw') return still ? 0 : detail.coinFaces ? 1040 : 210;
  if (step.count === 6) return still ? 0 : 1300;
  if (!auto) return null;
  return still ? 0 : detail.coinFaces ? 420 : 80;
}
