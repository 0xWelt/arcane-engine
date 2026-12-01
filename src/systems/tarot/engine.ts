import { CARDS, type TarotCard } from "./catalog.ts";

export interface DrawRng {
  /** Unbiased integer in [0, max). */
  int: (max: number) => number;
}

/** Cryptographic integer in [0, max). */
export function randomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0) {
    throw new Error(`随机范围必须是正整数，收到 ${max}`);
  }
  const cap = 0x100000000;
  const limit = Math.floor(cap / max) * max;
  const buffer = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);
  return value % max;
}

export function randomBit(): 0 | 1 {
  return randomInt(2) === 1 ? 1 : 0;
}

export function shuffle<T>(items: readonly T[], rng: DrawRng = { int: randomInt }): T[] {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swap = rng.int(index + 1);
    const current = next[index];
    next[index] = next[swap];
    next[swap] = current;
  }
  return next;
}

export interface DrawnCard {
  card: TarotCard;
  upright: boolean;
}

/**
 * Shuffle the 78-card deck and draw the first `count` cards without replacement.
 * When reversals are allowed, each drawn card is reversed if the random bit is 1.
 */
export function drawCards(
  count: number,
  reversals: boolean,
  rng: DrawRng = { int: randomInt },
): DrawnCard[] {
  if (!Number.isInteger(count) || count < 1 || count > CARDS.length) {
    throw new Error(`抽牌张数必须在 1 到 ${CARDS.length} 之间，收到 ${count}`);
  }
  const deck = shuffle(CARDS, rng);
  const seen = new Set<string>();
  return deck.slice(0, count).map((card) => {
    if (seen.has(card.id)) throw new Error("抽牌出现了重复的牌，这不应发生。");
    seen.add(card.id);
    const upright = reversals ? rng.int(2) === 0 : true;
    return { card, upright };
  });
}
