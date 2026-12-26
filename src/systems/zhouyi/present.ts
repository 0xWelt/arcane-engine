import { productName } from '../../branding.ts';
import { agentPrompt, caveatSentence } from '../../lib/agent-prompt.ts';
import { formatShanghai } from '../../lib/time.ts';
import { deskCopy } from '../../i18n/copy.ts';
import {
  citeHeadingEn,
  hexagramPinyin,
  lineNameEn,
  linePlaceEn,
  trigramReading,
  VALUE_EN,
} from '../../i18n/glossary.ts';
import type { Locale } from '../../i18n/locale.ts';
import { lookupHexagram, pairedName, type HexagramText } from './catalog.ts';
import {
  changedBits,
  LINE_POSITIONS,
  lineHeading,
  originalBits,
  VALUE_NAME,
  isMoving,
  isYang,
  type CoinFace,
  type LineValue,
} from './engine.ts';
import {
  readByZhuXi,
  supportTexts,
  tiYong,
  type CitedText,
  type SupportText,
  type TiYong,
} from './reading.ts';

export const CAVEAT = caveatSentence('zh-Hans');

/** 贾公彦疏、项安世所记：背为少，计 3；字为多，计 2。 */
export const COIN_FACE_RULE = '字面计 2，光背计 3。';

export type ConventionId = 'back-three' | 'emblem-back' | 'character-back';

export interface Convention {
  id: ConventionId;
  detail: string;
}

const KNOWN_CONVENTIONS = new Set<ConventionId>(['back-three', 'emblem-back', 'character-back']);

export function conventionById(id: string): Convention {
  const known = KNOWN_CONVENTIONS.has(id as ConventionId) ? (id as ConventionId) : 'back-three';
  // Legacy records can use the opposite physical face for the side scored three.
  return {
    id: known,
    detail:
      known === 'character-back' ? '有字一面为背（3），国徽或光背为字（2）。' : COIN_FACE_RULE,
  };
}

export type ZhouyiMethod = 'coins' | 'numbers' | 'manual';

export function methodLabelOf(method: ZhouyiMethod, locale: Locale = 'zh-Hans'): string {
  const copy = deskCopy(locale);
  if (method === 'numbers') return copy.methodNumbers;
  if (method === 'manual') return copy.methodManual;
  return copy.methodCoins;
}

export function moneyFaceNote(
  method: ZhouyiMethod,
  convention: Convention,
  locale: Locale = 'zh-Hans',
): string {
  const copy = deskCopy(locale);
  if (method === 'coins') {
    if (locale !== 'en') return convention.detail;
    return convention.id === 'character-back'
      ? 'The character side counts as the back (3), the emblem or plain side as 2.'
      : copy.coinRule;
  }
  if (method === 'numbers') return copy.numbersFace;
  return copy.manualFace;
}

export interface ZhouyiDetail {
  version: 1;
  method: ZhouyiMethod;
  conventionId: ConventionId;
  values: LineValue[];
  coinFaces: CoinFace[][] | null;
  numbers: { a: number; b: number } | null;
}

export interface LineRow {
  position: string;
  heading: string;
  value: LineValue;
  valueName: string;
  moving: boolean;
  faces: CoinFace[] | null;
}

export interface ZhouyiView {
  question: string;
  timeLabel: string;
  method: ZhouyiMethod;
  methodLabel: string;
  convention: Convention;
  values: LineValue[];
  rows: LineRow[];
  original: HexagramText;
  changed: HexagramText;
  changedDiffers: boolean;
  title: string;
  originalAlias: string;
  changedAlias: string;
  readingNote: string;
  citations: CitedText[];
  support: SupportText[];
  body: TiYong | null;
  numbers: { a: number; b: number } | null;
  caveat: string;
  plainText: string;
}

function faceWord(face: CoinFace): string {
  return face === 'back' ? '背' : '字';
}

/** The saved side names identify scores. On older coins the inscription can score three. */
export function physicalCoin(face: CoinFace, convention: ConventionId) {
  const three = face === 'back';
  const inscribed = convention === 'character-back' ? three : !three;
  return { inscribed, value: three ? 3 : 2 };
}

export function coinLabel(face: CoinFace, convention: ConventionId, locale: Locale) {
  const { inscribed, value } = physicalCoin(face, convention);
  if (locale === 'en') return `${inscribed ? 'Inscribed' : 'Plain'} (${value})`;
  return `${inscribed ? '字' : '光'}${value}`;
}

export function coinLegend(convention: ConventionId, locale: Locale) {
  if (convention === 'character-back')
    return locale === 'en' ? 'Inscribed = 3 · Plain = 2' : '有字计 3 · 光面计 2';
  return locale === 'en' ? 'Inscribed = 2 · Plain = 3' : '有字计 2 · 光面计 3';
}

export function zhouyiCopy(view: ZhouyiView, locale: Locale): string {
  return locale === 'en' ? renderEnglishPlainText(view, 'desk') : renderPlainText(view, 'desk');
}

