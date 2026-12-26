import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';
import { LocaleProvider } from '../i18n/context.tsx';
import { importReading } from '../lib/record.ts';
import { TarotCast } from './tarot/CastPanel.tsx';
import { castTarot, draftFieldsFromRecord as tarotDraft } from './tarot/cast.ts';
import { TurningCard } from './tarot/Figures.tsx';
import {
  advanceDeal,
  completePicks,
  deal,
  dealDelay,
  dealFan,
  pickCard,
  type Deal,
} from './tarot/deal.ts';
import { TarotResult } from './tarot/ResultView.tsx';
import { LineTable, ZhouyiCast } from './zhouyi/CastPanel.tsx';
import { castZhouyi, draftFieldsFromRecord as zhouyiDraft } from './zhouyi/cast.ts';
import { ZhouyiResult } from './zhouyi/ResultView.tsx';
import { advance, cueDelay, firstThrow, type ThrowStep } from './zhouyi/sequence.ts';

const question = '只问一事';
const coins = castZhouyi({
  question,
  method: 'coins',
  coinFaces: [
    ['character', 'character', 'character'],
    ['back', 'character', 'character'],
    ['back', 'back', 'character'],
    ['back', 'back', 'back'],
    ['character', 'back', 'back'],
    ['character', 'character', 'back'],
  ],
});

