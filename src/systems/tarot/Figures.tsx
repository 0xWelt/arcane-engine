import { useRef } from 'react';
import { deskCopy } from '../../i18n/copy.ts';
import { useLocale } from '../../i18n/context.tsx';
import { cardArtUrl } from './art.ts';
import { cardById } from './catalog.ts';
import type { Face } from './deal.ts';
import { orientationOf, type PlacedCard } from './present.ts';

export function TarotCardBack() {
  return (
    <>
      <span className="gilt long-edge left-edge" aria-hidden="true" />
      <span className="gilt long-edge right-edge" aria-hidden="true" />
      <span className="gilt short-edge top-edge" aria-hidden="true" />
      <span className="gilt short-edge bottom-edge" aria-hidden="true" />
      <span className="brocade" aria-hidden="true">
        <img
          className="tarot-back"
          alt=""
          src={import.meta.env.BASE_URL + 'ritual/nocturne.svg'}
          draggable={false}
        />
      </span>
    </>
  );
}

function Scan({ face, label }: { face: Face; label: string }) {
  return (
    <img
      className={face.upright ? 'scan' : 'scan is-reversed'}
      src={cardArtUrl(face.cardId)}
      alt={label}
      width={480}
      height={828}
      draggable={false}
    />
  );
}

export function TurningCard({ face, position }: { face?: Face; position: string }) {
  const locale = useLocale();
  const card = face && cardById(face.cardId);
  const name = card ? (locale === 'en' ? card.nameEn : card.nameZh) : '';
  return (
    <span className={face ? 'turn-card is-open' : 'turn-card'}>
      <span className="stock turn-inner">
        <TarotCardBack />
        {face && (
          <span className="obverse">
            <Scan face={face} label="" />
          </span>
        )}
      </span>
      <span className="position">
        {position}
        <strong>
          {face ? name + ' · ' + orientationOf(face.upright, locale) : deskCopy(locale).unopened}
        </strong>
      </span>
    </span>
  );
}

export function Plate({ card }: { card: PlacedCard }) {
  const en = useLocale() === 'en';
  const ref = useRef<HTMLDialogElement>(null);
  const name = en ? card.nameEn : card.nameZh;
  const label = [card.positionLabel, name, card.orientation].join(' · ');
  return (
    <figure className="plate">
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        aria-haspopup="dialog"
        aria-label={(en ? 'Enlarge ' : '放大') + label}
      >
        <Scan face={card} label={label} />
      </button>
      <figcaption>
        {card.positionLabel}
        <strong>{name}</strong>
        {card.orientation}
      </figcaption>
      <dialog ref={ref} className="loupe" aria-label={label} onClick={() => ref.current?.close()}>
        <button aria-label={en ? 'Close' : '关闭'}>
          <Scan face={card} label={label} />
          <span>{label}　×</span>
        </button>
      </dialog>
    </figure>
  );
}
