import raw from "./data/cards.json" with { type: "json" };

export type Arcana = "major" | "minor";

export type Suit = "wands" | "cups" | "swords" | "pentacles";

export type Rank =
  | "ace"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "10"
  | "page"
  | "knight"
  | "queen"
  | "king";

export interface TarotCard {
  id: string;
  arcana: Arcana;
  number: number | null;
  suit: Suit | null;
  rank: Rank | null;
  nameZh: string;
  nameEn: string;
  waiteTitle: string;
  waiteUpright: string;
  waiteReversed: string | null;
  waiteAdditionalUpright: string | null;
  waiteAdditionalReversed: string | null;
  glossUpright: string;
  glossReversed: string;
}

export interface TextSource {
  author: string;
  title: string;
  year: number;
  publisher: string;
  retrieved: string;
  note: string;
}

export const TEXT_SOURCE: TextSource = raw.source as TextSource;

export const CARDS: readonly TarotCard[] = raw.cards as TarotCard[];

export const SOURCE_CITATION =
  "Arthur Edward Waite, The Pictorial Key to the Tarot（London: William Rider & Son, 1910）。所收英文为该书第三部 The Outer Method of the Oracles 的占卜义（大、小阿卡纳正条，以及小阿卡纳附录 Some Additional Meanings of the Lesser Arcana）。公有领域。转写依据英文维基文库文本，取用日期 2026-12-01。中文牌名与「简述」为本仓库自撰，不是韦特原文，不得称为原文。";

const byId = new Map(CARDS.map((card) => [card.id, card]));

export function cardById(id: string): TarotCard {
  const found = byId.get(id);
  if (!found) throw new Error(`未知的塔罗牌：${id}`);
  return found;
}

export function displayName(card: TarotCard): string {
  return `${card.nameZh}（${card.nameEn}）`;
}
