import { systemById } from '../systems/registry.ts';

export type DeskRoute = { kind: 'foyer' } | { kind: 'missing' } | { kind: 'system'; id: string };

export function stageName(route: DeskRoute): string {
  return route.kind === 'system' ? route.id : 'foyer';
}

export function appHref(target: string, base: string): string {
  const normalized =
    target === '/' || target === '' ? '/' : target.startsWith('/') ? target : `/${target}`;
  const prefix = base.endsWith('/') ? base.slice(0, -1) : base;
  if (normalized === '/') return prefix === '' ? '/' : `${prefix}/`;
  return `${prefix}${normalized}`;
}

export function parseRoute(pathname: string, base: string): DeskRoute {
  const prefix = base.endsWith('/') ? base.slice(0, -1) : base;
  let path = pathname.split('?')[0]?.split('#')[0] ?? '/';
  if (prefix && (path === prefix || path.startsWith(`${prefix}/`))) {
    path = path.slice(prefix.length) || '/';
  }
  const parts = path.split('/').filter(Boolean);
  if (parts.length === 0) return { kind: 'foyer' };
  const id = parts[0];
  if (parts.length === 1 && id && systemById(id)) return { kind: 'system', id };
  return { kind: 'missing' };
}

export function isPlainClick(event: {
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  button: number;
}): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}
