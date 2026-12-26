import { drawCards, type DrawRng } from './engine.ts';

export const fanSize = 9;

export interface Face {
  cardId: string;
  upright: boolean;
}

/** The visible fan is the first nine cards of one shuffled deck, in order. */
export function dealFan(reversals: boolean, rng?: DrawRng): Face[] {
  return drawCards(fanSize, reversals, rng).map(({ card, upright }) => ({
    cardId: card.id,
    upright,
  }));
}

/** Preserve the order already picked. Skipping takes the remaining cards from the left. */
export function completePicks(picks: readonly number[], count: number): number[] {
  const rest = Array.from({ length: fanSize }, (_, i) => i).filter((i) => !picks.includes(i));
  return [...picks, ...rest].slice(0, count);
}

export interface Deal {
  fan: Face[];
  picks: number[];
  phase: 'shuffle' | 'choose' | 'placed-all' | 'deal' | 'turn';
  auto: boolean;
  open: number;
}

export function deal(fan: Face[], auto: boolean): Deal {
  return { fan, picks: [], phase: 'shuffle', auto, open: 0 };
}

export function dealDelay(run: Deal | null, count: number, still: boolean) {
  if (!run) return null;
  const delay = (ms: number) => (still ? 0 : ms);
  switch (run.phase) {
    case 'shuffle':
      return delay(1480);
    case 'choose':
      return run.auto ? delay(350) : null;
    case 'placed-all':
      return delay(490);
    case 'deal':
      return delay(720);
    case 'turn':
      if (run.open === count) return delay(2400);
      return run.auto ? delay(run.open === 0 ? 60 : 960) : null;
  }
}

export function pickCard(run: Deal, count: number, index: number, auto = false): Deal {
  if (run.phase !== 'choose' || !run.fan[index] || run.picks.includes(index)) return run;
  const picks = [...run.picks, index];
  return { ...run, auto, picks, phase: picks.length === count ? 'placed-all' : 'choose' };
}

export function advanceDeal(run: Deal, count: number, auto = true): Deal | null {
  switch (run.phase) {
    case 'shuffle':
      return { ...run, phase: 'choose' };
    case 'choose':
      return pickCard(run, count, completePicks(run.picks, count)[run.picks.length], true);
    case 'placed-all':
      return { ...run, phase: 'deal' };
    case 'deal':
      return { ...run, phase: 'turn' };
    case 'turn':
      return run.open === count ? null : { ...run, open: run.open + 1, auto };
  }
}
