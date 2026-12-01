import type { Rank, Suit, TarotCard } from "./catalog.ts";
import { orientationOf } from "./present.ts";

const SUIT_PIP: Record<Suit, string> = {
  wands: "杖",
  cups: "杯",
  swords: "剑",
  pentacles: "币",
};

const SUIT_LABEL: Record<Suit, string> = {
  wands: "权杖",
  cups: "圣杯",
  swords: "宝剑",
  pentacles: "星币",
};

const RANK_INDEX: Record<Rank, string> = {
  ace: "A",
  "2": "2",
  "3": "3",
  "4": "4",
  "5": "5",
  "6": "6",
  "7": "7",
  "8": "8",
  "9": "9",
  "10": "10",
  page: "P",
  knight: "N",
  queen: "Q",
  king: "K",
};

function cardIndex(card: TarotCard): string {
  if (card.arcana === "major") return String(card.number ?? "");
  if (card.rank) return RANK_INDEX[card.rank];
  return "";
}

export function TarotCardFace({
  card,
  upright,
  positionLabel,
}: {
  card: TarotCard;
  upright: boolean;
  positionLabel?: string;
}) {
  const suitClass = card.suit ?? "major";
  const pip = card.suit ? SUIT_PIP[card.suit] : "★";
  const index = cardIndex(card);
  const kicker = card.arcana === "major" ? "大阿卡纳" : card.suit ? SUIT_LABEL[card.suit] : "";
  const caption = `${positionLabel ? `${positionLabel} · ` : ""}${card.nameZh}（${card.nameEn}，${orientationOf(upright)}）`;
  return (
    <figure className={`tarot-card tarot-${suitClass}${upright ? "" : " is-reversed"}`}>
      <div className="tarot-card-face">
        <span className="tarot-index" aria-hidden="true">
          <span>{index}</span>
          <span>{pip}</span>
        </span>
        <div className="tarot-card-center">
          <p className="tarot-card-kicker">{kicker}</p>
          <h3>{card.nameZh}</h3>
          <p className="tarot-en">{card.nameEn}</p>
        </div>
        <span className="tarot-index tarot-index-foot" aria-hidden="true">
          <span>{index}</span>
          <span>{pip}</span>
        </span>
      </div>
      <p className="tarot-orient">{orientationOf(upright)}</p>
      {positionLabel ? <figcaption className="tarot-pos">{positionLabel}</figcaption> : null}
      <span className="sr-only">{caption}</span>
    </figure>
  );
}
