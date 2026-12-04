import type { Locale } from './locale.ts';

/**
 * Attested terms shared by the desk, the CLI, and the skills.
 * Scripture itself is never translated. English here is only a label.
 *
 * Sources named below:
 * - Legge: James Legge, trans., The Yî King, Sacred Books of the East, vol. 16
 *   (Oxford: Clarendon Press, 1882). Plate I and the text headings.
 *   The 1899 reprints carry this translation. Romanizations below are Plate I
 *   with spaces removed where the HTML transcription split a syllable.
 *   Several pairs (乾/谦, 履/离, 震/艮, 解/节) share a base spelling once
 *   diacritics are flattened; Hanyu Pinyin is the name the desk shows.
 * - Marshall: Steve Marshall, "Glossary of Chinese Yijing terms", Yijing Dao,
 *   https://www.biroco.com/yijing/glossary.htm
 * - 广韵 / 汉典 / 教育部: readings for 噬嗑, checked because kè (嗑瓜子) is the wrong one.
 * - Waite: Arthur Edward Waite, The Pictorial Key to the Tarot
 *   (London: William Rider & Son, 1910). Greater / Lesser Arcana, and "Reversed".
 * - zh Wikipedia 韦特塔罗牌, retrieved for the Chinese RWS names and the variants.
 */

export interface GlossTerm {
  id: string;
  zh: string;
  en: string;
  source: string;
}

