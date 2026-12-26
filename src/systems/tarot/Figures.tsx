import { useEffect, useRef, useState } from 'react';
import { deskCopy } from '../../i18n/copy.ts';
import { useLocale } from '../../i18n/context.tsx';
import { cardArtUrl } from './art.ts';
import type { TarotCard } from './catalog.ts';
import { orientationOf } from './present.ts';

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
  revealed,
  onTurned,
}: {
  card: TarotCard;
  upright: boolean;
  positionLabel?: string;
  revealed: boolean;
  onTurned?: () => void;
}) {
  const locale = useLocale();
  const copy = deskCopy(locale);
  const orientation = orientationOf(upright, locale);
  const alt =
    locale === 'en'
      ? `${positionLabel ? `${positionLabel}, ` : ''}${card.nameEn} (${card.nameZh}, ${orientation})`
      : `${positionLabel ? `${positionLabel}，` : ''}${card.nameZh}（${card.nameEn}，${orientation}）`;
  const url = cardArtUrl(card.id);
  const [ready, setReady] = useState(false);
  const open = revealed && ready;
  const flip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open || !onTurned) return;
    let active = true;
    const animations = flip.current?.getAnimations?.() ?? [];
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (active) onTurned();
    });
    return () => {
      active = false;
    };
  }, [open, onTurned]);

  useEffect(() => {
    let live = true;
    const img = new Image();
    img.decoding = 'sync';
    img.src = url;
    const done = () => {
      if (live) setReady(true);
    };
    if (typeof img.decode === 'function') {
      img.decode().then(done).catch(done);
    } else {
      img.onload = done;
      img.onerror = done;
    }
    return () => {
      live = false;
    };
  }, [url]);

  return (
    <figure className={`tarot-card${upright ? '' : ' is-reversed'}${open ? ' is-open' : ''}`}>
      <div className="tarot-flip">
        <div ref={flip} className="tarot-flip-inner">
          <div className="tarot-flip-face tarot-flip-back">
            <TarotCardBack />
          </div>
          <div className="tarot-flip-face tarot-flip-front">
            <img
              className={ready ? 'tarot-card-art is-shown' : 'tarot-card-art'}
              src={url}
              alt={open ? alt : ''}
              width={480}
              height={828}
              decoding="sync"
              draggable={false}
            />
          </div>
        </div>
      </div>
      <p className="tarot-orient">{open ? orientation : copy.unopened}</p>
      {positionLabel ? <figcaption className="tarot-pos">{positionLabel}</figcaption> : null}
    </figure>
  );
}
