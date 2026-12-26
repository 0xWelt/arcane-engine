import { productName } from '../../branding.ts';
import type { Locale } from '../../i18n/locale.ts';
import { CARDS, cardById } from './catalog.ts';
import { drawCards, type DrawRng, type DrawnCard } from './engine.ts';
import {
  presentTarot,
  type PlacedCard,
  type TarotCitation,
  type TarotDetail,
  type TarotSupport,
  type TarotView,
} from './present.ts';
import { resolveScheme, spreadById, type PositionSchemeId, type SpreadId } from './spreads.ts';

export type { PositionSchemeId, SpreadId, TarotDetail };

export interface TarotRecord {
  schemaVersion: 1;
  engine: string;
  locale: Locale;
  systemId: 'tarot';
  question: string;
  /** ISO-8601. */
  castAt: string;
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
  detail: TarotDetail;
}

export function recordFromView(
  view: TarotView,
  detail: TarotDetail,
  castAt: Date,
  locale: Locale = 'zh-Hans',
): TarotRecord {
  return {
    schemaVersion: 1,
    engine: productName(locale),
    locale,
    systemId: 'tarot',
    question: view.question,
    castAt: castAt.toISOString(),
    timeLabel: view.timeLabel,
    title: view.title,
    method: view.method,
    methodLabel: view.methodLabel,
    spread: view.spread,
    spreadLabel: view.spreadLabel,
    positions: view.positions,
    positionsLabel: view.positionsLabel,
    reversalsAllowed: view.reversalsAllowed,
    cards: view.cards,
    readingNote: view.readingNote,
    citations: view.citations,
    support: view.support,
    source: view.source,
    caveat: view.caveat,
    plainText: view.plainText,
    detail,
  };
}

export interface TarotCastInput {
  question: string;
  spread?: SpreadId;
  positions?: PositionSchemeId;
  reversals?: boolean;
  /** Optional predetermined draw, in position order, for tests or replay. */
  drawn?: Array<{ cardId: string; upright: boolean }>;
  rng?: DrawRng;
  castAt?: Date;
  locale?: Locale;
}

export function castTarot(input: TarotCastInput): TarotRecord {
  const question = input.question.trim();
  if (!question) {
    throw new Error('需要问题（--question）');
  }
  const spreadId: SpreadId = input.spread ?? 'three';
  const spread = spreadById(spreadId);
  const scheme = resolveScheme(spreadId, input.positions);
  const reversals = input.reversals ?? true;
  const drawn = input.drawn
    ? fromPreset(input.drawn, spread.count)
    : drawCards(spread.count, reversals, input.rng);
  if (drawn.length !== scheme.positions.length) {
    throw new Error(`牌阵 ${spread.label} 需要 ${scheme.positions.length} 张牌。`);
  }
  const ids = drawn.map((item) => item.card.id);
  if (new Set(ids).size !== ids.length) {
    throw new Error('同一阵里每张牌只出现一次。');
  }
  const detail: TarotDetail = {
    version: 1,
    spread: spreadId,
    positions: scheme.id,
    reversalsAllowed: reversals,
    cards: drawn.map((item, index) => ({
      cardId: item.card.id,
      upright: reversals ? item.upright : true,
      positionId: scheme.positions[index].id,
    })),
  };
  const castAt = input.castAt ?? new Date();
  const locale = input.locale ?? 'zh-Hans';
  const view = presentTarot({ question, castAt, detail, locale });
  return recordFromView(view, detail, castAt, locale);
}

function fromPreset(
  drawn: Array<{ cardId: string; upright: boolean }>,
  count: number,
): DrawnCard[] {
  if (drawn.length !== count) {
    throw new Error(`预置抽牌需要 ${count} 张，收到 ${drawn.length}`);
  }
  const ids = new Set<string>();
  return drawn.map((item) => {
    if (ids.has(item.cardId)) throw new Error('同一阵里每张牌只出现一次。');
    ids.add(item.cardId);
    const card = cardById(item.cardId);
    if (!CARDS.some((entry) => entry.id === card.id)) {
      throw new Error(`未知的塔罗牌：${item.cardId}`);
    }
    return { card, upright: item.upright };
  });
}

/** Fields the visual shell stores. Question, time, and plain text come from this cast. */
export function draftFieldsFromRecord(record: TarotRecord) {
  return {
    locale: record.locale,
    systemId: record.systemId,
    question: record.question,
    castAt: record.castAt,
    title: record.title,
    methodLabel: record.methodLabel,
    timeLabel: record.timeLabel,
    plainText: record.plainText,
    detail: record.detail,
  };
}
