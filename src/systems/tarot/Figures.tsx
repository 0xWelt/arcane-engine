import type { TarotCard } from "./catalog.ts";
import { orientationOf } from "./present.ts";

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
  const caption = `${positionLabel ? `${positionLabel} · ` : ""}${card.nameZh}（${card.nameEn}，${orientationOf(upright)}）`;
  return (
    <figure className={`tarot-card tarot-${suitClass}${upright ? "" : " is-reversed"}`}>
      <p className="tarot-card-kicker">
        {card.arcana === "major" ? `大阿卡纳 ${card.number}` : card.nameEn}
      </p>
      <div className="tarot-card-face">
        <h3>{card.nameZh}</h3>
        <p>{card.nameEn}</p>
      </div>
      <p className="tarot-orient">{orientationOf(upright)}</p>
      {positionLabel ? <figcaption className="tarot-pos">{positionLabel}</figcaption> : null}
      <span className="sr-only">{caption}</span>
    </figure>
  );
}
