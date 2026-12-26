import { useEffect, useState, useRef } from 'react';
import { deskCopy, systemName } from '../i18n/copy.ts';
import { useLocale } from '../i18n/context.tsx';
import type { DivinationSystem, ReadingDraft, StoredReading } from '../systems/types.ts';
import { ReadingActions } from './ReadingActions.tsx';
import type { AgentState, AgentLink } from './agent.ts';
import { Interpretation } from './AgentPanel.tsx';
import { History } from './History.tsx';

export function Stage({
  system,
  question,
  onQuestion,
  record,
  history,
  agent,
  link,
  onImport,
  onComplete,
  onOpen,
  onRemove,
  onClear,
}: {
  system: DivinationSystem;
  question: string;
  onQuestion: (value: string) => void;
  record: StoredReading | null;
  history?: readonly StoredReading[];
  agent: AgentState;
  link: AgentLink;
  onImport?: (record: StoredReading) => void;
  onComplete: (draft: ReadingDraft, ticket: AgentState) => void;
  onOpen?: (record: StoredReading) => void;
  onRemove?: (id: string) => void;
  onClear?: () => void;
}) {
  const locale = useLocale();
  const copy = deskCopy(locale);
  const [busy, setBusy] = useState(false);
  const attempt = useRef<AgentState | null>(null);
  useEffect(
    () => () => {
      if (attempt.current) link.abortCast(attempt.current);
    },
    [link],
  );
  function onBusy(next: boolean) {
    if (next) attempt.current ??= agent;
    else if (attempt.current) {
      link.abortCast(attempt.current);
      attempt.current = null;
    }
    setBusy(next);
  }
  function complete(draft: ReadingDraft) {
    // Instant number casts need no busy interval. Animated casts use their start-time ticket.
    const ticket = attempt.current ?? agent;
    attempt.current = null;
    onComplete(draft, ticket);
  }
  const Result = system.Result;
  const name = systemName(system.id, locale);
  return (
    <main className={`stage stage-${system.id}`}>
      <div className="stage-grid">
        <div className="stage-main">
          <section className="ask" aria-labelledby="ask-heading">
            <div className="ask-head">
              {system.room?.ornament === 'seal' ? (
                <span className="seal" aria-hidden="true">
                  易
                </span>
              ) : null}
              {system.room?.ornament === 'card' ? (
                <span className="card-mark" aria-hidden="true">
                  牌
                </span>
              ) : null}
              <div>
                <p className="kicker">{name}</p>
                <h1 id="ask-heading">{copy.question}</h1>
              </div>
            </div>
            <label className="question-label" htmlFor="question">
              {copy.oneMatter}
            </label>
            <textarea
              id="question"
              value={question}
              readOnly={busy}
              maxLength={800}
              rows={3}
              placeholder={copy.questionPlaceholder}
              onChange={(event) => onQuestion(event.target.value)}
            />
          </section>
          <section className="ritual" aria-label={name}>
            <system.Cast
              onBusy={onBusy}
              question={question}
              record={record}
              onComplete={complete}
            />
          </section>
          <section className="outcome" id="result" aria-labelledby="result-heading">
            <div className="result-bar">
              <h2 id="result-heading" tabIndex={-1}>
                {copy.result}
              </h2>
            </div>
            {record && <ReadingActions key={record.id + locale} record={record} />}
            {record && <Interpretation state={agent} id={record.id} />}
            {record ? <Result record={record} /> : <p className="empty">{copy.emptyResult}</p>}
          </section>
        </div>
        {history && onOpen && onRemove && onClear && (
          <History
            busy={busy}
            onImport={onImport}
            records={history}
            activeId={record?.id ?? null}
            onOpen={onOpen}
            onRemove={onRemove}
            onClear={onClear}
          />
        )}
      </div>
    </main>
  );
}
