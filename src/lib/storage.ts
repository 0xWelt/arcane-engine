import type { StoredReading } from '../systems/types.ts';
import { importReading } from './record.ts';

const HISTORY_KEY = 'arcane-engine.history.v1';
let snapshot: string | null | undefined;

let damaged = false;
let volatile = false;
export function historyDamaged() {
  return damaged;
}

export function loadHistory(): StoredReading[] {
  snapshot = undefined;
  damaged = false;
  volatile = false;
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    snapshot = raw;
    damaged = true;
    const parsed: unknown = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const ids = new Set<string>();
    const records: StoredReading[] = [];
    for (const item of parsed) {
      try {
        if (typeof item?.id !== 'string' || ids.has(item.id)) continue;
        const reading = importReading(item);
        records.push({ ...reading, id: item.id });
        ids.add(item.id);
      } catch {
        // Still display the remaining records, without overwriting unreadable data.
      }
    }
    damaged = records.length !== parsed.length || records.length > 40;
    return records;
  } catch {
    return [];
  }
}

export function saveHistory(records: StoredReading[]): StoredReading[] {
  const next = records.slice(0, 40);
  try {
    if (!damaged && snapshot !== undefined && localStorage.getItem(HISTORY_KEY) === snapshot) {
      const data = JSON.stringify(
        next.map(
          ({
            id,
            locale,
            systemId,
            question,
            castAt,
            title,
            methodLabel,
            timeLabel,
            plainText,
            detail,
          }) => ({
            id,
            locale,
            systemId,
            question,
            castAt,
            title,
            methodLabel,
            timeLabel,
            plainText,
            detail,
          }),
        ),
      );
      localStorage.setItem(HISTORY_KEY, data);
      snapshot = data;
    } else volatile = true;
  } catch {
    volatile = true;
  }
  return next;
}

export function historyIsVolatile() {
  return volatile || damaged || snapshot === undefined;
}

// Only explicit deletion may touch a damaged store. Never replace it with the filtered view.
export function deleteStored(id?: string): boolean {
  try {
    if (snapshot === undefined || localStorage.getItem(HISTORY_KEY) !== snapshot) return false;
    if (id === undefined) {
      localStorage.removeItem(HISTORY_KEY);
      if (localStorage.getItem(HISTORY_KEY) !== null) return false;
      snapshot = null;
      damaged = false;
      volatile = false;
    } else {
      const items: unknown = snapshot === null ? [] : JSON.parse(snapshot);
      if (!Array.isArray(items)) return false;
      const next = items.filter((item) => item?.id !== id);
      if (next.length === items.length) return true;
      if (next.length !== items.length - 1) return false;
      const raw = JSON.stringify(next);
      localStorage.setItem(HISTORY_KEY, raw);
      if (localStorage.getItem(HISTORY_KEY) !== raw) return false;
      snapshot = raw;
    }
    return true;
  } catch {
    return false;
  }
}
