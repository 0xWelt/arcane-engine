import { productName } from '../../branding.ts';
import { agentPrompt, caveatSentence } from '../../lib/agent-prompt.ts';
import { formatShanghai } from '../../lib/time.ts';
import { deskCopy } from '../../i18n/copy.ts';
import { term } from '../../i18n/glossary.ts';
import type { Locale } from '../../i18n/locale.ts';
import { SOURCE_CITATION, cardById, displayName, type TarotCard } from './catalog.ts';
import { resolveScheme, spreadById, type PositionSchemeId, type SpreadId } from './spreads.ts';

export const CAVEAT = caveatSentence('zh-Hans');

export const READING_NOTE = deskCopy('zh-Hans').readingNote;

export interface PlacedCard {
  positionId: string;
  positionLabel: string;
  cardId: string;
  nameZh: string;
  nameEn: string;
  waiteTitle: string;
  upright: boolean;
  orientation: '正位' | '逆位' | 'upright' | 'reversed';
}

export interface TarotCitation {
  role: 'primary';
  heading: string;
  /** principal = Part III main entry; additional = appendix, only when the principal reversed text is missing. */
  textKind: 'principal' | 'additional';
  text: string;
  gloss: string;
  note: string | null;
}

export interface TarotSupport {
  label: string;
  text: string;
}

export interface TarotDetail {
  version: 1;
  spread: SpreadId;
  positions: PositionSchemeId;
  reversalsAllowed: boolean;
  cards: Array<{ cardId: string; upright: boolean; positionId: string }>;
}

export interface TarotView {
  question: string;
  timeLabel: string;
  title: string;
  method: 'draw';
  methodLabel: string;
  spread: SpreadId;
  spreadLabel: string;
  positions: PositionSchemeId;
  positionsLabel: string;
  reversalsAllowed: boolean;
  cards: PlacedCard[];
  readingNote: string;
  citations: TarotCitation[];
  support: TarotSupport[];
  source: string;
  caveat: string;
  plainText: string;
}

export function orientationOf(
  upright: boolean,
  locale: Locale = 'zh-Hans',
): PlacedCard['orientation'] {
  if (locale === 'en') return upright ? 'upright' : 'reversed';
  return upright ? '正位' : '逆位';
}

export function selectWaiteText(
  card: TarotCard,
  upright: boolean,
): { textKind: 'principal' | 'additional'; text: string; note: string | null; gloss: string } {
  if (upright) {
    return {
      textKind: 'principal',
      text: card.waiteUpright,
      note: null,
      gloss: card.glossUpright,
    };
  }
  if (card.waiteReversed) {
    return {
      textKind: 'principal',
      text: card.waiteReversed,
      note: null,
      gloss: card.glossReversed,
    };
  }
  if (card.waiteAdditionalReversed) {
    return {
      textKind: 'additional',
      text: card.waiteAdditionalReversed,
      note: deskCopy('zh-Hans').additionalNote,
      gloss: card.glossReversed,
    };
  }
  throw new Error(`${displayName(card)} 没有可用的逆位原文，又未允许改写。`);
}

