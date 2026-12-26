import { useLayoutEffect, useRef, useState } from 'react';
import { deskCopy } from '../i18n/copy.ts';
import { useLocale } from '../i18n/context.tsx';
import { importReading, MAX_BYTES, replayRecord } from '../lib/record.ts';
import { readingCopy } from '../i18n/replay.ts';
import type { StoredReading } from '../systems/types.ts';
import { Icon, ToolPanel } from './ToolPanel.tsx';
import './handoff.css';

type Props = {
  record: StoredReading;
  linked: boolean;
  onNew: () => void;
  onReplay: () => void;
};

export function ReadingActions({ record, linked, onNew, onReplay }: Props) {
  const locale = useLocale();
  const en = locale === 'en';
  const copy = deskCopy(locale);
  const [feedback, setFeedback] = useState('');
  const [manual, setManual] = useState<{ text: string; include: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  // Keep the share targets under the user's pointer and keyboard focus until dismissal.
  const [linkedAtOpen, setLinkedAtOpen] = useState<boolean | null>(null);
  const copyInMenu = linkedAtOpen ?? linked;
  const alive = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      window.clearTimeout(timer.current);
    };
  }, []);

  function notify(message: string) {
    window.clearTimeout(timer.current);
    setFeedback(message);
    timer.current = window.setTimeout(() => setFeedback(''), 2800);
  }

  async function copyText(include: boolean) {
    const text = readingCopy(record, locale, include);
    setBusy(true);
    setFeedback('');
    try {
      await navigator.clipboard.writeText(text);
      if (alive.current)
        notify(
          include
            ? en
              ? 'Copied with your question'
              : '已复制 · 含问题'
            : en
              ? 'Copied without your question'
              : '已复制 · 不含问题',
        );
    } catch {
      if (alive.current) setManual({ text, include });
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  function download(include: boolean) {
    const reading = replayRecord(record, record.locale ?? locale, include);
    const blob = new Blob([JSON.stringify(reading, null, 2) + '\n'], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'arcane-' + record.systemId + '-' + Date.parse(record.castAt) + '.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  const anonymous = en ? 'Without question' : '不含问题';
  const included = en ? 'With question' : '含问题';
  return (
    <div className="reading-actions">
      <button type="button" className="ask-again" onClick={onNew}>
        <Icon name="back" />
        {en ? 'New question' : '再问一事'}
      </button>
      {!copyInMenu && (
        <button
          type="button"
          className="quick-copy"
          title={anonymous}
          aria-description={anonymous}
          disabled={busy}
          onClick={() => void copyText(false)}
        >
          <Icon name="copy" />
          {copy.copyResult}
        </button>
      )}
      <ToolPanel
        className="more"
        onExpanded={(open) => setLinkedAtOpen(open ? linked : null)}
        label={en ? 'More actions' : '更多操作'}
        trigger={<Icon name="more" />}
      >
        {(close) => (
          <>
            <button
              className="action-item"
              type="button"
              data-entry
              onClick={() => {
                close();
                onReplay();
              }}
            >
              <Icon name="replay" />
              {en ? 'Replay' : '重温仪式'}
            </button>
            {copyInMenu && (
              <button
                className="action-item"
                type="button"
                disabled={busy}
                onClick={() => {
                  close();
                  void copyText(false);
                }}
              >
                <Icon name="copy" />
                {copy.copyResult} · {anonymous}
              </button>
            )}
            {record.question && (
              <button
                className="action-item"
                type="button"
                disabled={busy}
                onClick={() => {
                  close();
                  void copyText(true);
                }}
              >
                <Icon name="copy" />
                {en ? 'Copy with my question' : '复制给 AI · 含问题'}
              </button>
            )}
            <hr />
            <button
              className="action-item"
              type="button"
              onClick={() => {
                close();
                download(false);
              }}
            >
              <Icon name="export" />
              {en ? 'Export JSON' : '导出 JSON'} · {anonymous}
            </button>
            {record.question && (
              <button
                className="action-item"
                type="button"
                onClick={() => {
                  close();
                  download(true);
                }}
              >
                <Icon name="export" />
                {en ? 'Export JSON' : '导出 JSON'} · {included}
              </button>
            )}
          </>
        )}
      </ToolPanel>
      <span className="copy-feedback" role="status">
        {feedback && (
          <>
            <Icon name="check" />
            {feedback}
          </>
        )}
      </span>
      {manual && (
        <ManualCopy
          text={manual.text}
          label={manual.include ? included : anonymous}
          onClose={() => setManual(null)}
        />
      )}
    </div>
  );
}

function ManualCopy({
  text,
  label,
  onClose,
}: {
  text: string;
  label: string;
  onClose: () => void;
}) {
  const locale = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    const field = modal.querySelector('textarea')!;
    field.focus();
    field.select();
    return () => modal.close();
  }, []);
  return (
    <dialog
      className="copy-manual"
      ref={ref}
      aria-labelledby="manual-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
          e.preventDefault();
          onClose();
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="tool-content">
        <header>
          <h2 id="manual-title">
            {locale === 'en' ? 'Manual copy' : '手动复制'} · {label}
          </h2>
          <button
            type="button"
            className="dismiss"
            aria-label={locale === 'en' ? 'Close' : '关闭'}
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </header>
        <label>
          {deskCopy(locale).clipboardError}
          <textarea readOnly rows={8} value={text} onFocus={(e) => e.currentTarget.select()} />
        </label>
      </div>
    </dialog>
  );
}

export function ImportReading({ onImport }: { onImport: (record: StoredReading) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const en = useLocale() === 'en';
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function read(file: File) {
    setFailed(false);
    setBusy(true);
    try {
      if (file.size > MAX_BYTES) throw new Error();
      const reading = importReading(
        JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())),
      );
      if (input.current && input.current.closest('dialog')?.open !== false)
        onImport({ ...reading, id: crypto.randomUUID() });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="import-reading">
      <button
        type="button"
        className="btn btn-ghost"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {en ? 'Import JSON' : '导入 JSON'}
      </button>
      <input
        hidden
        aria-label={en ? 'Reading file' : '记录文件'}
        ref={input}
        type="file"
        accept=".json,application/json"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void read(file);
        }}
      />
      {failed ? (
        <p className="form-error" role="alert">
          {en
            ? 'Cannot open this record. Choose a valid Arcane JSON file up to 128 KiB.'
            : '无法打开记录。请选择有效的引擎 JSON 文件，最大 128 KiB。'}
        </p>
      ) : null}
    </div>
  );
}
