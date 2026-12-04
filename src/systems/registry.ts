import type { DivinationSystem } from './types.ts';
import { tarotSystem } from './tarot/index.ts';
import { zhouyiSystem } from './zhouyi/index.ts';

/** Add a system by appending it here. The shell does not need to change. */
export const systems: readonly DivinationSystem[] = [zhouyiSystem, tarotSystem];

export function systemById(id: string): DivinationSystem | undefined {
  return systems.find((system) => system.id === id);
}
