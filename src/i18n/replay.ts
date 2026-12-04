import type { Locale } from './locale.ts';
import { presentTarot, type TarotDetail } from '../systems/tarot/present.ts';
import type { StoredReading } from '../systems/types.ts';
import { presentZhouyi, type ZhouyiDetail } from '../systems/zhouyi/present.ts';

function isZhouyi(value: unknown): value is ZhouyiDetail {
  if (!value || typeof value !== 'object') return false;
  const detail = value as Partial<ZhouyiDetail>;
  return detail.version === 1 && Array.isArray(detail.values) && detail.values.length === 6;
}

function isTarot(value: unknown): value is TarotDetail {
  if (!value || typeof value !== 'object') return false;
  const detail = value as Partial<TarotDetail>;
  return detail.version === 1 && Array.isArray(detail.cards) && detail.cards.length > 0;
}

function replay(
  record: StoredReading,
  locale: Locale,
): { title: string; plainText: string; timeLabel: string } | null {
  if (record.systemId === 'zhouyi' && isZhouyi(record.detail)) {
    const view = presentZhouyi({
      question: record.question,
      castAt: new Date(record.castAt),
      detail: record.detail,
      locale,
    });
    return { title: view.title, plainText: view.plainText, timeLabel: view.timeLabel };
  }
  if (record.systemId === 'tarot' && isTarot(record.detail)) {
    const view = presentTarot({
      question: record.question,
      castAt: new Date(record.castAt),
      detail: record.detail,
      locale,
    });
    return { title: view.title, plainText: view.plainText, timeLabel: view.timeLabel };
  }
  return null;
}

export function replayTitle(record: StoredReading, locale: Locale): string {
  return replay(record, locale)?.title ?? record.title;
}

export function replayPlainText(record: StoredReading, locale: Locale): string {
  return replay(record, locale)?.plainText ?? record.plainText;
}

export function replayTime(record: StoredReading, locale: Locale): string {
  return replay(record, locale)?.timeLabel ?? record.timeLabel;
}
