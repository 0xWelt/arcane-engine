import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { productName } from '../branding.ts';
import { systemName } from '../i18n/copy.ts';
import { applyLocaleToDocument, useLocale } from '../i18n/context.tsx';
import {
  deleteStored,
  historyDamaged,
  historyIsVolatile,
  loadHistory,
  saveHistory,
} from '../lib/storage.ts';
import { systemById } from '../systems/registry.ts';
import type { ReadingDraft, StoredReading } from '../systems/types.ts';
import { AgentLink, type AgentState } from './agent.ts';
import { AgentPanel } from './AgentPanel.tsx';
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
  const [link] = useState(() => new AgentLink());
  const agent = useSyncExternalStore(link.subscribe, link.snapshot);
  const base = import.meta.env.BASE_URL;
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [choice, setChoiceState] = useState<ColorSchemeChoice>(() => loadColorScheme());
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<StoredReading[]>(() => loadHistory());
  const [deletion, setDeletion] = useState<'cleared' | 'failed' | null>(null);
  const [restored, setRestored] = useState('');
  const [shown, setShown] = useState<Record<string, StoredReading | null>>({});
  const [washing, setWashing] = useState(false);
  const linkedRecord = useRef<StoredReading | null>(null);
  const pendingScroll = useRef<string | null>(null);
  const washTimers = useRef<number[]>([]);

  const locale = useLocale();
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
    document.getElementById('result-heading')?.focus({ preventScroll: true });
    target?.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
  }, [record, restored]);

  function navigate(target: string) {
    const next = appHref(target, base);
    if (next !== window.location.pathname) window.history.pushState(null, '', next);
    const nextRoute = parseRoute(window.location.pathname, base);
    applyStage(nextRoute);
    setPathname(window.location.pathname);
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

  function onComplete(draft: ReadingDraft, ticket: AgentState) {
    const next: StoredReading = {
      ...draft,
      id: crypto.randomUUID(),
    };
    setDeletion(null);
    link.submit(next, ticket);
    if (link.snapshot().recordId === next.id) linkedRecord.current = next;
    pendingScroll.current = next.id;
    setShown((current) => ({ ...current, [draft.systemId]: next }));
    setHistory((current) => saveHistory([next, ...current]));
  }

  function openRecord(item: StoredReading) {
    pendingScroll.current = item.id;
    setRestored(crypto.randomUUID());
    setQuestion(item.question);
    setShown((current) => ({ ...current, [item.systemId]: item }));
    navigate(item.systemId);
  }

  function removeRecord(id: string) {
    if (!deleteStored(id)) {
      setDeletion('failed');
      return;
    }
    setDeletion(null);
    if (linkedRecord.current?.id === id) {
      linkedRecord.current = null;
      link.removeRecord();
    }
    if (Object.values(shown).some((item) => item?.id === id && item.question === question))
      setQuestion('');
    setHistory(history.filter((item) => item.id !== id));
    setShown((current) => {
      const next = { ...current };
      for (const key of Object.keys(next)) {
        if (next[key]?.id === id) next[key] = null;
      }
      return next;
    });
  }

  function clearHistory() {
    if (!deleteStored()) {
      setDeletion('failed');
      return;
    }
    linkedRecord.current = null;
    link.removeRecord();
    setDeletion('cleared');
    setHistory([]);
    setRestored(crypto.randomUUID());
    setQuestion('');
    setShown({});
  }

  function onImport(item: StoredReading) {
    setDeletion(null);
    // Keep a full ledger intact. Imports still open in memory.
    setHistory((current) => (current.length < 40 ? saveHistory([item, ...current]) : current));
    openRecord(item);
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
      <AgentPanel link={link} state={agent} />
      {agent.recordId && agent.recordId !== record?.id && (
        <button
          className="btn"
          type="button"
          onClick={() => {
            const target = linkedRecord.current;
            if (target && target.id === agent.recordId) openRecord(target);
          }}
        >
          {locale === 'en' ? 'Return to the linked reading' : '回到本次解读'}
        </button>
      )}
      {deletion === 'failed' && (
        <p role="alert">
          {locale === 'en'
            ? 'Could not confirm deletion. Back up your results and reload.'
            : '未确认删除，记录可能仍在本机。请先备份再刷新。'}
        </p>
      )}
      {deletion === 'cleared' && (
        <p role="status">{locale === 'en' ? 'Local history cleared.' : '已清空本机历史。'}</p>
      )}
      {historyDamaged() ? (
        <p role="alert">
          {locale === 'en'
            ? 'Some history is unreadable. New readings stay in memory. Clearing also deletes unreadable records.'
            : '部分历史无法读取。新记录仅在本页保留，清空会一并删除损坏的记录。'}
        </p>
      ) : historyIsVolatile() || (record && !history.some((item) => item.id === record.id)) ? (
        <p className="session-note" role="status">
          {locale === 'en'
            ? 'History full, unavailable or changed. Export a copy before leaving.'
            : '历史已满、不可用或已变化。离开前请导出备份。'}
        </p>
      ) : null}
      {system ? (
        <Stage
          key={routeKey + restored}
          agent={agent}
          link={link}
          system={system}
          question={question}
          onQuestion={setQuestion}
          record={record}
          history={history}
          onComplete={onComplete}
          onOpen={openRecord}
          onImport={onImport}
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
          onImport={onImport}
          onRemove={removeRecord}
          onClear={clearHistory}
        />
      )}
    </div>
  );
}
