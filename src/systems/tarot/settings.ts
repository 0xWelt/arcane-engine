import { isPositionSchemeId, isSpreadId, type PositionSchemeId, type SpreadId } from "./spreads.ts";

const KEY = "arcane-engine.tarot.settings.v1";

export interface TarotSettings {
  spread: SpreadId;
  positions: PositionSchemeId;
  reversals: boolean;
}

const DEFAULTS: TarotSettings = {
  spread: "three",
  positions: "past-present-future",
  reversals: true,
};

export function loadSettings(): TarotSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { ...DEFAULTS };
    const data = parsed as Partial<TarotSettings>;
    const spreadRaw = String(data.spread);
    const positionRaw = String(data.positions);
    const spread = isSpreadId(spreadRaw) ? spreadRaw : DEFAULTS.spread;
    const positions = isPositionSchemeId(positionRaw) ? positionRaw : DEFAULTS.positions;
    const reversals = typeof data.reversals === "boolean" ? data.reversals : DEFAULTS.reversals;
    return { spread, positions, reversals };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings: TarotSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // The choice still applies to this draw.
  }
}
