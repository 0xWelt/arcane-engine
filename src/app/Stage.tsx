import { useLayoutEffect, useRef, useState } from 'react';
import { deskCopy, systemName } from '../i18n/copy.ts';
import { useLocale } from '../i18n/context.tsx';
import type { AgentLink, AgentState } from './agent.ts';
import { Interpretation } from './AgentPanel.tsx';
import { ReadingActions } from './ReadingActions.tsx';
import type { DivinationSystem, ReadingDraft, StoredReading } from '../systems/types.ts';

export function Stage({
  system,
  question,
  onQuestion,
  record,
  agent,
  link,
  onComplete,
  onBusy,
  onNew,
}: {
  system: DivinationSystem;
  question: string;
  onQuestion: (value: string) => void;
  record: StoredReading | null;
  agent: AgentState;
  link: AgentLink;
  onComplete: (draft: ReadingDraft, ticket: AgentState) => void;
  onBusy?: (busy: boolean) => void;
  onNew: () => void;
}) {
  const locale = useLocale();
  const copy = deskCopy(locale);
  const en = locale === 'en';
  const [active, setActive] = useState<{ question: string; generation?: symbol } | null>(null);
  const [replaying, setReplaying] = useState<StoredReading | null>(null);
  const replay = record !== null && record === replaying;
  const result = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (record && !replay) result.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [record, replay]);

  const attempt = useRef<AgentState | null>(null);
  function markBusy(busy: boolean) {
    if (busy) {
      attempt.current = link.snapshot();
    } else if (attempt.current) {
      link.abortCast(attempt.current);
      attempt.current = null;
    }
    setActive(busy ? { question, generation: attempt.current?.generation } : null);
    onBusy?.(busy);
  }

  function complete(draft: ReadingDraft) {
    const ticket = attempt.current;
    if (!ticket) return;
    attempt.current = null;
    onComplete(draft, ticket);
  }

  function cancel() {
    setReplaying(null);
  }

  return (
    <main className={`stage stage-${system.id}`}>
      {record && !replay ? (
        <section
          className="outcome"
          id="result"
          ref={result}
          tabIndex={-1}
          aria-label={copy.result}
        >
          <system.Result
            record={record}
            actions={
              <ReadingActions
                key={record.id + locale}
                record={record}
                onNew={onNew}
                onReplay={() => setReplaying(record)}
                linked={
                  agent.recordId === record.id &&
                  !['failed', 'uncertain', 'unclaimed'].includes(agent.phase)
                }
              />
            }
            interpretation={<Interpretation state={agent} id={record.id} link={link} />}
          />
        </section>
      ) : (
        <section className="ritual" aria-label={systemName(system.id, locale)}>
          {!record &&
            agent.generation &&
            !agent.recordId &&
            (!active || active.generation === agent.generation) &&
            (agent.phase === 'failed' || agent.phase === 'checking') && (
              <div className="linked-note" role="status">
                {agent.phase === 'checking' ? (
                  en ? (
                    'Checking the connection…'
                  ) : (
                    '正在检查连接…'
                  )
                ) : (
                  <>
                    {en ? 'Agent connection interrupted.' : 'Agent 连接中断。'}
                    <button type="button" onClick={() => link.retry()}>
                      {en ? 'Retry' : '重试'}
                    </button>
                  </>
                )}
              </div>
            )}
          <system.Cast
            question={record?.question ?? active?.question ?? question}
            onQuestion={onQuestion}
            record={record}
            onBusy={record ? undefined : markBusy}
            onComplete={record ? cancel : complete}
            onCancel={cancel}
          />
        </section>
      )}
    </main>
  );
}
