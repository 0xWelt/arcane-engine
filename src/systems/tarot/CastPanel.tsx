import { useState } from "react";
import type { CastProps } from "../types.ts";
import { draftFieldsFromRecord, castTarot } from "./cast.ts";
import { TarotCardBack } from "./Figures.tsx";
import { loadSettings, saveSettings } from "./settings.ts";
import { POSITION_SCHEMES, SPREADS, type PositionSchemeId, type SpreadId } from "./spreads.ts";

export function TarotCast({ question, onComplete }: CastProps) {
  const initial = loadSettings();
  const [spread, setSpread] = useState<SpreadId>(initial.spread);
  const [positions, setPositions] = useState<PositionSchemeId>(
    initial.positions === "single" ? "past-present-future" : initial.positions,
  );
  const [reversals, setReversals] = useState(initial.reversals);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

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
    setWorking(true);
    try {
      const record = castTarot({
        question: text,
        spread,
        positions: spread === "three" ? positions : "single",
        reversals,
      });
      onComplete(draftFieldsFromRecord(record));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setWorking(false);
    }
  }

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

      <div className="deck" aria-hidden="true">
        <TarotCardBack />
        <TarotCardBack />
        <TarotCardBack />
      </div>
      <div className="actions">
        <button type="button" className="btn btn-primary" onClick={draw} disabled={working}>
          {working ? "抽牌中" : "抽牌"}
        </button>
      </div>
      <p className="fine">
        牌组在布上。抽出之后按位置逐张翻开。使用标准 Rider-Waite-Smith
        七十八张牌，洗牌后不放回抽取。引擎只交出抽出的牌和当读的文本，不断语。
      </p>
    </div>
  );
}
