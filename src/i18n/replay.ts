import { replayRecord } from '../lib/record.ts';
import type { StoredReading } from '../systems/types.ts';
import type { Locale } from './locale.ts';

/** Stored readings are validated on load or import. */
export function replayTitle(record: StoredReading, locale: Locale): string {
  return record.locale === locale ? record.title : replayRecord(record, locale).title;
}

export function replayTime(record: StoredReading, locale: Locale): string {
  return record.locale === locale ? record.timeLabel : replayRecord(record, locale).timeLabel;
}
