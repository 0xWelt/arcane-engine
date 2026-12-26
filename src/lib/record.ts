import type { Locale } from '../i18n/locale.ts';
import type { ReadingDraft } from '../systems/types.ts';
import { recordFromView as tarotRecord, type TarotRecord } from '../systems/tarot/cast.ts';
import { presentTarot, type TarotDetail } from '../systems/tarot/present.ts';
import {
  coinThrowFromFaces,
  recordFromView as zhouyiRecord,
  type ZhouyiRecord,
} from '../systems/zhouyi/cast.ts';
import { castFromNumbers } from '../systems/zhouyi/engine.ts';
import { conventionById, presentZhouyi, type ZhouyiDetail } from '../systems/zhouyi/present.ts';

export const MAX_BYTES = 128 * 1024;
export const MAX_QUESTION = 4096;
export type Reading = ZhouyiRecord | TarotRecord;

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error('Invalid reading');
}

// Compare only against the bounded structure generated here. Object order is immaterial.
function same(actual: unknown, expected: unknown): boolean {
  if (actual === expected) return true;
  if (!actual || !expected || typeof actual !== 'object' || typeof expected !== 'object')
    return false;
  return (
    Array.isArray(actual) === Array.isArray(expected) &&
    Object.keys(actual).length === Object.keys(expected).length &&
    Object.entries(expected).every(
      ([key, value]) => Object.hasOwn(actual, key) && same(Reflect.get(actual, key), value),
    )
  );
}

function zhouyi(raw: ZhouyiDetail): ZhouyiDetail {
  const { version, method, conventionId, values, coinFaces, numbers } = raw;
  check(conventionById(conventionId).id === conventionId);
  check(
    Array.isArray(values) && values.length === 6 && values.every((n) => [6, 7, 8, 9].includes(n)),
  );
  if (method === 'numbers') {
    check(numbers && coinFaces === null && same(numbers, { a: numbers.a, b: numbers.b }));
    check(same(values, castFromNumbers(numbers.a, numbers.b).values));
  } else if (method === 'coins' || (method === 'manual' && coinFaces !== null)) {
    check(numbers === null && Array.isArray(coinFaces) && coinFaces.every(Array.isArray));
    coinThrowFromFaces(coinFaces, values);
  } else {
    check(method === 'manual' && coinFaces === null && numbers === null);
  }
  const detail = { version, method, conventionId, values, coinFaces, numbers };
  check(same(raw, detail));
  return detail;
}

function tarot(raw: TarotDetail): TarotDetail {
  const { version, spread, positions, reversalsAllowed, cards } = raw;
  check(typeof reversalsAllowed === 'boolean' && typeof positions === 'string');
  check(Array.isArray(cards) && (cards.length === 1 || cards.length === 3));
  check(new Set(cards.map((card) => card.cardId)).size === cards.length);
  const detail = {
    version,
    spread,
    positions,
    reversalsAllowed,
    cards: cards.map(({ cardId, upright, positionId }) => {
      check(typeof upright === 'boolean' && (upright || reversalsAllowed));
      return { cardId, upright, positionId };
    }),
  };
  check(same(raw, detail));
  // presentTarot checks the catalog, count and each position against the spread.
  return detail;
}

/** Rebuild all prose from the bundled edition. Never pass a missing draw to a cast function. */
export function replayView(record: ReadingDraft, locale: Locale, includeQuestion: boolean) {
  const castAt = new Date(record.castAt);
  const question = includeQuestion ? record.question : '';
  const input = { question, castAt, locale };
  check((record.detail as { version?: unknown })?.version === 1);
  if (record.systemId === 'zhouyi') {
    const detail = zhouyi(record.detail as ZhouyiDetail);
    return { system: 'zhouyi' as const, view: presentZhouyi({ ...input, detail }), detail, castAt };
  }
  check(record.systemId === 'tarot');
  const detail = tarot(record.detail as TarotDetail);
  return { system: 'tarot' as const, view: presentTarot({ ...input, detail }), detail, castAt };
}

export function replayRecord(
  record: ReadingDraft,
  locale: Locale,
  includeQuestion = true,
): Reading {
  const result = replayView(record, locale, includeQuestion);
  return result.system === 'zhouyi'
    ? zhouyiRecord(result.view, result.detail, result.castAt, locale)
    : tarotRecord(result.view, result.detail, result.castAt, locale);
}

export function importReading(value: unknown): Reading {
  check(value && typeof value === 'object');
  const record = value as ReadingDraft & { schemaVersion?: unknown };
  check(typeof record.question === 'string' && record.question.length <= MAX_QUESTION);
  check(
    typeof record.castAt === 'string' && new Date(record.castAt).toISOString() === record.castAt,
  );
  check(record.locale === undefined || record.locale === 'en' || record.locale === 'zh-Hans');
  const locale = record.locale ?? (record.plainText?.startsWith('Please ') ? 'en' : 'zh-Hans');
  const result = replayRecord(record, locale);
  if (record.schemaVersion !== undefined) {
    check(record.schemaVersion === 1 && same(value, JSON.parse(JSON.stringify(result))));
  } else {
    // Legacy compact browser drafts and full CLI records have no schemaVersion.
    check(typeof record.title === 'string' && typeof record.plainText === 'string');
    for (const key of [
      'method',
      'values',
      'numbers',
      'spread',
      'positions',
      'reversalsAllowed',
      'cards',
    ]) {
      if (Object.hasOwn(value, key)) check(same(Reflect.get(value, key), Reflect.get(result, key)));
    }
  }
  return result;
}
