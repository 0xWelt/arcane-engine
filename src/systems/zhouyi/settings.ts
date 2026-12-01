import { CONVENTIONS, type ConventionId } from "./present.ts";

const KEY = "arcane-engine.zhouyi.convention";

export function loadConvention(): ConventionId {
  try {
    const stored = localStorage.getItem(KEY);
    if (CONVENTIONS.some((item) => item.id === stored)) return stored as ConventionId;
  } catch {
    // Ignore private-mode storage failures and keep the default.
  }
  return "emblem-back";
}

export function saveConvention(id: ConventionId): void {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // The choice still applies to this cast.
  }
}
