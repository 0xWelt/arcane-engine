import { deskCopy, systemName } from "../i18n/copy.ts";
import { useLocale } from "../i18n/context.tsx";
import type { DivinationSystem, ReadingDraft, StoredReading } from "../systems/types.ts";
import { History } from "./History.tsx";

export function Stage({
  system,
  question,
  onQuestion,
  record,
  history,
  copied,
  copyError,
  onComplete,
  onCopy,
  onOpen,
  onRemove,
  onClear,
}: {
  system: DivinationSystem;
  question: string;
  onQuestion: (value: string) => void;
  record: StoredReading | null;
  history: readonly StoredReading[];
  copied: boolean;
  copyError: string;
  onComplete: (draft: ReadingDraft) => void;
  onCopy: () => void;
  onOpen: (record: StoredReading) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  const locale = useLocale();
  const copy = deskCopy(locale);
  const Result = system.Result;
  const name = systemName(system.id, locale);
  return (
    <main className={`stage stage-${system.id}`}>
      <div className="stage-grid">
        <div className="stage-main">
          <section className="ask" aria-labelledby="ask-heading">
            <div className="ask-head">
              {system.room?.ornament === "seal" ? (
                <span className="seal" aria-hidden="true">
                  易
                </span>
              ) : null}
              {system.room?.ornament === "card" ? (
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
              maxLength={800}
              rows={3}
              placeholder={copy.questionPlaceholder}
              onChange={(event) => onQuestion(event.target.value)}
            />
          </section>

          <section className="ritual" aria-label={name}>
            <system.Cast question={question} record={record} onComplete={onComplete} />
          </section>

          <section className="outcome" id="result" aria-labelledby="result-heading">
            <div className="result-bar">
              <h2 id="result-heading">{copy.result}</h2>
              {record ? (
                <button type="button" className="btn btn-primary" onClick={onCopy}>
                  {copied ? copy.copied : copy.copyResult}
                </button>
              ) : null}
            </div>
            {copyError ? (
              <p className="form-error" role="alert">
                {copyError}
              </p>
            ) : null}
            {record ? <Result record={record} /> : <p className="empty">{copy.emptyResult}</p>}
          </section>
        </div>
        <History
          records={history}
          activeId={record?.id ?? null}
          onOpen={onOpen}
          onRemove={onRemove}
          onClear={onClear}
        />
      </div>
    </main>
  );
}
