import { describe, expect, it } from 'vite-plus/test';
import { CARDS } from './catalog.ts';
import { drawCards, shuffle, type DrawRng } from './engine.ts';

function cyclingRng(values: number[]): DrawRng {
  let index = 0;
  return {
    int: (max: number) => {
      const value = values[index % values.length];
      index += 1;
      return value % max;
    },
  };
}

describe('牌组', () => {
  it('是标准的七十八张，互不重复', () => {
    expect(CARDS).toHaveLength(78);
    expect(new Set(CARDS.map((card) => card.id)).size).toBe(78);
    expect(CARDS.filter((card) => card.arcana === 'major')).toHaveLength(22);
    expect(CARDS.filter((card) => card.arcana === 'minor')).toHaveLength(56);
    expect(CARDS.filter((card) => card.id === 'major-0')[0]?.nameZh).toBe('愚者');
    expect(CARDS.filter((card) => card.id === 'major-8')[0]?.nameEn).toBe('Strength');
    expect(CARDS.filter((card) => card.id === 'major-8')[0]?.waiteTitle).toBe('Fortitude');
    expect(CARDS.filter((card) => card.id === 'major-11')[0]?.nameEn).toBe('Justice');
    expect(CARDS.filter((card) => card.id === 'major-20')[0]?.waiteTitle).toBe('The Last Judgment');
    for (const suit of ['wands', 'cups', 'swords', 'pentacles'] as const) {
      expect(CARDS.filter((card) => card.suit === suit)).toHaveLength(14);
    }
    const cupsTwo = CARDS.find((card) => card.id === 'cups-2');
    expect(cupsTwo?.waiteReversed).toBeNull();
    expect(cupsTwo?.waiteAdditionalReversed).toMatch(/Passion/);
  });
});

describe('洗牌与抽牌', () => {
  it('不放回抽取，且不会抽出重复的牌', () => {
    const drawn = drawCards(78, false);
    const ids = drawn.map((item) => item.card.id);
    expect(ids).toHaveLength(78);
    expect(new Set(ids).size).toBe(78);
    expect(ids.sort()).toEqual([...CARDS.map((card) => card.id)].sort());
    expect(drawn.every((item) => item.upright)).toBe(true);
  });

  it('允许逆位时各张独立判定，关闭时全部正位', () => {
    const reversed = drawCards(5, true, cyclingRng([0, 1]));
    expect(reversed.some((item) => item.upright)).toBe(true);
    expect(reversed.some((item) => !item.upright)).toBe(true);
    const upright = drawCards(5, false, cyclingRng([1, 1, 1]));
    expect(upright.every((item) => item.upright)).toBe(true);
  });

  it('洗牌打乱顺序且不丢失元素', () => {
    const items = [1, 2, 3, 4, 5, 6];
    const shuffled = shuffle(items, cyclingRng([0, 2, 1, 3, 0, 1]));
    expect(shuffled).toHaveLength(6);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(items);
    expect(shuffled).not.toEqual(items);
  });
});
