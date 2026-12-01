import { useState } from "react";
import { systemById } from "../systems/registry.ts";
import type { StoredReading } from "../systems/types.ts";

export function History({
  records,
  activeId,
  onOpen,
  onRemove,
  onClear,
}: {
  records: readonly StoredReading[];
  activeId: string | null;
  onOpen: (record: StoredReading) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <aside className="ledger" aria-labelledby="history-heading">
      <div className="result-bar">
        <h2 id="history-heading">本机记录</h2>
        {records.length > 0 ? (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              if (!confirmClear) {
                setConfirmClear(true);
                return;
              }
              setConfirmClear(false);
              onClear();
            }}
          >
            {confirmClear ? "确认清空" : "清空"}
          </button>
        ) : null}
      </div>
      {records.length === 0 ? (
        <p className="empty">记录只留在这台浏览器里，不会送到别处。</p>
      ) : (
        <ul>
          {records.map((item) => {
            const owner = systemById(item.systemId);
            const active = item.id === activeId;
            return (
              <li key={item.id} className={active ? "is-active" : ""}>
                <button
                  type="button"
                  className="history-open"
                  aria-current={active ? "true" : undefined}
                  onClick={() => {
                    setConfirmClear(false);
                    onOpen(item);
                  }}
                >
                  <span>{owner?.name ?? item.systemId}</span>
                  <strong>{item.title}</strong>
                  <span>{item.question}</span>
                  <span>{item.timeLabel}</span>
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => onRemove(item.id)}>
                  删除
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
