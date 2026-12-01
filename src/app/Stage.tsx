import { textFormat } from "../lib/text-format.ts";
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
  const Result = system.Result;
  const exportText = record ? textFormat(record.plainText) : "";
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
                <p className="kicker">{system.name}</p>
                <h1 id="ask-heading">所问</h1>
              </div>
            </div>
            <label className="question-label" htmlFor="question">
              一次只记一件事
            </label>
            <textarea
              id="question"
              value={question}
              maxLength={800}
              rows={3}
              placeholder="把要问的事写在这里"
              onChange={(event) => onQuestion(event.target.value)}
            />
          </section>

          <section className="ritual" aria-label={system.name}>
            <system.Cast question={question} onComplete={onComplete} />
          </section>

          <section className="outcome" id="result" aria-labelledby="result-heading">
            <div className="result-bar">
              <h2 id="result-heading">结果</h2>
              {record ? (
                <button type="button" className="btn btn-primary" onClick={onCopy}>
                  {copied ? "已复制" : "复制结果"}
                </button>
              ) : null}
            </div>
            {copyError ? (
              <p className="form-error" role="alert">
                {copyError}
              </p>
            ) : null}
            {record ? (
              <>
                <Result record={record} />
                <div className="export-block">
                  <label htmlFor="export-text">可粘贴的记录</label>
                  <p className="fine">
                    与命令行 --format text 相同，含所问与这次起算。把这段交给
                    agent，或自己按原文阅读。
                  </p>
                  <textarea
                    id="export-text"
                    className="copy-fallback"
                    readOnly
                    value={exportText}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                </div>
              </>
            ) : (
              <p className="empty">起卦或抽牌之后，图象和当读的文本会出现在这里。</p>
            )}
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
