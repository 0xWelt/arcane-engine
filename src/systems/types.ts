import type { ComponentType } from "react";

/** What the shell stores. Systems fill everything except id and castAt. */
export interface ReadingDraft {
  systemId: string;
  title: string;
  methodLabel: string;
  timeLabel: string;
  plainText: string;
  detail: unknown;
}

export interface StoredReading extends ReadingDraft {
  id: string;
  question: string;
  /** ISO-8601. */
  castAt: string;
}

export interface CastProps {
  question: string;
  onComplete: (draft: ReadingDraft) => void;
}

export interface ResultProps {
  record: StoredReading;
}

/**
 * One divinatory system. The shell never inspects `detail`.
 * A system asks its own questions, casts, and renders its own result.
 * It must not invent a fortune.
 */
export interface DivinationSystem {
  id: string;
  name: string;
  summary: string;
  Cast: ComponentType<CastProps>;
  Result: ComponentType<ResultProps>;
}
