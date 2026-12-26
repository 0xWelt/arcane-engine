import { useRef, useState } from 'react';
import { deskCopy } from '../i18n/copy.ts';
import { useLocale } from '../i18n/context.tsx';
import { importReading, MAX_BYTES, replayRecord } from '../lib/record.ts';
import { textFormat } from '../lib/text-format.ts';
import type { StoredReading } from '../systems/types.ts';
import './handoff.css';

export function ReadingActions({ record }: { record: StoredReading }) {
  const locale = useLocale();
  const en = locale === 'en';
  const copy = deskCopy(locale);
  const [include, setInclude] = useState(false);
  const [status, setStatus] = useState<'idle' | 'copying' | 'copied' | 'manual'>('idle');
  const text = textFormat(replayRecord(record, locale, include).plainText);

  async function copyText() {
    setStatus('copying');
    try {
      await navigator.clipboard.writeText(text);
      setStatus('copied');
    } catch {
      setStatus('manual');
    }
  }

  function download() {
    const reading = replayRecord(record, record.locale ?? locale, include);
    const blob = new Blob([JSON.stringify(reading, null, 2) + '\n'], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'arcane-' + record.systemId + '-' + Date.parse(record.castAt) + '.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return (
    <div className="reading-actions">
      <div className="actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={status === 'copying'}
          onClick={copyText}
        >
          {copy.copyResult}
        </button>
        <button type="button" className="btn btn-ghost" onClick={download}>
          {en ? 'Export JSON' : '导出 JSON'}
        </button>
      </div>
      <p>
        {en ? 'Paste into your own AI. No skill needed.' : '粘贴到自己的 AI 即可，无需安装 Skill。'}
      </p>
      {record.question ? (
        <label>
          <input
            type="checkbox"
            checked={include}
            disabled={status === 'copying'}
            onChange={(e) => {
              setInclude(e.target.checked);
              setStatus('idle');
            }}
          />
          {en ? 'Include my question in the copy and export' : '复制和导出时带上我的问题'}
        </label>
      ) : null}
      <span role="status">{status === 'copied' ? copy.copied : ''}</span>
      {status === 'manual' ? (
        <label>
          <span role="alert">{copy.clipboardError}</span>
          <textarea readOnly rows={7} value={text} onFocus={(e) => e.currentTarget.select()} />
        </label>
      ) : null}
    </div>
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
