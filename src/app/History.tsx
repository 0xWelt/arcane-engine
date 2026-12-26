import { historyDamaged } from '../lib/storage.ts';
import { ImportReading } from './ReadingActions.tsx';
import { useState } from 'react';
import { deskCopy, systemName } from '../i18n/copy.ts';
import { useLocale } from '../i18n/context.tsx';
import { replayTime, replayTitle } from '../i18n/replay.ts';
import type { StoredReading } from '../systems/types.ts';

export function History({
  busy,
  records,
  activeId,
  onOpen,
  onImport,
  onRemove,
  onClear,
}: {
  busy?: boolean;
  records: readonly StoredReading[];
  activeId: string | null;
  onImport?: (record: StoredReading) => void;
  onOpen: (record: StoredReading) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  const locale = useLocale();
  const copy = deskCopy(locale);
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <aside inert={busy} aria-busy={busy} className="ledger" aria-labelledby="history-heading">
      <div className="result-bar">
        <h2 id="history-heading">{copy.history}</h2>
        {records.length > 0 || historyDamaged() ? (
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
            {confirmClear && historyDamaged()
              ? locale === 'en'
                ? 'Delete all including unreadable records?'
                : '确认连同损坏记录全部删除？'
              : confirmClear
                ? copy.confirmClear
                : copy.clear}
          </button>
        ) : null}
      </div>
      {onImport ? <ImportReading onImport={onImport} /> : null}
      {records.length === 0 ? (
        <p className="empty">{copy.historyEmpty}</p>
      ) : (
        <ul>
          {records.map((item) => {
            const active = item.id === activeId;
            return (
              <li key={item.id} className={active ? 'is-active' : ''}>
                <button
                  type="button"
                  className="history-open"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => {
                    setConfirmClear(false);
                    onOpen(item);
                  }}
                >
                  <span>{systemName(item.systemId, locale)}</span>
                  <strong>{replayTitle(item, locale)}</strong>
                  <span>{item.question}</span>
                  <span>{replayTime(item, locale)}</span>
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => onRemove(item.id)}>
                  {copy.remove}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