export const TERMS = {
  hexagram: {
    id: 'hexagram',
    zh: '卦',
    en: 'hexagram',
    source: 'Legge, SBE 16, throughout: hexagram.',
  },
  line: {
    id: 'line',
    zh: '爻',
    en: 'line',
    source: 'Legge, SBE 16: line; the Yâo are the explanations of the separate lines.',
  },
  originalHexagram: {
    id: 'originalHexagram',
    zh: '本卦',
    en: 'original hexagram',
    source:
      'Marshall, s.v. biangua: the hexagram in which the lines change is the original hexagram.',
  },
  changedHexagram: {
    id: 'changedHexagram',
    zh: '之卦',
    en: 'changed hexagram',
    source:
      'Marshall, s.v. zhigua and biangua: changed hexagram; also “the going hexagram” / “gone-to hexagram”.',
  },
  movingLine: {
    id: 'movingLine',
    zh: '变爻',
    en: 'moving line',
    source:
      'Marshall, s.v. yaoshu: moving yin / moving yang. He also says changing line under biangua. The desk says moving line.',
  },
  figureStatement: {
    id: 'figureStatement',
    zh: '卦辞',
    en: 'explanation of the entire figure',
    source:
      'Legge, SBE 16, text headings: “Explanation of the entire figure by king Wăn.” He also calls this the Thwan. It is not the Ten Wings treatise.',
  },
  lineExplanation: {
    id: 'lineExplanation',
    zh: '爻辞',
    en: 'explanation of the separate lines',
    source: 'Legge, SBE 16, text headings: “Explanation of the separate lines by the duke of Kâu.”',
  },
  thwanTreatise: {
    id: 'thwanTreatise',
    zh: '彖',
    en: 'treatise on the Thwan',
    source:
      'Legge, SBE 16, Appendix I, the treatise on the Thwan. This is the Ten Wings commentary, not the 卦辞.',
  },
  greatSymbolism: {
    id: 'greatSymbolism',
    zh: '大象',
    en: 'Great Symbolism',
    source: 'Legge, SBE 16, Appendix II: the Great Symbolism.',
  },
  lineSymbolism: {
    id: 'lineSymbolism',
    zh: '小象',
    en: 'symbolism of the line',
    source:
      'Legge, SBE 16, Appendix II: the symbolism of the Yâo, the entries on the separate lines.',
  },
  useNine: {
    id: 'useNine',
    zh: '用九',
    en: 'the use of the number nine',
    source: 'Legge, SBE 16, on Qian: “the use of the number nine.”',
  },
  useSix: {
    id: 'useSix',
    zh: '用六',
    en: 'the use of the number six',
    source: 'Legge, SBE 16, on Kun: “the use of the number six.”',
  },
  oldYang: {
    id: 'oldYang',
    zh: '老阳',
    en: 'old yang',
    source:
      'Legge, SBE 16, Introduction: the great or old yang. Marshall, s.v. sixiang: old yang is line value 9.',
  },
  youngYang: {
    id: 'youngYang',
    zh: '少阳',
    en: 'young yang',
    source:
      'Legge, SBE 16, Introduction: the young yang. Marshall, s.v. sixiang: young yang is line value 7.',
  },
  youngYin: {
    id: 'youngYin',
    zh: '少阴',
    en: 'young yin',
    source:
      'Legge, SBE 16, Introduction: the young yin. Marshall, s.v. sixiang: young yin is line value 8.',
  },
  oldYin: {
    id: 'oldYin',
    zh: '老阴',
    en: 'old yin',
    source:
      'Legge, SBE 16, Introduction: the old yin. Marshall, s.v. sixiang: old yin is line value 6.',
  },
  threeCoins: {
    id: 'threeCoins',
    zh: '三钱法',
    en: 'three-coin method',
    source: 'Marshall, s.v. Wenwang ke and huozhulin fa: the three-coin method.',
  },
  plumBlossom: {
    id: 'plumBlossom',
    zh: '梅花易数',
    en: 'plum blossom numerology',
    source: 'Marshall, s.v. meihua: plum blossom, a numerological method.',
  },
  earlierHeaven: {
    id: 'earlierHeaven',
    zh: '先天',
    en: 'Earlier Heaven',
    source: 'Marshall, s.v. xiantian: Before Heaven, Earlier Heaven, or Preceding Heaven.',
  },
  upperTrigram: {
    id: 'upperTrigram',
    zh: '上卦',
    en: 'upper trigram',
    source: 'Legge, SBE 16: the upper trigram.',
  },
  lowerTrigram: {
    id: 'lowerTrigram',
    zh: '下卦',
    en: 'lower trigram',
    source: 'Legge, SBE 16: the lower trigram.',
  },
  trigram: {
    id: 'trigram',
    zh: '经卦',
    en: 'trigram',
    source:
      'Legge, SBE 16: trigram. 经卦 is left in Chinese beside that word; no separate English was coined.',
  },
  formTrigram: {
    id: 'formTrigram',
    zh: '体',
    en: 'form trigram',
    source: 'Marshall, s.v. tigua: form trigram, the meihua trigram without the moving line.',
  },
  functionTrigram: {
    id: 'functionTrigram',
    zh: '用',
    en: 'function trigram',
    source:
      'Marshall, s.v. yonggua: function trigram, the meihua trigram that holds the moving line.',
  },
  zhenInner: {
    id: 'zhenInner',
    zh: '贞',
    en: 'zhen (inner trigram)',
    source:
      'Zhu Xi, 易学启蒙·考变占, as already used here: 内卦为贞. The structural word is left as zhen. It is not Legge’s or Wilhelm’s “perseverance”.',
  },
  huiOuter: {
    id: 'huiOuter',
    zh: '悔',
    en: 'hui (outer trigram)',
    source:
      'Zhu Xi, 易学启蒙·考变占: 外卦为悔. The structural word is left as hui. It is not the line-text word “regret”.',
  },
  moving: {
    id: 'moving',
    zh: '动',
    en: 'moving',
    source: 'Marshall, s.v. yaoshu: moving, as against static.',
  },
  static: {
    id: 'static',
    zh: '静',
    en: 'static',
    source: 'Marshall, s.v. yaoshu: static yang / static yin.',
  },
  fivePhases: {
    id: 'fivePhases',
    zh: '五行',
    en: 'Five Phases',
    source: 'Marshall, s.v. wuxing: Five Phases. He gives 土 as soil, not earth.',
  },
  firstTen: {
    id: 'firstTen',
    zh: '前十卦',
    en: 'the first ten',
    source:
      'Zhang Erqi, 蒿庵闲话, the line-position summary of Zhu Xi’s chart already used in this engine. “The first ten” names that group.',
  },
  latterTen: {
    id: 'latterTen',
    zh: '后十卦',
    en: 'the latter ten',
    source:
      'The same Zhang Erqi summary. “The latter ten” names the group whose first line does not move.',
  },
  zhouyi: {
    id: 'zhouyi',
    zh: '周易',
    en: 'Zhouyi',
    source:
      'This project’s English name. Yijing and the Book of Changes are other names in Legge and Marshall; the desk says Zhouyi.',
  },
  tarot: {
    id: 'tarot',
    zh: '塔罗',
    en: 'Tarot',
    source: 'The established English name of the deck.',
  },
  upright: {
    id: 'upright',
    zh: '正位',
    en: 'upright',
    source:
      'The established pair with Waite’s “Reversed” (The Pictorial Key, 1910, the reversed paragraphs).',
  },
  reversed: {
    id: 'reversed',
    zh: '逆位',
    en: 'reversed',
    source: 'Waite, The Pictorial Key to the Tarot (1910), the paragraphs he marks Reversed.',
  },
  greaterArcana: {
    id: 'greaterArcana',
    zh: '大阿卡纳',
    en: 'Major Arcana',
    source:
      'Waite, 1910, says Greater Arcana. Major Arcana is the common display form of that term. The record names both.',
  },
  lesserArcana: {
    id: 'lesserArcana',
    zh: '小阿卡纳',
    en: 'Minor Arcana',
    source:
      'Waite, 1910, says Lesser Arcana. Minor Arcana is the common display form. The record names both.',
  },
  singleSpread: {
    id: 'singleSpread',
    zh: '单张',
    en: 'Single',
    source: 'Established English for a one-card draw.',
  },
  threeSpread: {
    id: 'threeSpread',
    zh: '三张',
    en: 'Three-card',
    source: 'Established English for a three-card spread.',
  },
  past: {
    id: 'past',
    zh: '过去',
    en: 'Past',
    source: 'Established three-card position: Past / Present / Future.',
  },
  present: {
    id: 'present',
    zh: '现在',
    en: 'Present',
    source: 'Established three-card position: Past / Present / Future.',
  },
  future: {
    id: 'future',
    zh: '未来',
    en: 'Future',
    source: 'Established three-card position: Past / Present / Future.',
  },
  situation: {
    id: 'situation',
    zh: '现状',
    en: 'Situation',
    source: 'Established three-card position: Situation / Advice / Outcome.',
  },
  advice: {
    id: 'advice',
    zh: '建议',
    en: 'Advice',
    source: 'Established three-card position: Situation / Advice / Outcome.',
  },
  outcome: {
    id: 'outcome',
    zh: '结果',
    en: 'Outcome',
    source:
      'Established three-card position: Situation / Advice / Outcome. The desk section that means the cast result is the separate chrome word Result.',
  },
} as const satisfies Record<string, GlossTerm>;

