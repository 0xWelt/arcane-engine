import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
import { IMAGE_CREDIT } from './art.ts';
import { CARDS } from './catalog.ts';

describe('塔罗牌面', () => {
  it('七十八张都有公有领域扫描', () => {
    expect(CARDS).toHaveLength(78);
    for (const card of CARDS) {
      expect(existsSync(`public/tarot/rws/${card.id}.jpg`), card.id).toBe(true);
    }
  });

  it('图注说明出处', () => {
    expect(IMAGE_CREDIT).toContain('公有领域');
    expect(IMAGE_CREDIT).toContain('Pamela Colman Smith');
    expect(IMAGE_CREDIT).toContain('牌背是本仓库自绘');
    expect(IMAGE_CREDIT).toContain('按桌上的尺寸压缩');
    expect(IMAGE_CREDIT).not.toContain('吉');
  });

  it('牌面是按桌上尺寸压缩的基线 JPEG', () => {
    for (const card of CARDS) {
      const path = `public/tarot/rws/${card.id}.jpg`;
      const bytes = readFileSync(path);
      expect(statSync(path).size, card.id).toBeLessThan(90_000);
      let kind = '';
      let width = 0;
      for (let index = 2; index < bytes.length - 8;) {
        if (bytes[index] !== 0xff) {
          index += 1;
          continue;
        }
        const marker = bytes[index + 1];
        if (marker === 0xc0 || marker === 0xc2) {
          kind = marker === 0xc0 ? 'baseline' : 'progressive';
          width = bytes.readUInt16BE(index + 7);
          break;
        }
        if (marker === 0xd8 || marker === 0xd9) {
          index += 2;
          continue;
        }
        if (marker === 0xda) break;
        index += 2 + bytes.readUInt16BE(index + 2);
      }
      expect(kind, card.id).toBe('baseline');
      expect(width, card.id).toBe(480);
    }
  });
});
