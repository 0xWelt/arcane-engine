import { useEffect, useRef, useState } from 'react';
import { deskCopy } from '../../i18n/copy.ts';
import { useLocale } from '../../i18n/context.tsx';
import { term, type TermId } from '../../i18n/glossary.ts';
import type { CastProps, StoredReading } from '../types.ts';
import { preloadCardArt } from './art.ts';
import { draftFieldsFromRecord, castTarot } from './cast.ts';
import { TarotCardBack, TarotCardFace } from './Figures.tsx';
import { presentTarot, type TarotDetail } from './present.ts';
import { cardById } from './catalog.ts';
import { loadSettings, saveSettings } from './settings.ts';
import {
  resolveScheme,
  POSITION_SCHEMES,
  SPREADS,
  type PositionSchemeId,
  type SpreadId,
} from './spreads.ts';

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isDetail(value: unknown): value is TarotDetail {
  if (!value || typeof value !== 'object') return false;
  const detail = value as Partial<TarotDetail>;
  return detail.version === 1 && Array.isArray(detail.cards) && detail.cards.length > 0;
}

export function TarotCast({ question, record: completed, onComplete, onBusy }: CastProps) {
  const locale = useLocale();
  const copy = deskCopy(locale);
  const initial = loadSettings();
  const finish = useRef(onComplete);
  const [pending, setPending] = useState<StoredReading | null>(null);
  const record = pending ?? completed;
  const turned = useRef(new Set<number>());
  const [spread, setSpread] = useState<SpreadId>(initial.spread);
  const [positions, setPositions] = useState<PositionSchemeId>(
    initial.positions === 'single' ? 'past-present-future' : initial.positions,
  );
  const [reversals, setReversals] = useState(initial.reversals);
  const [error, setError] = useState('');
  const [motion, setMotion] = useState<{ castAt: string; open: number; shuffling: boolean } | null>(
    null,
  );
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const list = timers.current;
    return () => {
      for (const timer of list) window.clearTimeout(timer);
    };
  }, []);

  function turnedCard(index: number) {
    if (!pending || !view) return;
    if (turned.current.has(index)) return;
    turned.current.add(index);
    if (turned.current.size === view.cards.length) {
      setPending(null);
      finish.current(pending);
      onBusy?.(false);
    }
  }

  const view =
    record && isDetail(record.detail)
      ? presentTarot({
          question: record.question,
          castAt: new Date(record.castAt),
          detail: record.detail,
          locale,
        })
      : null;
  const live = motion && record?.castAt === motion.castAt ? motion : null;

  function persist(next: { spread: SpreadId; positions: PositionSchemeId; reversals: boolean }) {
    saveSettings({
      spread: next.spread,
      positions: next.spread === 'single' ? 'single' : next.positions,
      reversals: next.reversals,
    });
  }

  function chooseSpread(id: SpreadId) {
    setSpread(id);
    persist({ spread: id, positions, reversals });
  }

  function choosePositions(id: PositionSchemeId) {
    setPositions(id);
    persist({ spread, positions: id, reversals });
  }

  function chooseReversals(allowed: boolean) {
    setReversals(allowed);
    persist({ spread, positions, reversals: allowed });
  }

  function draw() {
    const text = question.trim();
    if (!text) {
      setError(copy.needQuestion);
      return;
    }
    setError('');
    try {
      const next = castTarot({
        question: text,
        spread,
        positions: spread === 'three' ? positions : 'single',
        reversals,
        locale,
      });
      const draft = draftFieldsFromRecord(next);
      finish.current = onComplete;
      turned.current.clear();
      onBusy?.(true);
      setPending({ ...draft, id: next.castAt });
      for (const timer of timers.current) window.clearTimeout(timer);
      timers.current.length = 0;
      if (reducedMotion()) {
        setMotion(null);
        return;
      }
      const castAt = next.castAt;
      const cards = next.detail.cards;
      setMotion({ castAt, open: 0, shuffling: true });
      void Promise.all(cards.map((card) => preloadCardArt(card.cardId))).then(() => {
        setMotion((current) =>
          current?.castAt === castAt ? { ...current, shuffling: false } : current,
        );
        cards.forEach((_, index) => {
          timers.current.push(
            window.setTimeout(() => {
              setMotion((current) =>
                current?.castAt === castAt ? { ...current, open: index + 1 } : current,
              );
            }, index * 420),
          );
        });
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  }

  const idleScheme = resolveScheme(spread, spread === 'three' ? positions : 'single');
  const shownSpread = view?.spread ?? spread;
  const threeSchemes = POSITION_SCHEMES.filter((item) => item.spread === 'three');

  return (
    <div className="tarot-cast">
      <fieldset className="convention" disabled={!!pending}>
        <legend>{copy.spreadLegend}</legend>
        {SPREADS.map((item) => (
          <label key={item.id} className={item.id === spread ? 'is-selected' : ''}>
            <input
              type="radio"
              name="tarot-spread"
              checked={item.id === spread}
              onChange={() => chooseSpread(item.id)}
            />
            <span>
              {item.id === 'single' ? copy.spreadSingle : copy.spreadThree}
              {item.id === 'three' ? copy.spreadDefault : null}
            </span>
          </label>
        ))}
      </fieldset>

      {spread === 'three' ? (
        <fieldset className="convention" disabled={!!pending}>
          <legend>{copy.positionsLegend}</legend>
          {threeSchemes.map((item) => (
            <label key={item.id} className={item.id === positions ? 'is-selected' : ''}>
              <input
                type="radio"
                name="tarot-positions"
                checked={item.id === positions}
                onChange={() => choosePositions(item.id)}
              />
              <span>
                {item.id === 'past-present-future' ? copy.schemePast : copy.schemeSituation}
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}

      <fieldset className="convention" disabled={!!pending}>
        <legend>{copy.reversalsLegend}</legend>
        <label className={reversals ? 'is-selected' : ''}>
          <input
            type="radio"
            name="tarot-reversals"
            checked={reversals}
            onChange={() => chooseReversals(true)}
          />
          <span>{copy.reversalsAllow}</span>
        </label>
        <label className={!reversals ? 'is-selected' : ''}>
          <input
            type="radio"
            name="tarot-reversals"
            checked={!reversals}
            onChange={() => chooseReversals(false)}
          />
          <span>{copy.reversalsAllUpright}</span>
        </label>
      </fieldset>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      <div
        id="tarot-desk"
        className={`tarot-spread is-${shownSpread}${live?.shuffling ? ' is-shuffling' : ''}`}
        aria-live="polite"
      >
        {view
          ? view.cards.map((placed, index) => (
              <TarotCardFace
                key={`${record?.castAt ?? 'draw'}-${placed.positionId}`}
                card={cardById(placed.cardId)}
                upright={placed.upright}
                positionLabel={placed.positionLabel}
                onTurned={pending ? () => turnedCard(index) : undefined}
                revealed={index < (live ? live.open : view.cards.length)}
              />
            ))
          : idleScheme.positions.map((position) => (
              <figure key={position.id} className="tarot-card">
                <div className="tarot-flip">
                  <div className="tarot-flip-inner">
                    <div className="tarot-flip-face tarot-flip-back">
                      <TarotCardBack />
                    </div>
                  </div>
                </div>
                <p className="tarot-orient">{copy.unopened}</p>
                <figcaption className="tarot-pos">
                  {position.id === 'card'
                    ? copy.thisCard
                    : locale === 'en'
                      ? term(position.id as TermId, locale)
                      : position.label}
                </figcaption>
              </figure>
            ))}
      </div>

      <div className="actions">
        <button type="button" className="btn btn-primary" onClick={draw} disabled={!!pending}>
          {copy.draw}
        </button>
      </div>
      <p className="fine">{copy.deckNote}</p>
    </div>
  );
}