export type TermId = keyof typeof TERMS;

export function term(id: TermId, locale: Locale): string {
  const entry = TERMS[id];
  return locale === 'en' ? entry.en : entry.zh;
}

/** Legge’s line labels. The Chinese name stays in the heading so it can be matched to the text. */
export const LINE_NAMES = [
  { zh: '初九', en: 'first (lowest) line, undivided' },
  { zh: '九二', en: 'second line, undivided' },
  { zh: '九三', en: 'third line, undivided' },
  { zh: '九四', en: 'fourth line, undivided' },
  { zh: '九五', en: 'fifth line, undivided' },
  { zh: '上九', en: 'topmost line, undivided' },
  { zh: '初六', en: 'first (lowest) line, divided' },
  { zh: '六二', en: 'second line, divided' },
  { zh: '六三', en: 'third line, divided' },
  { zh: '六四', en: 'fourth line, divided' },
  { zh: '六五', en: 'fifth line, divided' },
  { zh: '上六', en: 'topmost line, divided' },
] as const;

export const LINE_PLACES = [
  { zh: '初爻', en: 'first line' },
  { zh: '二爻', en: 'second line' },
  { zh: '三爻', en: 'third line' },
  { zh: '四爻', en: 'fourth line' },
  { zh: '五爻', en: 'fifth line' },
  { zh: '上爻', en: 'topmost line' },
] as const;

const LINE_NAME_EN = new Map<string, string>(LINE_NAMES.map((item) => [item.zh, item.en]));
const LINE_PLACE_EN = new Map<string, string>(LINE_PLACES.map((item) => [item.zh, item.en]));

