import type { DivinationSystem } from '../types.ts';
import { TarotCast } from './CastPanel.tsx';
import { TarotResult } from './ResultView.tsx';

export const tarotSystem: DivinationSystem = {
  id: 'tarot',
  name: '塔罗',
  summary: '源自 Rider–Waite–Smith 七十八张牌的传统。用于就一件事情抽牌，对照牌面。',
  room: { ornament: 'card' },
  Cast: TarotCast,
  Result: TarotResult,
};
