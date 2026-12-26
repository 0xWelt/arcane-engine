import { historyDamaged } from '../lib/storage.ts';
import { ImportReading } from './ReadingActions.tsx';
import { useEffect, useRef, useState } from 'react';
import { deskCopy, systemName } from '../i18n/copy.ts';
import { useLocale } from '../i18n/context.tsx';
import { replayTime, replayTitle } from '../i18n/replay.ts';
import type { StoredReading } from '../systems/types.ts';

export function History({
  records,
  activeId,
  onImport,
  deletionFailed,
  onOpen,
  onRemove,
  onClear,
  onClose,
}: {
  records: readonly StoredReading[];
  activeId: string | null;
  onImport: (record: StoredReading) => void;
  deletionFailed: boolean;
  onOpen: (record: StoredReading) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const locale = useLocale();
  const copy = deskCopy(locale);
  const [confirmClear, setConfirmClear] = useState(false);

  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    ref.current?.querySelector<HTMLButtonElement>('.close')?.focus();
  }, []);
  return (
    <dialog
      className="ledger"
      ref={ref}
      aria-labelledby="history-heading"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) ref.current?.close();
      }}
    >
      <div className="ledger-pages">
        <div className="result-bar">
          <h2 id="history-heading">
            {copy.history} <small>{records.length}</small>
          </h2>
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
          <button
            className="close"
            aria-label={locale === 'en' ? 'Close' : '关闭'}
            onClick={() => ref.current?.close()}
          >
            ×
          </button>
        </div>
        <ImportReading onImport={onImport} />
        {deletionFailed && (
          <p className="form-error" role="alert">
            {locale === 'en'
              ? 'Could not confirm deletion. Back up your results and reload.'
              : '未确认删除，记录可能仍在本机。请先备份再刷新。'}
          </p>
        )}
        {records.length === 0 ? (
          <p className="empty">{copy.historyEmpty}</p>
        ) : (
          <ul>
            {records.map((item, index) => {
              const active = item.id === activeId;
              const title = replayTitle(item, locale);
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
                    <strong>{title}</strong>
                    <span>{item.question}</span>
                    <span>{replayTime(item, locale)}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    aria-label={[copy.remove, index + 1, title, item.question]
                      .filter(Boolean)
                      .join(' · ')}
                    onClick={() => {
                      setConfirmClear(false);
                      onRemove(item.id);
                    }}
                  >
                    {copy.remove}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </dialog>
  );
}
