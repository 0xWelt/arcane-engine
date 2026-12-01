import { useRef, useState } from "react";
import type { CastProps } from "../types.ts";
import { preloadCardArt } from "./art.ts";
import { draftFieldsFromRecord, castTarot } from "./cast.ts";
import { TarotCardBack, TarotCardFace } from "./Figures.tsx";
import { presentTarot, type TarotDetail } from "./present.ts";
import { cardById } from "./catalog.ts";
import { loadSettings, saveSettings } from "./settings.ts";
import {
  resolveScheme,
  POSITION_SCHEMES,
  SPREADS,
  type PositionSchemeId,
  type SpreadId,
} from "./spreads.ts";

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isDetail(value: unknown): value is TarotDetail {
  if (!value || typeof value !== "object") return false;
  const detail = value as Partial<TarotDetail>;
  return detail.version === 1 && Array.isArray(detail.cards) && detail.cards.length > 0;
}

export function TarotCast({ question, record, onComplete }: CastProps) {
  const initial = loadSettings();
  const [spread, setSpread] = useState<SpreadId>(initial.spread);
  const [positions, setPositions] = useState<PositionSchemeId>(
    initial.positions === "single" ? "past-present-future" : initial.positions,
  );
  const [reversals, setReversals] = useState(initial.reversals);
  const [error, setError] = useState("");
  const [motion, setMotion] = useState<{ castAt: string; open: number; shuffling: boolean } | null>(
    null,
  );
  const timers = useRef<number[]>([]);

  const view =
    record && isDetail(record.detail)
      ? presentTarot({
          question: record.question,
          castAt: new Date(record.castAt),
          detail: record.detail,
        })
      : null;
  const live = motion && record?.castAt === motion.castAt ? motion : null;

  function persist(next: { spread: SpreadId; positions: PositionSchemeId; reversals: boolean }) {
    saveSettings({
      spread: next.spread,
      positions: next.spread === "single" ? "single" : next.positions,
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
      setError("先写下要问的事。");
      return;
    }
    setError("");
    try {
      const next = castTarot({
        question: text,
        spread,
        positions: spread === "three" ? positions : "single",
        reversals,
      });
      onComplete(draftFieldsFromRecord(next));
      for (const timer of timers.current) window.clearTimeout(timer);
      timers.current = [];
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

  const idleScheme = resolveScheme(spread, spread === "three" ? positions : "single");
  const shownSpread = view?.spread ?? spread;
  const threeSchemes = POSITION_SCHEMES.filter((item) => item.spread === "three");

  return (
    <div className="tarot-cast">
      <fieldset className="convention">
        <legend>牌阵</legend>
        {SPREADS.map((item) => (
          <label key={item.id} className={item.id === spread ? "is-selected" : ""}>
            <input
              type="radio"
              name="tarot-spread"
              checked={item.id === spread}
              onChange={() => chooseSpread(item.id)}
            />
            <span>
              {item.label}
              {item.id === "three" ? "（默认）" : null}
            </span>
          </label>
        ))}
      </fieldset>

      {spread === "three" ? (
        <fieldset className="convention">
          <legend>三张的立场</legend>
          {threeSchemes.map((item) => (
            <label key={item.id} className={item.id === positions ? "is-selected" : ""}>
              <input
                type="radio"
                name="tarot-positions"
                checked={item.id === positions}
                onChange={() => choosePositions(item.id)}
              />
              <span>{item.label}</span>
            </label>
          ))}
        </fieldset>
      ) : null}

      <fieldset className="convention">
        <legend>逆位</legend>
        <label className={reversals ? "is-selected" : ""}>
          <input
            type="radio"
            name="tarot-reversals"
            checked={reversals}
            onChange={() => chooseReversals(true)}
          />
          <span>允许逆位（默认。洗牌后每张牌单独判定正逆）</span>
        </label>
        <label className={!reversals ? "is-selected" : ""}>
          <input
            type="radio"
            name="tarot-reversals"
            checked={!reversals}
            onChange={() => chooseReversals(false)}
          />
          <span>全部正位</span>
        </label>
      </fieldset>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      <div
        id="tarot-desk"
        className={`tarot-spread is-${shownSpread}${live?.shuffling ? " is-shuffling" : ""}`}
        aria-live="polite"
      >
        {view
          ? view.cards.map((placed, index) => (
              <TarotCardFace
                key={`${record?.id ?? "draw"}-${placed.positionId}`}
                card={cardById(placed.cardId)}
                upright={placed.upright}
                positionLabel={placed.positionLabel}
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
                <p className="tarot-orient">未翻开</p>
                <figcaption className="tarot-pos">{position.label}</figcaption>
              </figure>
            ))}
      </div>

      <div className="actions">
        <button type="button" className="btn btn-primary" onClick={draw}>
          抽牌
        </button>
      </div>
      <p className="fine">
        牌组在这一处。抽出之后按位置逐张翻开。使用标准 Rider-Waite-Smith
        七十八张牌，洗牌后不放回抽取。
      </p>
    </div>
  );
}
