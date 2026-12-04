import { useEffect, useMemo, useRef, useState } from 'react';
import { productName } from '../branding.ts';
import { deskCopy, systemName } from '../i18n/copy.ts';
import { applyLocaleToDocument, useLocale } from '../i18n/context.tsx';
import { replayPlainText } from '../i18n/replay.ts';
import { loadHistory, saveHistory } from '../lib/storage.ts';
import { textFormat } from '../lib/text-format.ts';
import { systemById } from '../systems/registry.ts';
import type { ReadingDraft, StoredReading } from '../systems/types.ts';
import { Foyer } from './Foyer.tsx';
import { parseRoute, stageName, appHref } from './route.ts';
import { Stage } from './Stage.tsx';
import {
  applyColorScheme,
  loadColorScheme,
  saveColorScheme,
  type ColorSchemeChoice,
} from './theme.ts';
import { TopBar } from './TopBar.tsx';

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function applyStage(route: ReturnType<typeof parseRoute>): void {
  document.documentElement.dataset.stage = stageName(route);
}

export function App() {
  const base = import.meta.env.BASE_URL;
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [choice, setChoiceState] = useState<ColorSchemeChoice>(() => loadColorScheme());
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<StoredReading[]>(() => loadHistory());
  const [shown, setShown] = useState<Record<string, StoredReading | null>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyError, setCopyError] = useState('');
  const [washing, setWashing] = useState(false);
  const pendingScroll = useRef<string | null>(null);
  const washTimers = useRef<number[]>([]);

  const locale = useLocale();
  const copy = deskCopy(locale);
  const route = useMemo(() => parseRoute(pathname, base), [pathname, base]);
  const routeKey = route.kind === 'system' ? route.id : route.kind;
  const system = route.kind === 'system' ? systemById(route.id) : undefined;
  const record = system ? (shown[system.id] ?? null) : null;

  useEffect(() => {
    const onPop = () => {
      const nextPath = window.location.pathname;
      applyStage(parseRoute(nextPath, base));
      setPathname(nextPath);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [base]);

  useEffect(() => {
    applyStage(route);
    const stage = route.kind === 'system' ? systemName(route.id, locale) : undefined;
    const title = stage ? `${stage} · ${productName(locale)}` : productName(locale);
    applyLocaleToDocument(locale, title);
  }, [route, locale]);

  useEffect(() => {
    applyColorScheme(choice, document.documentElement);
  }, [choice]);

  useEffect(() => {
    if (!record || pendingScroll.current !== record.id) return;
    pendingScroll.current = null;
    const target = document.getElementById('tarot-desk') ?? document.getElementById('result');
    target?.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
  }, [record]);

  function navigate(target: string) {
    const next = appHref(target, base);
    if (next !== window.location.pathname) window.history.pushState(null, '', next);
    const nextRoute = parseRoute(window.location.pathname, base);
    applyStage(nextRoute);
    setPathname(window.location.pathname);
    setCopyError('');
  }

  function setChoice(next: ColorSchemeChoice) {
    saveColorScheme(next);
    const apply = () => {
      applyColorScheme(next, document.documentElement);
      setChoiceState(next);
    };
    if (prefersReducedMotion()) {
      apply();
      return;
    }
    for (const timer of washTimers.current) window.clearTimeout(timer);
    setWashing(false);
    window.requestAnimationFrame(() => {
      setWashing(true);
      washTimers.current = [
        window.setTimeout(apply, 210),
        window.setTimeout(() => setWashing(false), 740),
      ];
    });
  }

  function onComplete(draft: ReadingDraft) {
    const next: StoredReading = {
      ...draft,
      id: crypto.randomUUID(),
    };
    pendingScroll.current = next.id;
    setShown((current) => ({ ...current, [draft.systemId]: next }));
    setHistory((current) => saveHistory([next, ...current]));
    setCopiedId(null);
    setCopyError('');
  }

  function openRecord(item: StoredReading) {
    pendingScroll.current = item.id;
    setQuestion(item.question);
    setShown((current) => ({ ...current, [item.systemId]: item }));
    setCopiedId(null);
    setCopyError('');
    navigate(item.systemId);
  }

  function removeRecord(id: string) {
    setHistory((current) => saveHistory(current.filter((item) => item.id !== id)));
    setShown((current) => {
      const next = { ...current };
      for (const key of Object.keys(next)) {
        if (next[key]?.id === id) next[key] = null;
      }
      return next;
    });
    if (copiedId === id) setCopiedId(null);
  }

  function clearHistory() {
    setHistory(saveHistory([]));
    setShown({});
    setCopiedId(null);
    setCopyError('');
  }

  async function copyRecord() {
    if (!record) return;
    try {
      await navigator.clipboard.writeText(textFormat(replayPlainText(record, locale)));
      setCopiedId(record.id);
      setCopyError('');
    } catch {
      setCopiedId(null);
      setCopyError(copy.clipboardError);
    }
  }

  return (
    <div className="desk">
      <div className={washing ? 'theme-veil is-on' : 'theme-veil'} aria-hidden="true" />
      <TopBar
        currentId={system?.id ?? null}
        foyerCurrent={route.kind === 'foyer'}
        choice={choice}
        href={(target) => appHref(target, base)}
        onNavigate={navigate}
        onScheme={setChoice}
      />
      {system ? (
        <Stage
          key={routeKey}
          system={system}
          question={question}
          onQuestion={setQuestion}
          record={record}
          history={history}
          copied={copiedId === record?.id}
          copyError={copyError}
          onComplete={onComplete}
          onCopy={() => void copyRecord()}
          onOpen={openRecord}
          onRemove={removeRecord}
          onClear={clearHistory}
        />
      ) : (
        <Foyer
          key="foyer"
          missing={route.kind === 'missing'}
          history={history}
          href={(target) => appHref(target, base)}
          onNavigate={navigate}
          onOpen={openRecord}
          onRemove={removeRecord}
          onClear={clearHistory}
        />
      )}
    </div>
  );
}
