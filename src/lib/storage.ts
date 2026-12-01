import type { StoredReading } from "../systems/types.ts";

const HISTORY_KEY = "arcane-engine.history.v1";

export function loadHistory(): StoredReading[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isReading);
  } catch {
    return [];
  }
}

export function saveHistory(records: StoredReading[]): StoredReading[] {
  const next = records.slice(0, 40);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // The cast still stands if the browser refuses storage.
  }
  return next;
}

function isReading(value: unknown): value is StoredReading {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<StoredReading>;
  return (
    typeof record.id === "string" &&
    typeof record.systemId === "string" &&
    typeof record.question === "string" &&
    typeof record.plainText === "string" &&
    typeof record.title === "string"
  );
}