export function presentTarot(input: {
  question: string;
  castAt: Date;
  detail: TarotDetail;
  locale?: Locale;
}): TarotView {
  const locale = input.locale ?? 'zh-Hans';
  const spread = spreadById(input.detail.spread);
  const scheme = resolveScheme(input.detail.spread, input.detail.positions);
  if (input.detail.cards.length !== scheme.positions.length) {
    throw new Error(`牌阵 ${spread.label} 需要 ${scheme.positions.length} 张牌。`);
  }
  const cards: PlacedCard[] = input.detail.cards.map((item, index) => {
    const position = scheme.positions[index];
    if (item.positionId !== position.id) {
      throw new Error(`第 ${index + 1} 张牌的位置应为 ${position.id}，收到 ${item.positionId}`);
    }
    const card = cardById(item.cardId);
    return {
      positionId: position.id,
      positionLabel: position.label,
      cardId: card.id,
      nameZh: card.nameZh,
      nameEn: card.nameEn,
      waiteTitle: card.waiteTitle,
      upright: item.upright,
      orientation: orientationOf(item.upright),
    };
  });
  const citations: TarotCitation[] = [];
  const support: TarotSupport[] = [];
  for (const placed of cards) {
    const card = cardById(placed.cardId);
    const selected = selectWaiteText(card, placed.upright);
    citations.push({
      role: 'primary',
      heading: `${placed.positionLabel} · ${placed.nameZh}（${placed.orientation}）`,
      textKind: selected.textKind,
      text: selected.text,
      gloss: selected.gloss,
      note: selected.note,
    });
    const extraUpright = card.waiteAdditionalUpright;
    const extraReversed = card.waiteAdditionalReversed;
    if (placed.upright && extraUpright) {
      support.push({
        label: `${placed.positionLabel} · ${placed.nameZh}（附义，正位）`,
        text: extraUpright,
      });
    }
    if (!placed.upright && extraReversed && selected.textKind === 'principal') {
      support.push({
        label: `${placed.positionLabel} · ${placed.nameZh}（附义，逆位）`,
        text: extraReversed,
      });
    }
  }
  const cardTitle = cards.map((item) => `${item.nameZh}（${item.orientation}）`).join('，');
  const title = `${spread.label} · ${cardTitle}`;
  const view: TarotView = {
    question: input.question,
    timeLabel: formatShanghai(input.castAt, locale),
    title,
    method: 'draw',
    methodLabel: '抽牌',
    spread: spread.id,
    spreadLabel: spread.label,
    positions: scheme.id,
    positionsLabel: scheme.label,
    reversalsAllowed: input.detail.reversalsAllowed,
    cards,
    readingNote: READING_NOTE,
    citations,
    support,
    source: SOURCE_CITATION,
    caveat: CAVEAT,
    plainText: '',
  };
  view.plainText = renderPlainText(view);
  if (locale === 'en') return englishTarot(view);
  return view;
}

function renderPlainText(view: TarotView): string {
  const lines = view.cards.map(
    (card) => `${card.positionLabel}：${card.nameZh}（${card.nameEn}，${card.orientation}）`,
  );
  const selected = view.citations.flatMap((cite) => {
    const note = cite.note ? [cite.note] : [];
    const kind = cite.textKind === 'additional' ? '附义（韦特附录）' : '原文（Waite, 1910）';
    return [`${cite.heading}`, ...note, `${kind}：${cite.text}`, `简述：${cite.gloss}`];
  });
  const support =
    view.support.length > 0
      ? [
          '',
          '参照',
          '这些是韦特附录中的附义，可与上面的当读对照。',
          ...view.support.map((block) => `${block.label}：${block.text}`),
        ]
      : [];
  return [
    agentPrompt('zh-Hans', view.question),
    '',
    `${productName('zh-Hans')} · 塔罗`,
    '',
    ...(view.question.trim() ? [`问题：${view.question}`] : []),
    `时间：${view.timeLabel}`,
    `方法：${view.methodLabel}`,
    `牌阵：${view.spreadLabel}`,
    `立场：${view.positionsLabel}`,
    `逆位：${view.reversalsAllowed ? '允许（各张独立判定）' : '关闭（全部正位）'}`,
    '',
    ...lines,
    '',
    `名称：${view.title}`,
    '',
    view.readingNote,
    '当读',
    ...selected,
    ...support,
    '',
    '文本出处',
    view.source,
    '',
    view.caveat,
  ].join('\n');
}

function positionEn(id: string): string {
  if (id === 'card') return deskCopy('en').thisCard;
  if (id === 'past') return term('past', 'en');
  if (id === 'present') return term('present', 'en');
  if (id === 'future') return term('future', 'en');
  if (id === 'situation') return term('situation', 'en');
  if (id === 'advice') return term('advice', 'en');
  if (id === 'outcome') return term('outcome', 'en');
  return id;
}

export function tarotHeading(card: PlacedCard): string {
  return `${card.positionLabel} · ${card.nameEn} (${card.orientation})`;
}