function deskFaces(view: ZhouyiView, locale: Locale) {
  if (!view.rows.some((row) => row.faces)) return [];
  const prefix = locale === 'en' ? 'Coin faces: ' : '钱面：';
  return [prefix + coinLegend(view.convention.id, locale)];
}

export function presentZhouyi(input: {
  question: string;
  castAt: Date;
  detail: ZhouyiDetail;
  locale?: Locale;
}): ZhouyiView {
  const { detail } = input;
  const locale = input.locale ?? 'zh-Hans';
  const original = lookupHexagram(originalBits(detail.values));
  const changed = lookupHexagram(changedBits(detail.values));
  const reading = readByZhuXi(detail.values);
  const changedDiffers = original.bits !== changed.bits;
  const title = changedDiffers ? `${original.name}之${changed.name}` : original.name;
  const convention = conventionById(detail.conventionId);
  const methodLabel = methodLabelOf(detail.method);
  const readingNote =
    detail.method === 'numbers'
      ? '数字起卦读本卦这一爻的爻辞。体用标出卦与五行，供对照。'
      : `${reading.ruleSummary}取读依朱熹《易学启蒙·考变占》。`;
  const body =
    detail.method === 'numbers' && reading.movingIndexes.length === 1
      ? tiYong(reading.movingIndexes[0], original)
      : null;
  const rows: LineRow[] = detail.values.map((value, index) => ({
    position: LINE_POSITIONS[index],
    heading: lineHeading(index, isYang(value)),
    value,
    valueName: VALUE_NAME[value],
    moving: isMoving(value),
    faces: detail.coinFaces?.[index] ?? null,
  }));
  const timeLabel = formatShanghai(input.castAt, locale);
  const view: ZhouyiView = {
    question: input.question,
    timeLabel,
    method: detail.method,
    methodLabel,
    convention,
    values: detail.values,
    rows,
    original,
    changed,
    changedDiffers,
    title,
    originalAlias: pairedName(original),
    changedAlias: pairedName(changed),
    readingNote,
    citations: reading.citations,
    support: supportTexts(detail.values, reading),
    body,
    numbers: detail.numbers,
    caveat: CAVEAT,
    plainText: '',
  };
  view.plainText = renderPlainText(view);
  if (locale === 'en') return englishZhouyi(view);
  return view;
}

function renderPlainText(view: ZhouyiView, format: 'v1' | 'desk' = 'v1'): string {
  const face =
    format === 'v1' ? faceWord : (side: CoinFace) => coinLabel(side, view.convention.id, 'zh-Hans');
  const lines = view.rows.map((row) => {
    const faces = row.faces ? `${row.faces.map(face).join(' ')} · ` : '';
    const mark = row.moving ? '动' : '静';
    return `${row.position} ${row.heading} ${faces}${row.valueName} ${row.value} ${mark}`;
  });
  const moving =
    view.rows
      .filter((row) => row.moving)
      .map((row) => row.position)
      .join('、') || '无';
  const selected = view.citations.map((cite) => {
    const role = cite.role === 'primary' ? '主' : '辅';
    return `${role} · ${cite.heading}：${cite.text}`;
  });
  const support = view.support.map((block) => `${block.label}：${block.text}`);
  const numberLine = view.numbers
    ? [`两数：上卦取 ${view.numbers.a}，下卦取 ${view.numbers.b}`]
    : [];
  const bodyLine = view.body
    ? [
        `体：${view.body.tiPlace}${view.body.ti.name}（${view.body.ti.nature}·${view.body.ti.element}）`,
        `用：${view.body.yongPlace}${view.body.yong.name}（${view.body.yong.nature}·${view.body.yong.element}）`,
      ]
    : [];
  return [
    agentPrompt('zh-Hans', view.question),
    '',
    `${productName('zh-Hans')} · 周易`,
    '',
    ...(view.question.trim() ? [`问题：${view.question}`] : []),
    `时间：${view.timeLabel}`,
    `方法：${view.methodLabel}`,
    ...(format === 'v1'
      ? [`钱面：${moneyFaceNote(view.method, view.convention)}`]
      : deskFaces(view, 'zh-Hans')),
    ...numberLine,
    '',
    ...lines,
    '',
    `本卦：${view.original.number} ${view.original.name}（${view.originalAlias}，${view.original.lower}下${view.original.upper}上）`,
    `之卦：${view.changedDiffers ? `${view.changed.number} ${view.changed.name}（${view.changedAlias}，${view.changed.lower}下${view.changed.upper}上）` : '与本卦相同'}`,
    `名称：${view.title}`,
    `动爻：${moving}`,
    '',
    view.readingNote,
    '当读',
    ...selected,
    ...bodyLine,
    '',
    '参照',
    ...support,
    '',
    view.caveat,
  ].join('\n');
}

function englishRule(view: ZhouyiView): string {
  const copy = deskCopy('en');
  if (view.method === 'numbers') return copy.numbersReading;
  const reading = readByZhuXi(view.values);
  const rule =
    reading.changeCount === 0
      ? copy.rule0
      : reading.changeCount === 1
        ? copy.rule1
        : reading.changeCount === 2
          ? copy.rule2
          : reading.changeCount === 3
            ? reading.group === '前十卦'
              ? copy.rule3front
              : copy.rule3back
            : reading.changeCount === 4
              ? copy.rule4
              : reading.changeCount === 5
                ? copy.rule5
                : view.original.number === 1
                  ? copy.rule6qian
                  : view.original.number === 2
                    ? copy.rule6kun
                    : copy.rule6;
  return `${rule}${copy.zhuXiSuffix}`;
}

