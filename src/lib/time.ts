import type { Locale } from '../i18n/locale.ts';

/** Format a timestamp in Asia/Shanghai, labeled 北京时间 or Beijing time. */
export function formatShanghai(date: Date, locale: Locale = 'zh-Hans'): string {
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  const zone = locale === 'en' ? 'Beijing time' : '北京时间';
  return `${pick('year')}-${pick('month')}-${pick('day')} ${pick('hour')}:${pick('minute')}:${pick('second')}（${zone}）`;
}
