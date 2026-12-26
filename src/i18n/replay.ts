import { replayRecord, replayView } from '../lib/record.ts';
import { formatShanghai } from '../lib/time.ts';
import { textFormat } from '../lib/text-format.ts';
import { tarotCopy } from '../systems/tarot/present.ts';
import { zhouyiCopy } from '../systems/zhouyi/present.ts';
import type { StoredReading } from '../systems/types.ts';
import type { Locale } from './locale.ts';

/** Stored readings are validated on load or import. */
export function replayTitle(record: StoredReading, locale: Locale): string {
  return record.locale === locale ? record.title : replayRecord(record, locale).title;
}

export function replayTime(record: StoredReading, locale: Locale): string {
  const label =
    record.locale === locale ? record.timeLabel : formatShanghai(new Date(record.castAt), locale);
  return displayTime(label, locale);
}

/** Keep the exact v1 timestamp in records and format only the visible suffix. */
export function displayTime(label: string, locale: Locale): string {
  return locale === 'en' ? label.replace(/（Beijing time）$/, ' (Beijing time)') : label;
}

/** The clipboard follows the desk. Never rewrite the v1 text used to validate an export. */
export function readingCopy(record: StoredReading, locale: Locale): string {
  const result = replayView(record, locale, true);
  const timeLabel = displayTime(result.view.timeLabel, locale);
  const guidance =
    locale === 'en'
      ? 'Use natural English and base your interpretation on this reading. Keep essential names and terms. Do not reproduce long passages from sources in other languages.'
      : '请用自然的简体中文解读，以本局资料为依据。保留必要的专名，引用请简短，' +
        (result.system === 'tarot' ? '不要整段照抄英文牌义。' : '不要整段照抄经文。');
  const focus = !record.question.trim()
    ? ''
    : locale === 'en'
      ? result.system === 'tarot'
        ? 'Answer the specific question. Relate each card, its position and orientation to the situation asked about.'
        : 'Answer the specific question. Explain how the selected hexagram or line texts apply to the decision and its conditions.'
      : result.system === 'tarot'
        ? '请直接回答所问，结合每张牌的位置和正逆位，说明它对具体处境有何启示。'
        : '请直接回答所问，结合本卦、变爻和所选主辅辞，说明具体取舍与条件。';
  const text =
    result.system === 'zhouyi'
      ? zhouyiCopy({ ...result.view, timeLabel }, locale)
      : tarotCopy({ ...result.view, timeLabel }, locale);
  return textFormat([guidance, focus, text].filter(Boolean).join('\n'));
}