describe('rolling the six lines', () => {
  it('clips noise to each metal face and gives the cue a separate row', () => {
    const props = {
      question,
      onQuestion: vi.fn(),
      onCancel: vi.fn(),
      onComplete: vi.fn(),
      record: null,
    };
    const html = renderToStaticMarkup(
      createElement(LocaleProvider, { initial: 'en' }, createElement(ZhouyiCast, props)),
    );
    expect(html).toContain('Inscribed = 2 · Plain = 3');
    expect(html).toContain('class="table-foot"');
    expect(html.match(/clip-rule="evenodd"/g)).toHaveLength(6);
    expect(html.match(/in2="SourceAlpha" operator="in"/g)).toHaveLength(6);
  });
  it('leaves the last throw in view before changing lines and opening the reading', () => {
    const last: ThrowStep = { count: 6, phase: 'rest' };
    const changed = advance(last)!;
    expect(cueDelay(coins.detail, last, false, false)).toBeGreaterThanOrEqual(1200);
    expect(cueDelay(coins.detail, changed, true, false)).toBeGreaterThanOrEqual(2000);
    expect(cueDelay(coins.detail, last, false, true)).toBe(0);
    expect(cueDelay(coins.detail, changed, true, true)).toBe(0);
    expect(advance(changed)).toBeNull();
  });
  it('only writes settled lines, bottom first, and transforms the moving pair once', () => {
    let step: ThrowStep | null = firstThrow;
    const rows: number[] = [];
    while (step) {
      const markup = renderToStaticMarkup(createElement(LineTable, { detail: coins.detail, step }));
      if (step.phase === 'change') {
        expect(markup.match(/<figure/g)).toHaveLength(2);
        expect(markup).toContain('之卦');
      } else {
        expect(markup.match(/<b>/g) ?? []).toHaveLength(step.count);
        if (step.phase === 'rest') {
          rows.push(step.count);
          const landed = [...markup.matchAll(/data-land="(\w+)"/g)].map((match) => match[1]);
          expect(landed).toEqual(coins.detail.coinFaces?.[step.count - 1]);
          expect(markup).not.toContain('is-tossing');
        } else {
          expect(markup.match(/is-tossing/g)).toHaveLength(3);
          expect(markup).not.toContain('之卦');
        }
      }
      step = advance(step);
    }
    expect(rows).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it.each(['character-back', 'emblem-back', 'back-three'] as const)(
    'animates physical faces for %s without changing the score',
    (conventionId) => {
      const detail = { ...coins.detail, conventionId };
      const saved = JSON.stringify(detail);
      const render = (step: ThrowStep) =>
        renderToStaticMarkup(createElement(LineTable, { detail, step }));
      const landed = render({ phase: 'rest', count: 2 });
      const next = render({ phase: 'throw', count: 2 });
      const side =
        conventionId === 'character-back'
          ? ['character', 'back', 'back']
          : ['back', 'character', 'character'];
      expect([...landed.matchAll(/data-land="(\w+)"/g)].map((m) => m[1])).toEqual(side);
      expect([...next.matchAll(/data-from="(\w+)"/g)].map((m) => m[1])).toEqual(side);
      expect(landed).toContain('7 · 少阳');
      expect(JSON.stringify(detail)).toBe(saved);
    },
  );

  it('shows three inscribed faces for a legacy nine in both languages', () => {
    const legacy = importReading({
      ...zhouyiDraft(coins),
      detail: { ...coins.detail, conventionId: 'character-back' },
    });
    if (legacy.systemId !== 'zhouyi') throw new Error('Expected Zhouyi');
    for (const initial of ['zh-Hans', 'en'] as const) {
      const markup = renderToStaticMarkup(
        createElement(
          LocaleProvider,
          { initial },
          createElement(LineTable, { detail: legacy.detail, step: { phase: 'rest', count: 4 } }),
        ),
      );
      expect(markup.match(/data-land="character"/g)).toHaveLength(3);
      expect(
        markup.match(
          initial === 'en' ? /aria-label="Inscribed, 3"/g : /aria-label="有字面，计 3"/g,
        ),
      ).toHaveLength(3);
      expect(markup).toContain('3 3 3');
    }
    expect(legacy.detail.coinFaces?.[3]).toEqual(['back', 'back', 'back']);
    expect(legacy.detail.values[3]).toBe(9);
  });

  it('only describes coin faces for a throw, including in English', () => {
    const numbers = castZhouyi({ question, method: 'numbers', numbers: { a: 3, b: 8 } });
    for (const locale of ['zh-Hans', 'en'] as const) {
      const render = (cast: typeof coins) =>
        renderToStaticMarkup(
          createElement(
            LocaleProvider,
            { initial: locale },
            createElement(ZhouyiResult, { record: { ...zhouyiDraft(cast), id: 'summary' } }),
          ),
        );
      const label = locale === 'en' ? 'Coin faces' : '钱面';
      expect(render(numbers)).not.toContain(label);
      expect(render(numbers)).toContain(locale === 'en' ? 'Two numbers' : '两数');
      expect(render(coins)).toContain(label);
    }
  });
  it('holds manual throws at rest and shortens the two-number sequence', () => {
    const numbers = castZhouyi({ question, method: 'numbers', numbers: { a: 8, b: 4 } });
    const rest = advance(firstThrow)!;
    expect(cueDelay(coins.detail, rest, false, false)).toBeNull();
    expect(cueDelay(coins.detail, rest, false, true)).toBeNull();
    expect(cueDelay(coins.detail, rest, true, true)).toBe(0);
    expect(cueDelay(numbers.detail, firstThrow, true, false)).toBeLessThan(
      cueDelay(coins.detail, firstThrow, true, false)!,
    );
    const markup = renderToStaticMarkup(
      createElement(LineTable, { detail: numbers.detail, step: rest }),
    );
    expect(markup).toContain('上卦');
    expect(markup).not.toContain('data-land');
  });
});

describe('from a single shuffle to the reading', () => {
  it('keeps a manual pick through every skip point, with no replacement or extra randomness', () => {
    const int = vi.fn((n: number) => n - 1);
    const fan = dealFan(true, { int });
    const calls = int.mock.calls.length;
    expect(new Set(fan.map((card) => card.cardId)).size).toBe(9);
    const ready = advanceDeal(deal(fan, false), 3)!;
    expect(dealDelay(ready, 3, false)).toBeNull();
    const first = pickCard(ready, 3, 7);
    expect(pickCard(first, 3, 7)).toBe(first);
    let run: Deal | null = first;
    const phases: string[] = [];
    while (run) {
      const drawn = completePicks(run.picks, 3).map((i) => fan[i]);
      expect(drawn).toEqual([fan[7], fan[0], fan[1]]);
      expect(
        castTarot({ question, spread: 'three', drawn, rng: { int } }).detail.cards.map(
          ({ cardId, upright }) => ({ cardId, upright }),
        ),
      ).toEqual(drawn);
      phases.push(run.phase + run.open);
      run = advanceDeal(run, 3);
    }
    expect(phases).toEqual([
      'choose0',
      'choose0',
      'placed-all0',
      'deal0',
      'turn0',
      'turn1',
      'turn2',
      'turn3',
    ]);
    expect(int).toHaveBeenCalledTimes(calls);
  });
  it('never puts a closed card identity in the rendered face, caption or alt text', () => {
    const hidden = renderToStaticMarkup(createElement(TurningCard, { position: '过去' }));
    expect(hidden).not.toContain('/rws/');
    expect(hidden).not.toContain('愚者');
    expect(hidden).toContain('未翻开');
    const open = renderToStaticMarkup(
      createElement(TurningCard, { position: '过去', face: { cardId: 'major-0', upright: false } }),
    );
    expect(open).toContain('major-0.jpg');
    expect(open).toContain('is-reversed');
    expect(open).toContain('愚者 · 逆位');
  });
  it('holds the whole spread after the last flip, including a manual reveal', () => {
    const opened: Deal = {
      ...deal([{ cardId: 'major-18', upright: false }], false),
      picks: [0],
      phase: 'turn',
      open: 1,
    };
    expect(dealDelay(opened, 1, false)).toBeGreaterThanOrEqual(2200);
    expect(dealDelay(opened, 1, true)).toBe(0);
    expect(advanceDeal(opened, 1)).toBeNull();
  });
  it('replays an upright single without a manual stop, even with motion disabled', () => {
    const fan = dealFan(false, { int: () => 0 });
    expect(fan.every((face) => face.upright)).toBe(true);
    let run: Deal | null = deal(fan.slice(0, 1), true);
    const steps: number[] = [];
    while (run) {
      expect(dealDelay(run, 1, true)).toBe(0);
      steps.push(run.open);
      run = advanceDeal(run, 1);
    }
    expect(steps).toEqual([0, 0, 0, 0, 0, 1]);
  });
  it('restores the stored reading including position and orientation, without exposing it during replay', () => {
    const cast = castTarot({
      question,
      spread: 'three',
      positions: 'situation-advice-outcome',
      drawn: [
        { cardId: 'major-0', upright: true },
        { cardId: 'major-18', upright: false },
        { cardId: 'major-19', upright: true },
      ],
    });
    const record = { ...tarotDraft(cast), id: 't' };
    const onComplete = vi.fn();
    const props = { question, onQuestion: vi.fn(), onCancel: vi.fn(), onComplete };
    expect(importReading(record).detail).toEqual(record.detail);
    expect(() => importReading({ ...record, detail: {} })).toThrow();
    const initial = renderToStaticMarkup(createElement(TarotCast, { ...props, record }));
    expect(initial).not.toContain('愚者');
    expect(initial).not.toContain('major-18');
    expect(initial).toContain('建议');
    const result = renderToStaticMarkup(createElement(TarotResult, { record }));
    expect(result).toContain('建议 · 月亮 · 逆位');
    expect(result).toContain('major-18.jpg');
    const replay = renderToStaticMarkup(
      createElement(ZhouyiCast, { ...props, record: { ...zhouyiDraft(coins), id: 'z' } }),
    );
    expect(replay).not.toContain('当读');
    expect(replay).not.toContain('textarea');
    expect(onComplete).not.toHaveBeenCalled();
  });
});
