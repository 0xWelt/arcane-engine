/** GitHub Pages project site. `vp dev` keeps `/`. */
export const PAGES_BASE = '/arcane-engine/';

/**
 * Dev server stays at `/`. The production build and its preview use the Pages base.
 * `command` is Vite's `serve` or `build`. Preview is `serve` with `mode: production`.
 */
export function siteBase(command: string, mode = 'development'): string {
  if (command === 'build' || mode === 'production') return PAGES_BASE;
  return '/';
}
