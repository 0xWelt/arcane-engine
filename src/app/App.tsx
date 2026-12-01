import { useMemo, useState } from "react";
import { productLine, productName, productTagline } from "../branding.ts";
import { loadHistory, saveHistory } from "../lib/storage.ts";
import { systemById, systems } from "../systems/registry.ts";
import type { ReadingDraft, StoredReading } from "../systems/types.ts";

function Shown({ record }: { record: StoredReading }) {
  const Result = systemById(record.systemId)?.Result;
  if (!Result) return <pre className="plain-fallback">{record.plainText}</pre>;
  return <Result record={record} />;
}

export function App() {
  const [question, setQuestion] = useState("");
  const [systemId, setSystemId] = useState(systems[0]?.id ?? "");
  const [record, setRecord] = useState<StoredReading | null>(null);
  const [history, setHistory] = useState<StoredReading[]>(() => loadHistory());
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const system = useMemo(() => systemById(systemId) ?? systems[0], [systemId]);

  function onComplete(draft: ReadingDraft) {
    const next: StoredReading = {
      ...draft,
      id: crypto.randomUUID(),
      question: question.trim(),
      castAt: new Date().toISOString(),
    };
    setRecord(next);
    setHistory((current) => saveHistory([next, ...current]));
    setCopied(false);
    setCopyError("");
    requestAnimationFrame(() => {
      document.getElementById("result")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  async function copyRecord() {
    if (!record) return;
    try {
      await navigator.clipboard.writeText(record.plainText);
      setCopied(true);
      setCopyError("");
    } catch {
      setCopied(false);
      setCopyError("没能写入剪贴板。结果仍在下面，可以手动选取。");
    }
  }

  function removeRecord(id: string) {
    const next = history.filter((item) => item.id !== id);
    setHistory(saveHistory(next));
    if (record?.id === id) setRecord(null);
  }

  return (
    <div className="shell">
      <header className="masthead">
        <img
          className="mark-img"
          src="/logo.png"
          alt=""
          width={64}
          height={64}
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
        <div>
          <p className="mark">{productName}</p>
          <p className="tag">{productTagline}</p>
          <p className="line">{productLine}</p>
        </div>
      </header>

      <div className="layout">
        <main>
          <section className="panel" aria-labelledby="ask-heading">
            <h1 id="ask-heading">所问</h1>
            <label className="question-label" htmlFor="question">
              一次只记一件事
            </label>
            <textarea
              id="question"
              value={question}
              maxLength={800}
              rows={3}
              placeholder="把要问的事写在这里"
              onChange={(event) => setQuestion(event.target.value)}
            />
          </section>

          <section className="panel" aria-labelledby="system-heading">
            <h2 id="system-heading">体系</h2>
            <div className="system-list">
              {systems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={item.id === system?.id ? "system-card is-selected" : "system-card"}
                  aria-pressed={item.id === system?.id}
                  onClick={() => setSystemId(item.id)}
                >
                  <span>{item.name}</span>
                  <span>{item.summary}</span>
                </button>
              ))}
            </div>
            {system ? <system.Cast question={question} onComplete={onComplete} /> : null}
          </section>

          <section className="panel" id="result" aria-labelledby="result-heading">
            <div className="result-bar">
              <h2 id="result-heading">结果</h2>
              {record ? (
                <button type="button" className="btn btn-primary" onClick={() => void copyRecord()}>
                  {copied ? "已复制" : "复制结果"}
                </button>
              ) : null}
            </div>
            {copyError ? (
              <p className="form-error" role="alert">
                {copyError}
              </p>
            ) : null}
            {record && systemById(record.systemId) ? (
              <>
                <Shown record={record} />
                {copyError ? (
                  <textarea className="copy-fallback" readOnly value={record.plainText} />
                ) : null}
              </>
            ) : (
              <p className="empty">起卦或抽牌之后，图象和当读的文本会出现在这里。</p>
            )}
          </section>
        </main>

        <aside className="panel history" aria-labelledby="history-heading">
          <div className="result-bar">
            <h2 id="history-heading">本机记录</h2>
            {history.length > 0 ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  if (!confirmClear) {
                    setConfirmClear(true);
                    return;
                  }
                  setHistory(saveHistory([]));
                  setRecord(null);
                  setConfirmClear(false);
                }}
              >
                {confirmClear ? "确认清空" : "清空"}
              </button>
            ) : null}
          </div>
          {history.length === 0 ? (
            <p className="empty">记录只留在这台浏览器里，不会送到别处。</p>
          ) : (
            <ul>
              {history.map((item) => {
                const owner = systemById(item.systemId);
                return (
                  <li key={item.id}>
                    <button type="button" className="history-open" onClick={() => setRecord(item)}>
                      <span>{owner?.name ?? item.systemId}</span>
                      <strong>{item.title}</strong>
                      <span>{item.question}</span>
                      <span>{item.timeLabel}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => removeRecord(item.id)}
                    >
                      删除
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
