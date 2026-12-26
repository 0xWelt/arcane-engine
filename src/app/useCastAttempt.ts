import { useLayoutEffect, useRef } from 'react';
import { useLocale } from '../i18n/context.tsx';
import type { Locale } from '../i18n/locale.ts';
import type { CastProps, ReadingDraft } from '../systems/types.ts';

type Attempt = Pick<CastProps, 'question' | 'onBusy' | 'onComplete'> & { locale: Locale };

/** Pin both callbacks at the gesture, before any redraw or change of pairing. */
export function useCastAttempt({ record, question, onComplete, onBusy, onCancel }: CastProps) {
  const locale = useLocale();
  const active = useRef<Attempt | null>(null);

  function abort() {
    const attempt = active.current;
    active.current = null;
    attempt?.onBusy?.(false);
  }

  // No subscription to live props. An unmount releases only an unfinished fresh cast.
  useLayoutEffect(() => abort, []);

  function begin(prepare: () => void) {
    if (record || active.current) return;
    active.current = { question, locale, onComplete, onBusy };
    try {
      onBusy?.(true);
      prepare();
    } catch (error) {
      abort();
      throw error;
    }
  }

  function finish(build: (question: string, locale: Locale) => ReadingDraft) {
    if (record) return onCancel();
    const attempt = active.current;
    if (!attempt) return;
    active.current = null;
    try {
      attempt.onComplete(build(attempt.question, attempt.locale));
    } finally {
      attempt.onBusy?.(false);
    }
  }
  return { begin, abort, finish };
}
