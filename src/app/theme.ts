/** Keep this key identical to the anti-flash script in index.html. */
export const THEME_KEY = "arcane-engine.color-scheme";

export type ColorSchemeChoice = "system" | "light" | "dark";

export function parseColorScheme(value: string | null): ColorSchemeChoice {
  if (value === "light" || value === "dark" || value === "system") return value;
  return "system";
}

/** `null` means follow `prefers-color-scheme` and do not set `data-theme`. */
export function themeDataset(choice: ColorSchemeChoice): "light" | "dark" | null {
  if (choice === "system") return null;
  return choice;
}

export function applyColorScheme(choice: ColorSchemeChoice, root: HTMLElement): void {
  const value = themeDataset(choice);
  if (value) root.dataset.theme = value;
  else delete root.dataset.theme;
}

export function loadColorScheme(): ColorSchemeChoice {
  try {
    return parseColorScheme(localStorage.getItem(THEME_KEY));
  } catch {
    return "system";
  }
}

export function saveColorScheme(choice: ColorSchemeChoice): void {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    // The choice still applies to this view.
  }
}
