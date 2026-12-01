import { cardArtUrl } from "./art.ts";
import type { TarotCard } from "./catalog.ts";
import { orientationOf } from "./present.ts";

/** Original back. A geometric star on a dark field, not a published deck back. */
export function TarotCardBack() {
  return (
    <svg className="tarot-back" viewBox="0 0 200 340" aria-hidden="true">
      <rect width="200" height="340" rx="10" fill="#10241c" />
      <rect
        x="10"
        y="10"
        width="180"
        height="320"
        rx="6"
        fill="none"
        stroke="#d7b56a"
        strokeWidth="1.5"
      />
      <rect
        x="18"
        y="18"
        width="164"
        height="304"
        rx="4"
        fill="none"
        stroke="#8d6a32"
        strokeWidth="1"
      />
      <g transform="translate(100 170)" fill="none" stroke="#e4c98a" strokeWidth="1.4">
        <rect x="-28" y="-28" width="56" height="56" transform="rotate(45)" />
        <rect x="-18" y="-18" width="36" height="36" />
        <circle r="8" />
      </g>
      <g fill="#e4c98a">
        <circle cx="28" cy="36" r="2.2" />
        <circle cx="172" cy="36" r="2.2" />
        <circle cx="28" cy="304" r="2.2" />
        <circle cx="172" cy="304" r="2.2" />
      </g>
    </svg>
  );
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
  const orientation = orientationOf(upright);
  const alt = `${positionLabel ? `${positionLabel}，` : ""}${card.nameZh}（${card.nameEn}，${orientation}）`;
  return (
    <figure className={`tarot-card${upright ? "" : " is-reversed"}`}>
      <div className="tarot-card-face">
        <img
          className={upright ? "tarot-card-art" : "tarot-card-art is-reversed"}
          src={cardArtUrl(card.id)}
          alt={alt}
          draggable={false}
        />
      </div>
      <p className="tarot-orient">{orientation}</p>
      {positionLabel ? <figcaption className="tarot-pos">{positionLabel}</figcaption> : null}
    </figure>
  );
}