export function lineNameEn(zh: string): string | undefined {
  return LINE_NAME_EN.get(zh);
}

export function linePlaceEn(zh: string): string | undefined {
  return LINE_PLACE_EN.get(zh);
}

export const VALUE_EN: Record<string, string> = {
  老阴: TERMS.oldYin.en,
  少阳: TERMS.youngYang.en,
  少阴: TERMS.youngYin.en,
  老阳: TERMS.oldYang.en,
};

/**
 * Hanyu Pinyin for the King Wen names.
 * Tricky readings, each checked, not taken from a general machine transliteration:
 * - 屯 zhūn, 否 pǐ, 观 guān, 贲 bì, 遁 dùn, 解 xiè, 巽 xùn, 艮 gèn, 兑 duì, 夬 guài, 姤 gòu:
 *   the Yijing reading, confirmed by Legge’s Plate I syllable (Kun / Phî / Kwân / Pî / Thun /
 *   Kieh / Sun / Kăn / Tui / Kwâi / Kâu) and by the ordinary dictionary split from the other
 *   reading of the same character (tún, fǒu, guàn, bēn, jiě, gěn).
 * - 噬嗑 Shì Hé, not kè. 《广韵》入声盍韵胡腊切: 「嗑：噬嗑卦名」. 汉典 records shì hé.
 *   教育部《国语一字多音审订表》reserves hé for 噬嗑 and kè for 嗑瓜子.
 *   Legge’s Plate I prints “shih ho”.
 * - 畜 in 小畜 / 大畜 is xù (the verbal reading; Legge Khû), not chù.
 *   《普通话异读词审音表》(1985): 畜 xù for the verbal sense.
 */