export function tarotNote(locale: Locale): string {
  return locale === 'en'
    ? "Divinatory meanings from Part III of A. E. Waite's The Pictorial Key to the Tarot (1910), selected by card and orientation."
    : '中文简述由本项目据韦特《塔罗图解钥匙》第三部整理，仅述大意。';
}

export function tarotCopy(view: TarotView, locale: Locale): string {
  const readingNote = tarotNote(locale);
  if (locale !== 'en')
    return renderPlainText({ ...view, readingNote, source: deskCopy(locale).sourceCitation });
  const citations = view.citations.map((cite, i) => ({
    ...cite,
    heading: tarotHeading(view.cards[i]),
  }));
  return renderEnglishPlainText({ ...view, readingNote, citations }, false);
}

function englishTarot(view: TarotView): TarotView {
  const copy = deskCopy('en');
  const cards = view.cards.map((card) => ({
    ...card,
    positionLabel: positionEn(card.positionId),
    orientation: orientationOf(card.upright, 'en'),
  }));
  const citations = view.citations.map((cite, index) => {
    const card = cards[index];
    return {
      ...cite,
      heading: card
        ? `${card.positionLabel} · ${card.nameEn} (${card.nameZh}, ${card.orientation})`
        : cite.heading,
      gloss: '',
      note: cite.note ? copy.additionalNote : null,
    };
  });
  const support = view.support.map((block) => {
    const card = cards.find((item) => block.label.includes(item.nameZh));
    const orientation = block.label.includes('正位')
      ? copy.orientationUpright
      : copy.orientationReversed;
    return {
      ...block,
      label: card
        ? `${card.positionLabel} · ${card.nameEn} (${copy.additional}, ${orientation})`
        : block.label,
    };
  });
  const cardTitle = cards.map((item) => `${item.nameEn} (${item.orientation})`).join(', ');
  const spreadLabel = view.spread === 'single' ? copy.spreadSingle : copy.spreadThree;
  const positionsLabel =
    view.positions === 'past-present-future'
      ? copy.schemePast
      : view.positions === 'situation-advice-outcome'
        ? copy.schemeSituation
        : copy.spreadSingle;
  const next: TarotView = {
    ...view,
    title: `${spreadLabel} · ${cardTitle}`,
    methodLabel: copy.methodDraw,
    spreadLabel,
    positionsLabel,
    cards,
    readingNote: copy.readingNote,
    citations,
    support,
    source: copy.sourceCitation,
    caveat: caveatSentence('en'),
    plainText: '',
  };
  next.plainText = renderEnglishPlainText(next);
  return next;
}

function renderEnglishPlainText(view: TarotView, includeChineseNames = true): string {
  const copy = deskCopy('en');
  const lines = view.cards.map(
    (card) =>
      `${card.positionLabel}: ${card.nameEn} (${includeChineseNames ? card.nameZh + ', ' : ''}${card.orientation})`,
  );
  const selected = view.citations.flatMap((cite) => {
    const note = cite.note ? [cite.note] : [];
    const kind = cite.textKind === 'additional' ? copy.waiteAdditional : copy.waitePrincipal;
    return [`${cite.heading}`, ...note, `${kind}: ${cite.text}`];
  });
  const support =
    view.support.length > 0
      ? [
          '',
          'For comparison',
          copy.supportIntro,
          ...view.support.map((block) => `${block.label}: ${block.text}`),
        ]
      : [];
  return [
    agentPrompt('en', view.question),
    '',
    `${productName('en')} · Tarot`,
    '',
    ...(view.question.trim() ? [`Question: ${view.question}`] : []),
    `Time: ${view.timeLabel}`,
    `Method: ${view.methodLabel}`,
    `Spread: ${view.spreadLabel}`,
    `Positions: ${view.positionsLabel}`,
    `Reversed cards: ${view.reversalsAllowed ? copy.reversalsRecordOn : copy.reversalsRecordOff}`,
    '',
    ...lines,
    '',
    `Name: ${view.title}`,
    '',
    view.readingNote,
    'Texts to read',
    ...selected,
    ...support,
    '',
    'Source',
    view.source,
    '',
    view.caveat,
  ].join('\n');
}
