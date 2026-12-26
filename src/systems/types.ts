import type { Locale } from '../i18n/locale.ts';
import type { ComponentType, ReactNode } from 'react';

/**
 * What one cast returns to the shell.
 * `question`, `castAt`, and `plainText` come from that same cast.
 * The shell adds `id` when it stores the record.
 */
export interface ReadingDraft {
  locale?: Locale;
  systemId: string;
  question: string;
  /** ISO-8601. The same instant rendered in `timeLabel` and `plainText`. */
  castAt: string;
  title: string;
  methodLabel: string;
  timeLabel: string;
  plainText: string;
  detail: unknown;
}

export interface StoredReading extends ReadingDraft {
  id: string;
}

export interface CastProps {
  /** Animated casts start with true. Complete once before false, or send false alone to abort.
   * Replays must not start or complete a cast. */
  onBusy?: (busy: boolean) => void;
  question: string;
  onQuestion: (value: string) => void;
  onCancel: () => void;
  /** A saved record is supplied only when replaying. */
  record: StoredReading | null;
  onComplete: (draft: ReadingDraft) => void;
}

export interface ResultProps {
  actions?: ReactNode;
  interpretation?: ReactNode;
  record: StoredReading;
}

export type RoomOrnament = 'seal' | 'card';

/**
 * One divinatory system. The shell never inspects `detail`.
 * A system asks its own questions, casts, and renders its own result.
 * It must not invent a fortune.
 */
export interface DivinationSystem {
  id: string;
  name: string;
  summary: string;
  /** Visual cue for this system's room. Palettes live in CSS, keyed by `id`. */
  room?: {
    ornament?: RoomOrnament;
  };
  Cast: ComponentType<CastProps>;
  Result: ComponentType<ResultProps>;
}
