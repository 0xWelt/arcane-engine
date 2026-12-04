import { describe, expect, it } from 'vite-plus/test';
import { castTarot, recordFromView } from './cast.ts';
import { presentTarot } from './present.ts';

describe('记录格式', () => {
  it('三张默认过去/现在/未来，给出 JSON 与纯文本', () => {
    const castAt = new Date('2026-12-01T02:00:00Z');
    const record = castTarot({
      question: '这件事可做吗',
      spread: 'three',
      reversals: true,
      drawn: [
        { cardId: 'major-0', upright: true },
        { cardId: 'major-18', upright: false },
        { cardId: 'major-19', upright: true },
      ],
      castAt,
    });
    expect(record.systemId).toBe('tarot');
    expect(record.methodLabel).toBe('抽牌');
    expect(record.spreadLabel).toBe('三张');
    expect(record.positionsLabel).toBe('过去 / 现在 / 未来');
    expect(record.timeLabel).toBe('2026-12-01 10:00:00（北京时间）');
    expect(record.castAt).toBe(castAt.toISOString());
    expect(record.cards.map((card) => [card.positionLabel, card.nameZh, card.orientation])).toEqual(
      [
        ['过去', '愚者', '正位'],
        ['现在', '月亮', '逆位'],
        ['未来', '太阳', '正位'],
      ],
    );
    expect(record.title).toContain('三张');
    expect(record.citations).toHaveLength(3);
    expect(record.citations[0]?.text).toContain('Folly');
    expect(record.citations[1]?.text).toContain('Instability');
    expect(record.citations[2]?.text).toContain('Material happiness');
    expect(record.citations[0]?.gloss.startsWith('轻率')).toBe(true);
    expect(record.plainText).toContain('这件事可做吗');
    expect(record.plainText).toContain('过去：愚者');
    expect(record.plainText).toContain('原文（Waite, 1910）');
    expect(record.plainText).toContain('简述：');
    expect(record.plainText).toContain('The Pictorial Key to the Tarot');
    expect(record.plainText).toContain('中文牌名与「简述」为本仓库自撰的短注，写在韦特原文之后。');
    expect(record.plainText.startsWith('请根据下面这份记录帮助解释')).toBe(true);
    expect(record.plainText.endsWith('按传统读法对照记录里的原文。')).toBe(true);
    expect(record.plainText).not.toContain('不是必然的预言');
    expect(record.plainText).not.toContain('不是当读');
    expect(record.plainText).not.toContain('不替换');
    expect(record.plainText).not.toContain('不得称为原文');
    expect(JSON.parse(JSON.stringify(record))).toEqual(record);

    const view = presentTarot({ question: record.question, castAt, detail: record.detail });
    expect(record.plainText).toBe(view.plainText);
    expect(recordFromView(view, record.detail, castAt).plainText).toBe(view.plainText);
  });

  it('单张可以关闭逆位；圣杯二逆位只用附录并标明附义', () => {
    const upright = castTarot({
      question: '只问一件事',
      spread: 'single',
      reversals: false,
      drawn: [{ cardId: 'wands-ace', upright: false }],
    });
    expect(upright.cards).toHaveLength(1);
    expect(upright.cards[0]?.orientation).toBe('正位');
    expect(upright.reversalsAllowed).toBe(false);
    expect(upright.citations[0]?.text).toContain('Creation');
    expect(upright.plainText).toContain('参照');
    expect(upright.plainText).toContain('这些是韦特附录中的附义，可与上面的当读对照。');
    expect(upright.plainText).not.toContain('不是当读');

    const cups = castTarot({
      question: '只问一件事',
      spread: 'single',
      reversals: true,
      drawn: [{ cardId: 'cups-2', upright: false }],
    });
    expect(cups.citations[0]?.textKind).toBe('additional');
    expect(cups.citations[0]?.text).toMatch(/Passion/);
    expect(cups.citations[0]?.note).toContain('标为附义');
    expect(cups.citations[0]?.note).not.toContain('未单列');
    expect(cups.citations[0]?.gloss).toBe('激情。');
    expect(cups.plainText).toContain('附义（韦特附录）');
    expect(cups.plainText).not.toContain('不得把附义');
  });

  it('拒绝重复的牌，并接受现状/建议/结果立场', () => {
    expect(() =>
      castTarot({
        question: '问',
        spread: 'three',
        drawn: [
          { cardId: 'major-1', upright: true },
          { cardId: 'major-1', upright: false },
          { cardId: 'major-2', upright: true },
        ],
      }),
    ).toThrow(/只出现一次/);

    const record = castTarot({
      question: '问下一步',
      spread: 'three',
      positions: 'situation-advice-outcome',
      reversals: false,
      drawn: [
        { cardId: 'pentacles-ace', upright: true },
        { cardId: 'swords-ace', upright: true },
        { cardId: 'cups-ace', upright: true },
      ],
    });
    expect(record.cards.map((card) => card.positionLabel)).toEqual(['现状', '建议', '结果']);
  });

  it('随机抽三张时不放回，并使用密码学随机', () => {
    const record = castTarot({ question: '今日之事' });
    expect(record.cards).toHaveLength(3);
    expect(new Set(record.cards.map((card) => card.cardId)).size).toBe(3);
    expect(record.spread).toBe('three');
    expect(record.reversalsAllowed).toBe(true);
    expect(record.citations).toHaveLength(3);
  });
});
