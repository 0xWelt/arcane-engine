import { describe, expect, it } from 'vite-plus/test';
import { HEXAGRAMS, lookupHexagram } from './catalog.ts';
import {
  castFromNumbers,
  changedBits,
  originalBits,
  valueFromBacks,
  type LineValue,
} from './engine.ts';
import { presentZhouyi } from './present.ts';
import { readByZhuXi } from './reading.ts';

function line(bits: string, movingAt: number[]): LineValue[] {
  return bits.split('').map((bit, index) => {
    const yang = bit === '1';
    const moves = movingAt.includes(index);
    if (yang && moves) return 9 as const;
    if (yang) return 7 as const;
    if (moves) return 6 as const;
    return 8 as const;
  });
}

describe('三钱', () => {
  it('背 3、字 2 合成 9、8、7、6', () => {
    expect(valueFromBacks(3)).toBe(9);
    expect(valueFromBacks(2)).toBe(8);
    expect(valueFromBacks(1)).toBe(7);
    expect(valueFromBacks(0)).toBe(6);
  });
});

describe('六十四卦', () => {
  it('文王序与爻象一一对应', () => {
    expect(HEXAGRAMS).toHaveLength(64);
    expect(new Set(HEXAGRAMS.map((hex) => hex.bits)).size).toBe(64);
    expect(lookupHexagram('111111').name).toBe('乾');
    expect(lookupHexagram('000000').name).toBe('坤');
    expect(lookupHexagram('111001')).toMatchObject({ number: 26, name: '大畜' });
    expect(lookupHexagram('011011').name).toBe('巽');
    expect(HEXAGRAMS[3]?.statement).toContain('初筮告，再三渎，渎则不告');
  });
});

describe('考变占', () => {
  it('零爻变读本卦卦辞', () => {
    const values: LineValue[] = [7, 7, 7, 7, 7, 7];
    const reading = readByZhuXi(values);
    expect(reading.changeCount).toBe(0);
    expect(reading.citations.map((cite) => cite.heading)).toEqual(['本卦卦辞']);
    expect(reading.citations[0]?.text).toContain('元亨');
    expect(lookupHexagram(originalBits(values)).number).toBe(1);
  });

  it('一爻变读本卦该爻', () => {
    const reading = readByZhuXi([7, 7, 7, 7, 9, 7]);
    expect(reading.citations[0]).toMatchObject({
      role: 'primary',
      heading: '本卦九五',
    });
    expect(reading.citations[0]?.text).toContain('飞龙在天');
  });

  it('二爻变以上爻为主，大畜之巽', () => {
    const values = line('111001', [0, 4]);
    const reading = readByZhuXi(values);
    expect(lookupHexagram(changedBits(values)).name).toBe('巽');
    expect(reading.citations.map((cite) => [cite.role, cite.heading])).toEqual([
      ['primary', '本卦六五'],
      ['secondary', '本卦初九'],
    ]);
    expect(reading.citations[0]?.text).toBe(lookupHexagram('111001').lines[4]);
    expect(reading.citations[1]?.text).toBe(lookupHexagram('111001').lines[0]);
  });

  it('三爻变按初爻分前十与后十', () => {
    const frontValues = line('100010', [0, 3, 4]);
    const front = readByZhuXi(frontValues);
    expect(front.group).toBe('前十卦');
    expect(lookupHexagram(originalBits(frontValues)).name).toBe('屯');
    expect(lookupHexagram(changedBits(frontValues)).name).toBe('豫');
    expect(front.citations.map((cite) => cite.heading)).toEqual(['本卦卦辞', '之卦卦辞']);
    expect(front.citations[0]?.role).toBe('primary');
    expect(front.citations[0]?.text).toContain('利建侯');

    const back = readByZhuXi(line('111111', [1, 2, 3]));
    expect(back.group).toBe('后十卦');
    expect(back.citations.map((cite) => cite.source)).toEqual(['changed', 'original']);
  });

  it('四爻变读之卦两静爻，下爻为主', () => {
    const values = line('111111', [1, 2, 3, 4]);
    const reading = readByZhuXi(values);
    const changed = lookupHexagram(changedBits(values));
    expect(reading.citations[0]?.text).toBe(changed.lines[0]);
    expect(reading.citations[0]?.role).toBe('primary');
    expect(reading.citations[1]?.text).toBe(changed.lines[5]);
    expect(reading.citations[0]?.text).not.toBe(lookupHexagram('111111').lines[0]);
  });

  it('五爻变读之卦唯一静爻', () => {
    const values = line('111111', [0, 1, 2, 3, 4]);
    const reading = readByZhuXi(values);
    const changed = lookupHexagram(changedBits(values));
    expect(reading.citations).toHaveLength(1);
    expect(reading.citations[0]?.text).toBe(changed.lines[5]);
    expect(reading.citations[0]?.heading.startsWith('之卦')).toBe(true);
  });

  it('六爻变：乾用九，坤用六，其余读之卦卦辞', () => {
    const qian = readByZhuXi([9, 9, 9, 9, 9, 9]);
    expect(qian.citations[0]?.heading).toBe('用九');
    expect(qian.citations[0]?.text).toContain('见群龙无首');
    expect(lookupHexagram(changedBits([9, 9, 9, 9, 9, 9])).name).toBe('坤');

    const kun = readByZhuXi([6, 6, 6, 6, 6, 6]);
    expect(kun.citations[0]?.heading).toBe('用六');
    expect(kun.citations[0]?.text).toContain('利永贞');
    expect(lookupHexagram(changedBits([6, 6, 6, 6, 6, 6])).name).toBe('乾');

    const other = readByZhuXi(line('100010', [0, 1, 2, 3, 4, 5]));
    expect(other.citations[0]?.kind).toBe('statement');
    expect(other.citations[0]?.source).toBe('changed');
    expect(other.citations[0]?.heading).toBe('之卦卦辞');
  });
});

