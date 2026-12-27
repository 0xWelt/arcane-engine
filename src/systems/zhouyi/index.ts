import { systemSummary } from '../../i18n/copy.ts';
import type { DivinationSystem } from '../types.ts';
import { ZhouyiCast } from './CastPanel.tsx';
import { ZhouyiResult } from './ResultView.tsx';

export const zhouyiSystem: DivinationSystem = {
  id: 'zhouyi',
  name: '周易',
  summary: systemSummary('zhouyi', 'zh-Hans'),
  room: { ornament: 'seal' },
  Cast: ZhouyiCast,
  Result: ZhouyiResult,
};