function named(name: string): string {
  const pinyin = hexagramPinyin(name);
  return pinyin ? `${name} ${pinyin}` : name;
}

function englishZhouyi(view: ZhouyiView): ZhouyiView {
  const rows = view.rows.map((row) => {
    const place = linePlaceEn(row.position) ?? row.position;
    const line = lineNameEn(row.heading);
    return {
      ...row,
      position: place,
      heading: line ? `${row.heading} · ${line}` : row.heading,
      valueName: VALUE_EN[row.valueName] ?? row.valueName,
    };
  });
  const title = view.changedDiffers
    ? `${named(view.original.name)} → ${named(view.changed.name)}`
    : named(view.original.name);
  const next: ZhouyiView = {
    ...view,
    methodLabel: methodLabelOf(view.method, 'en'),
    convention:
      view.method === 'coins'
        ? { ...view.convention, detail: moneyFaceNote(view.method, view.convention, 'en') }
        : view.convention,
    rows,
    title,
    readingNote: englishRule(view),
    citations: view.citations.map((cite) => ({ ...cite, heading: citeHeadingEn(cite.heading) })),
    support: view.support.map((block) => ({ ...block, label: citeHeadingEn(block.label) })),
    caveat: caveatSentence('en'),
    plainText: '',
  };
  next.plainText = renderEnglishPlainText(next);
  return next;
}

function trigramBits(name: string): string {
  const reading = trigramReading(name);
  return reading ? `${name} ${reading.pinyin}` : name;
}

function renderEnglishPlainText(view: ZhouyiView, format: 'v1' | 'desk' = 'v1'): string {
  const copy = deskCopy('en');
  const face = (side: CoinFace) =>
    format === 'desk'
      ? coinLabel(side, view.convention.id, 'en')
      : side === 'back'
        ? copy.back
        : copy.character;
  const lines = view.rows.map((row) => {
    const faces = row.faces ? `${row.faces.map(face).join(' ')} · ` : '';
    const state = row.moving ? 'moving' : 'static';
    return `${row.position} ${row.heading} ${faces}${row.valueName} ${row.value} ${state}`;
  });
  const moving =
    view.rows
      .filter((row) => row.moving)
      .map((row) => row.position)
      .join(', ') || copy.none;
  const selected = view.citations.map((cite) => {
    const role = cite.role === 'primary' ? copy.primaryMark : copy.secondaryMark;
    return `${role} · ${cite.heading}: ${cite.text}`;
  });
  const support = view.support.map((block) => `${block.label}: ${block.text}`);
  const numberLine = view.numbers ? [copy.twoNumbersPlain(view.numbers.a, view.numbers.b)] : [];
  const bodyLine = view.body
    ? [
        `Form trigram: ${view.body.tiPlace === '上卦' ? 'upper trigram' : 'lower trigram'} ${trigramBits(view.body.ti.name)} (${trigramReading(view.body.ti.name)?.imageEn ?? view.body.ti.nature} · ${trigramReading(view.body.ti.name)?.phaseEn ?? view.body.ti.element})`,
        `Function trigram: ${view.body.yongPlace === '上卦' ? 'upper trigram' : 'lower trigram'} ${trigramBits(view.body.yong.name)} (${trigramReading(view.body.yong.name)?.imageEn ?? view.body.yong.nature} · ${trigramReading(view.body.yong.name)?.phaseEn ?? view.body.yong.element})`,
      ]
    : [];
  const hexLine = (which: 'original' | 'changed') => {
    const hex = view[which];
    const alias = which === 'original' ? view.originalAlias : view.changedAlias;
    return `${hex.number} ${named(hex.name)} (${alias}; ${trigramBits(hex.lower)} lower, ${trigramBits(hex.upper)} upper)`;
  };
  return [
    agentPrompt('en', view.question),
    '',
    `${productName('en')} · Zhouyi`,
    '',
    ...(view.question.trim() ? [`Question: ${view.question}`] : []),
    `Time: ${view.timeLabel}`,
    `Method: ${view.methodLabel}`,
    ...(format === 'v1'
      ? [`Coin faces: ${moneyFaceNote(view.method, view.convention, 'en')}`]
      : deskFaces(view, 'en')),
    ...numberLine,
    '',
    ...lines,
    '',
    `Original hexagram: ${hexLine('original')}`,
    `Changed hexagram: ${view.changedDiffers ? hexLine('changed') : copy.sameHexagram}`,
    `Name: ${view.title}`,
    `Moving lines: ${moving}`,
    '',
    view.readingNote,
    'Texts to read',
    ...selected,
    ...bodyLine,
    '',
    'For comparison',
    ...support,
    '',
    view.caveat,
  ].join('\n');
}