describe('两数', () => {
  it('余数 0 作 8 或 6，并且只动一爻', () => {
    const same = castFromNumbers(8, 8);
    expect(same.upper.name).toBe('坤');
    expect(same.lower.name).toBe('坤');
    expect(same.moving).toBe(4);
    expect(same.values.filter((value) => value === 6 || value === 9)).toHaveLength(1);

    const wrapped = castFromNumbers(8, 4);
    expect(wrapped.upper.name).toBe('坤');
    expect(wrapped.lower.name).toBe('震');
    expect(wrapped.moving).toBe(6);

    const qian = castFromNumbers(1, 1);
    expect(qian.upper.name).toBe('乾');
    expect(qian.lower.name).toBe('乾');
    expect(qian.moving).toBe(2);
  });
});

describe('记录', () => {
  it('写出问题、北京时间、钱面和当读', () => {
    const view = presentZhouyi({
      question: '这件事可做吗',
      castAt: new Date('2026-12-01T02:00:00Z'),
      detail: {
        version: 1,
        method: 'coins',
        conventionId: 'back-three',
        values: line('111001', [0, 4]),
        coinFaces: null,
        numbers: null,
      },
    });
    expect(view.title).toBe('大畜之巽');
    expect(view.timeLabel).toBe('2026-12-01 10:00:00（北京时间）');
    expect(view.plainText).toContain('这件事可做吗');
    expect(view.plainText).toContain('三钱法');
    expect(view.plainText).toContain('字面计 2，光背计 3。');
    expect(view.plainText).toContain('主 · 本卦六五');
    expect(view.plainText).toContain('辅 · 本卦初九');
    expect(view.plainText.startsWith('请根据下面这份记录帮助解释')).toBe(true);
    expect(view.plainText.endsWith('按传统读法对照记录里的原文。')).toBe(true);
    expect(view.plainText).not.toContain('不是必然的预言');
  });
});