export const HEXAGRAM_READINGS = [
  { name: '乾', pinyin: 'Qián', legge: 'Khien' },
  { name: '坤', pinyin: 'Kūn', legge: 'Khwăn' },
  { name: '屯', pinyin: 'Zhūn', legge: 'Kun' },
  { name: '蒙', pinyin: 'Méng', legge: 'Măng' },
  { name: '需', pinyin: 'Xū', legge: 'Hsü' },
  { name: '讼', pinyin: 'Sòng', legge: 'Sung' },
  { name: '师', pinyin: 'Shī', legge: 'Sze' },
  { name: '比', pinyin: 'Bǐ', legge: 'Pî' },
  { name: '小畜', pinyin: 'Xiǎo Xù', legge: 'Hsiâo Khû' },
  { name: '履', pinyin: 'Lǚ', legge: 'Lî' },
  { name: '泰', pinyin: 'Tài', legge: 'Thâi' },
  { name: '否', pinyin: 'Pǐ', legge: 'Phî' },
  { name: '同人', pinyin: 'Tóng Rén', legge: 'Thung Zăn' },
  { name: '大有', pinyin: 'Dà Yǒu', legge: 'Tâ Yû' },
  { name: '谦', pinyin: 'Qiān', legge: 'Khien' },
  { name: '豫', pinyin: 'Yù', legge: 'Yü' },
  { name: '随', pinyin: 'Suí', legge: 'Sui' },
  { name: '蛊', pinyin: 'Gǔ', legge: 'Kû' },
  { name: '临', pinyin: 'Lín', legge: 'Lin' },
  { name: '观', pinyin: 'Guān', legge: 'Kwân' },
  { name: '噬嗑', pinyin: 'Shì Hé', legge: 'Shih Ho' },
  { name: '贲', pinyin: 'Bì', legge: 'Pî' },
  { name: '剥', pinyin: 'Bō', legge: 'Po' },
  { name: '复', pinyin: 'Fù', legge: 'Fû' },
  { name: '无妄', pinyin: 'Wú Wàng', legge: 'Wû Wang' },
  { name: '大畜', pinyin: 'Dà Xù', legge: 'Tâ Khû' },
  { name: '颐', pinyin: 'Yí', legge: 'Î' },
  { name: '大过', pinyin: 'Dà Guò', legge: 'Tâ Kwo' },
  { name: '坎', pinyin: 'Kǎn', legge: 'Khan' },
  { name: '离', pinyin: 'Lí', legge: 'Lî' },
  { name: '咸', pinyin: 'Xián', legge: 'Hsien' },
  { name: '恒', pinyin: 'Héng', legge: 'Hăng' },
  { name: '遁', pinyin: 'Dùn', legge: 'Thun' },
  { name: '大壮', pinyin: 'Dà Zhuàng', legge: 'Tâ Kwang' },
  { name: '晋', pinyin: 'Jìn', legge: 'Zin' },
  { name: '明夷', pinyin: 'Míng Yí', legge: 'Ming Î' },
  { name: '家人', pinyin: 'Jiā Rén', legge: 'Kia Zăn' },
  { name: '睽', pinyin: 'Kuí', legge: 'Khwei' },
  { name: '蹇', pinyin: 'Jiǎn', legge: 'Kien' },
  { name: '解', pinyin: 'Xiè', legge: 'Kieh' },
  { name: '损', pinyin: 'Sǔn', legge: 'Sun' },
  { name: '益', pinyin: 'Yì', legge: 'Yî' },
  { name: '夬', pinyin: 'Guài', legge: 'Kwâi' },
  { name: '姤', pinyin: 'Gòu', legge: 'Kâu' },
  { name: '萃', pinyin: 'Cuì', legge: 'Zhui' },
  { name: '升', pinyin: 'Shēng', legge: 'Shăng' },
  { name: '困', pinyin: 'Kùn', legge: 'Khwăn' },
  { name: '井', pinyin: 'Jǐng', legge: 'Zing' },
  { name: '革', pinyin: 'Gé', legge: 'Ko' },
  { name: '鼎', pinyin: 'Dǐng', legge: 'Ting' },
  { name: '震', pinyin: 'Zhèn', legge: 'Kăn' },
  { name: '艮', pinyin: 'Gèn', legge: 'Kăn' },
  { name: '渐', pinyin: 'Jiàn', legge: 'Kien' },
  { name: '归妹', pinyin: 'Guī Mèi', legge: 'Kwei Mei' },
  { name: '丰', pinyin: 'Fēng', legge: 'Făng' },
  { name: '旅', pinyin: 'Lǚ', legge: 'Lü' },
  { name: '巽', pinyin: 'Xùn', legge: 'Sun' },
  { name: '兑', pinyin: 'Duì', legge: 'Tui' },
  { name: '涣', pinyin: 'Huàn', legge: 'Hwân' },
  { name: '节', pinyin: 'Jié', legge: 'Kieh' },
  { name: '中孚', pinyin: 'Zhōng Fú', legge: 'Kung Fû' },
  { name: '小过', pinyin: 'Xiǎo Guò', legge: 'Hsiâo Kwo' },
  { name: '既济', pinyin: 'Jì Jì', legge: 'Kî Zî' },
  { name: '未济', pinyin: 'Wèi Jì', legge: 'Wei Zî' },
] as const;

const HEXAGRAM_BY_NAME = new Map<string, (typeof HEXAGRAM_READINGS)[number]>(
  HEXAGRAM_READINGS.map((item) => [item.name, item]),
);

export function hexagramReading(name: string): (typeof HEXAGRAM_READINGS)[number] | undefined {
  return HEXAGRAM_BY_NAME.get(name);
}

export function hexagramPinyin(name: string): string {
  return HEXAGRAM_BY_NAME.get(name)?.pinyin ?? '';
}

/** Trigram image words follow Legge. Phase words follow Marshall’s Five Phases (土 = soil). */
export const TRIGRAM_READINGS = [
  { name: '乾', pinyin: 'Qián', imageZh: '天', imageEn: 'heaven', phaseZh: '金', phaseEn: 'metal' },
  { name: '兑', pinyin: 'Duì', imageZh: '泽', imageEn: 'marsh', phaseZh: '金', phaseEn: 'metal' },
  { name: '离', pinyin: 'Lí', imageZh: '火', imageEn: 'fire', phaseZh: '火', phaseEn: 'fire' },
  { name: '震', pinyin: 'Zhèn', imageZh: '雷', imageEn: 'thunder', phaseZh: '木', phaseEn: 'wood' },
  { name: '巽', pinyin: 'Xùn', imageZh: '风', imageEn: 'wind', phaseZh: '木', phaseEn: 'wood' },
  { name: '坎', pinyin: 'Kǎn', imageZh: '水', imageEn: 'water', phaseZh: '水', phaseEn: 'water' },
  { name: '艮', pinyin: 'Gèn', imageZh: '山', imageEn: 'mountain', phaseZh: '土', phaseEn: 'soil' },
  { name: '坤', pinyin: 'Kūn', imageZh: '地', imageEn: 'earth', phaseZh: '土', phaseEn: 'soil' },
] as const;

