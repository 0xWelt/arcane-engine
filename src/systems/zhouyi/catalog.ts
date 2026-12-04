import raw from './data/hexagrams.json' with { type: 'json' };

export interface YongText {
  label: string;
  text: string;
  xiang: string;
}

export interface HexagramText {
  number: number;
  name: string;
  lower: string;
  upper: string;
  /** Six bits, bottom (initial) line first. 1 = yang. */
  bits: string;
  statement: string;
  lines: string[];
  xiaoXiang: string[];
  yong: YongText | null;
  tuan: string;
  daXiang: string;
}

export interface Trigram {
  name: string;
  nature: string;
  element: string;
  /** 先天数, 1–8. */
  xian: number;
  /** Three bits, bottom first. */
  bits: string;
}

export const TRIGRAMS: readonly Trigram[] = [
  { name: '乾', nature: '天', element: '金', xian: 1, bits: '111' },
  { name: '兑', nature: '泽', element: '金', xian: 2, bits: '110' },
  { name: '离', nature: '火', element: '火', xian: 3, bits: '101' },
  { name: '震', nature: '雷', element: '木', xian: 4, bits: '100' },
  { name: '巽', nature: '风', element: '木', xian: 5, bits: '011' },
  { name: '坎', nature: '水', element: '水', xian: 6, bits: '010' },
  { name: '艮', nature: '山', element: '土', xian: 7, bits: '001' },
  { name: '坤', nature: '地', element: '土', xian: 8, bits: '000' },
];

const PURE_NAME: Record<string, string> = {
  乾: '乾为天',
  兑: '兑为泽',
  离: '离为火',
  震: '震为雷',
  巽: '巽为风',
  坎: '坎为水',
  艮: '艮为山',
  坤: '坤为地',
};

export const HEXAGRAMS: readonly HexagramText[] = raw.hexagrams;

const byBits = new Map(HEXAGRAMS.map((hex) => [hex.bits, hex]));

export function trigramByName(name: string): Trigram {
  const found = TRIGRAMS.find((trigram) => trigram.name === name);
  if (!found) throw new Error(`未知的经卦：${name}`);
  return found;
}

export function trigramByXian(xian: number): Trigram {
  const found = TRIGRAMS.find((trigram) => trigram.xian === xian);
  if (!found) throw new Error(`先天数超出 1–8：${xian}`);
  return found;
}

export function lookupHexagram(bits: string): HexagramText {
  const found = byBits.get(bits);
  if (!found) throw new Error(`没有与爻象 ${bits} 对应的卦`);
  return found;
}

export function pairedName(hex: HexagramText): string {
  if (hex.upper === hex.lower) return PURE_NAME[hex.upper] ?? hex.name;
  const upper = trigramByName(hex.upper);
  const lower = trigramByName(hex.lower);
  return `${upper.nature}${lower.nature}${hex.name}`;
}
