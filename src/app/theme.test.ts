import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
import { systems } from '../systems/registry.ts';
import { THEME_KEY, applyColorScheme, parseColorScheme, themeDataset } from './theme.ts';

describe('color scheme', () => {
  it('treats an unknown stored value as follow-system', () => {
    expect(parseColorScheme(null)).toBe('system');
    expect(parseColorScheme('')).toBe('system');
    expect(parseColorScheme('sepia')).toBe('system');
    expect(parseColorScheme('light')).toBe('light');
    expect(parseColorScheme('dark')).toBe('dark');
    expect(parseColorScheme('system')).toBe('system');
  });

  it('only sets data-theme for an explicit choice', () => {
    expect(themeDataset('system')).toBeNull();
    expect(themeDataset('light')).toBe('light');
    expect(themeDataset('dark')).toBe('dark');

    const root = documentStub();
    applyColorScheme('dark', root);
    expect(root.dataset.theme).toBe('dark');
    applyColorScheme('system', root);
    expect(root.dataset.theme).toBeUndefined();
  });

  it('shares the storage key and stage ids with the anti-flash script', () => {
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    expect(html).toContain(THEME_KEY);
    expect(html).toContain('%BASE_URL%');
    for (const system of systems) {
      expect(html).toContain(`'${system.id}'`);
    }
  });
});

function documentStub(): HTMLElement {
  return { dataset: {} } as HTMLElement;
}