const TRIGRAM_BY_NAME = new Map<string, (typeof TRIGRAM_READINGS)[number]>(
  TRIGRAM_READINGS.map((item) => [item.name, item]),
);

export function trigramReading(name: string): (typeof TRIGRAM_READINGS)[number] | undefined {
  return TRIGRAM_BY_NAME.get(name);
}

export function citeHeadingEn(heading: string): string {
  if (heading === '本卦卦辞') return `${TERMS.originalHexagram.en}, ${TERMS.figureStatement.en}`;
  if (heading === '之卦卦辞') return `${TERMS.changedHexagram.en}, ${TERMS.figureStatement.en}`;
  if (heading === '用九') return TERMS.useNine.en;
  if (heading === '用六') return TERMS.useSix.en;
  if (heading === '本卦彖') return `${TERMS.originalHexagram.en}, ${TERMS.thwanTreatise.en}`;
  if (heading === '之卦彖') return `${TERMS.changedHexagram.en}, ${TERMS.thwanTreatise.en}`;
  if (heading === '本卦大象') return `${TERMS.originalHexagram.en}, ${TERMS.greatSymbolism.en}`;
  if (heading === '之卦大象') return `${TERMS.changedHexagram.en}, ${TERMS.greatSymbolism.en}`;
  if (heading === '用九象') return `symbolism for ${TERMS.useNine.en}`;
  if (heading === '用六象') return `symbolism for ${TERMS.useSix.en}`;
  const small = heading.startsWith('小象 · ') ? heading.slice('小象 · '.length) : null;
  if (small) return `${TERMS.lineSymbolism.en} · ${citeHeadingEn(small)}`;
  for (const place of ['本卦', '之卦'] as const) {
    if (!heading.startsWith(place)) continue;
    const line = heading.slice(place.length);
    const lineEn = lineNameEn(line);
    if (!lineEn) break;
    const which = place === '本卦' ? TERMS.originalHexagram.en : TERMS.changedHexagram.en;
    return `${which} · ${line} · ${lineEn}`;
  }
  return heading;
}

/**
 * Chinese RWS names kept on the cards.
 * Majors and the four suits follow the names on zh Wikipedia「韦特塔罗牌」
 * except the documented variants below, which are established and already on the cards.
 * Court ranks 侍从 / 骑士 / 王后 / 国王 and 王牌 are the established set;
 * that Wikipedia page says 首牌 where these cards say 王牌.
 */
export const MAJOR_ZH = [
  '愚者',
  '魔术师',
  '女祭司',
  '女皇',
  '皇帝',
  '教皇',
  '恋人',
  '战车',
  '力量',
  '隐者',
  '命运之轮',
  '正义',
  '倒吊人',
  '死神',
  '节制',
  '恶魔',
  '高塔',
  '星星',
  '月亮',
  '太阳',
  '审判',
  '世界',
] as const;

export const SUIT_ZH = ['权杖', '圣杯', '宝剑', '星币'] as const;

export const RANK_ZH = [
  '王牌',
  '二',
  '三',
  '四',
  '五',
  '六',
  '七',
  '八',
  '九',
  '十',
  '侍从',
  '骑士',
  '王后',
  '国王',
] as const;

export const CARD_NAME_VARIANTS = [
  '女皇 / 皇后',
  '高塔 / 塔',
  '星星 / 星',
  '命运之轮',
  '王牌 / 首牌',
  '王后 / 皇后',
] as const;

export function minorNameZh(
  suit: (typeof SUIT_ZH)[number],
  rank: (typeof RANK_ZH)[number],
): string {
  return `${suit}${rank}`;
}
