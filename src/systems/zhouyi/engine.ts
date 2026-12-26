import { trigramByXian, type Trigram } from './catalog.ts';

/** 6 old yin, 7 young yang, 8 young yin, 9 old yang. */
export type LineValue = 6 | 7 | 8 | 9;

export type CoinFace = 'back' | 'character';

export const LINE_POSITIONS = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'] as const;

export const VALUE_NAME: Record<LineValue, string> = {
  6: '老阴',
  7: '少阳',
  8: '少阴',
  9: '老阳',
};

/**
 * Three-coin sum. 背 = 3, 字 = 2.
 * 3 backs = 9, 2 backs = 8, 1 back = 7, 0 backs = 6.
 */
export function valueFromBacks(backs: number): LineValue {
  if (backs === 3) return 9;
  if (backs === 2) return 8;
  if (backs === 1) return 7;
  if (backs === 0) return 6;
  throw new Error(`背的数量必须是 0 到 3，收到 ${backs}`);
}

export function isMoving(value: LineValue): boolean {
  return value === 6 || value === 9;
}

export function isYang(value: LineValue): boolean {
  return value === 7 || value === 9;
}

/** Polarity after a moving line has changed. */
export function changedIsYang(value: LineValue): boolean {
  return value === 7 || value === 6;
}

export function randomBit(): 0 | 1 {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return (buffer[0] & 1) === 1 ? 1 : 0;
}

export function throwThreeCoins(rng: () => 0 | 1 = randomBit): {
  faces: [CoinFace, CoinFace, CoinFace];
  backs: number;
  value: LineValue;
} {
  const faces: [CoinFace, CoinFace, CoinFace] = [0, 1, 2].map(() =>
    rng() === 1 ? 'back' : 'character',
  ) as [CoinFace, CoinFace, CoinFace];
  const backs = faces.filter((face) => face === 'back').length;
  return { faces, backs, value: valueFromBacks(backs) };
}

/** Bottom line first. */
export function originalBits(values: readonly LineValue[]): string {
  return values.map((value) => (isYang(value) ? '1' : '0')).join('');
}

export function changedBits(values: readonly LineValue[]): string {
  return values.map((value) => (changedIsYang(value) ? '1' : '0')).join('');
}

/** Remainder 0 maps to the modulus itself: 8 for trigrams, 6 for the line. */
export function modCycle(value: number, modulus: number): number {
  const remainder = value % modulus;
  return remainder === 0 ? modulus : remainder;
}

export interface NumberCast {
  upper: Trigram;
  lower: Trigram;
  /** 1–6, initial line is 1. */
  moving: number;
  values: LineValue[];
}

/**
 * 梅花两数. Upper trigram from A, lower from B.
 * This cast moves exactly one line. It is not Zhu Xi's multi-line system.
 */
export function castFromNumbers(a: number, b: number): NumberCast {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 1 || b < 1) {
    throw new Error('两数都需要是正整数');
  }
  const upper = trigramByXian(modCycle(a, 8));
  const lower = trigramByXian(modCycle(b, 8));
  const moving = modCycle((a % 6) + (b % 6), 6);
  const bits = `${lower.bits}${upper.bits}`;
  const values = bits.split('').map((bit, index) => {
    const yang = bit === '1';
    const moves = index === moving - 1;
    if (yang && moves) return 9;
    if (yang) return 7;
    if (moves) return 6;
    return 8;
  }) as LineValue[];
  return { upper, lower, moving, values };
}

const POSITIONAL = ['初', '二', '三', '四', '五', '上'];

export function lineHeading(index: number, yang: boolean): string {
  const stem = yang ? '九' : '六';
  if (index === 0) return `初${stem}`;
  if (index === 5) return `上${stem}`;
  return `${stem}${POSITIONAL[index]}`;
}
