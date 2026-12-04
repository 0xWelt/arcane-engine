export type SpreadId = 'single' | 'three';

export type PositionSchemeId = 'single' | 'past-present-future' | 'situation-advice-outcome';

export interface Position {
  id: string;
  label: string;
}

export interface SpreadDef {
  id: SpreadId;
  label: string;
  count: number;
  defaultPositions: PositionSchemeId;
}

export interface PositionScheme {
  id: PositionSchemeId;
  label: string;
  spread: SpreadId;
  positions: readonly Position[];
}

export const SPREADS: readonly SpreadDef[] = [
  { id: 'single', label: '单张', count: 1, defaultPositions: 'single' },
  { id: 'three', label: '三张', count: 3, defaultPositions: 'past-present-future' },
];

export const POSITION_SCHEMES: readonly PositionScheme[] = [
  {
    id: 'single',
    label: '单张',
    spread: 'single',
    positions: [{ id: 'card', label: '这一张' }],
  },
  {
    id: 'past-present-future',
    label: '过去 / 现在 / 未来',
    spread: 'three',
    positions: [
      { id: 'past', label: '过去' },
      { id: 'present', label: '现在' },
      { id: 'future', label: '未来' },
    ],
  },
  {
    id: 'situation-advice-outcome',
    label: '现状 / 建议 / 结果',
    spread: 'three',
    positions: [
      { id: 'situation', label: '现状' },
      { id: 'advice', label: '建议' },
      { id: 'outcome', label: '结果' },
    ],
  },
];

export function isSpreadId(value: string): value is SpreadId {
  return SPREADS.some((item) => item.id === value);
}

export function isPositionSchemeId(value: string): value is PositionSchemeId {
  return POSITION_SCHEMES.some((item) => item.id === value);
}

export function spreadById(id: SpreadId): SpreadDef {
  const found = SPREADS.find((item) => item.id === id);
  if (!found) throw new Error(`未知的牌阵：${id}`);
  return found;
}

export function schemeById(id: PositionSchemeId): PositionScheme {
  const found = POSITION_SCHEMES.find((item) => item.id === id);
  if (!found) throw new Error(`未知的立场：${id}`);
  return found;
}

const SPREAD_ALIASES: Record<string, SpreadId> = {
  single: 'single',
  one: 'single',
  '1': 'single',
  单张: 'single',
  three: 'three',
  '3': 'three',
  三张: 'three',
};

export function parseSpread(raw: string): SpreadId {
  const found = SPREAD_ALIASES[raw.trim().toLowerCase()] ?? SPREAD_ALIASES[raw.trim()];
  if (!found) {
    throw new Error(`--spread 只能是 single 或 three，收到 ${raw}`);
  }
  return found;
}

const SCHEME_ALIASES: Record<string, PositionSchemeId> = {
  single: 'single',
  'past-present-future': 'past-present-future',
  'situation-advice-outcome': 'situation-advice-outcome',
  过去现在未来: 'past-present-future',
  现状建议结果: 'situation-advice-outcome',
};

export function parsePositions(raw: string): PositionSchemeId {
  const key = raw.trim().toLowerCase();
  const found = SCHEME_ALIASES[key] ?? SCHEME_ALIASES[raw.trim()];
  if (!found) {
    throw new Error(
      `--positions 只能是 past-present-future 或 situation-advice-outcome，收到 ${raw}`,
    );
  }
  return found;
}

export function resolveScheme(spread: SpreadId, positions?: PositionSchemeId): PositionScheme {
  const chosen = positions ?? spreadById(spread).defaultPositions;
  const scheme = schemeById(chosen);
  if (scheme.spread !== spread) {
    throw new Error(`立场 ${scheme.id} 与牌阵 ${spread} 不匹配。`);
  }
  return scheme;
}
