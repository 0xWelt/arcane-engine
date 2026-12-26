import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { productName } from '../branding.ts';
import { deskCopy, systemName } from '../i18n/copy.ts';
import { applyLocaleToDocument, useLocale } from '../i18n/context.tsx';
import {
  deleteStored,
  historyDamaged,
  historyIsVolatile,
  loadHistory,
  saveHistory,
} from '../lib/storage.ts';
import { AgentLink, type AgentState } from './agent.ts';
import { AgentPanel } from './AgentPanel.tsx';
import { systemById } from '../systems/registry.ts';
import type { ReadingDraft, StoredReading } from '../systems/types.ts';
import { History } from './History.tsx';
import { Foyer } from './Foyer.tsx';
import { parseRoute, stageName, appHref } from './route.ts';
import { Stage } from './Stage.tsx';
import {
  applyColorScheme,
  loadColorScheme,
  saveColorScheme,
  type ColorSchemeChoice,
} from './theme.ts';
import { CuePaused } from './useCue.ts';
import { TopBar } from './TopBar.tsx';

function applyStage(route: ReturnType<typeof parseRoute>): void {
  document.documentElement.dataset.stage = stageName(route);
}

export function App() {
  const base = import.meta.env.BASE_URL;
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [choice, setChoiceState] = useState<ColorSchemeChoice>(() => loadColorScheme());
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<StoredReading[]>(() => loadHistory());
  // A cast can outlive edits to the ledger. Append to the most recent list.
  const currentHistory = useRef(history);
  const [record, setRecord] = useState<StoredReading | null>(null);
  const [archive, setArchive] = useState(false);
  const [visit, setVisit] = useState(0);
  const askingAgain = useRef(false);
  const [link] = useState(() => new AgentLink());
  const agent = useSyncExternalStore(link.subscribe, link.snapshot);
  const [linked, setLinked] = useState<StoredReading | null>(null);
  const [settings, setSettings] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [deletion, setDeletion] = useState<'cleared' | 'failed' | null>(null);
  const [attempt, setAttempt] = useState<AgentState | null>(null);
  // Replies belong to this page only. Keep them out of history, exports and future pairings.
  const [answers, setAnswers] = useState(
    () => new Map<string, Pick<AgentState, 'answer' | 'agent'>>(),
  );
  const locale = useLocale();
  const en = locale === 'en';
  const route = useMemo(() => parseRoute(pathname, base), [pathname, base]);
  const routeKey = route.kind === 'system' ? route.id : route.kind;
  const system = route.kind === 'system' ? systemById(route.id) : undefined;

  useEffect(
    () =>
      link.subscribe(() => {
        const { recordId, answer, phase, agent } = link.snapshot();
        if (phase === 'answered' && recordId && answer)
          setAnswers((previous) => new Map(previous).set(recordId, { answer, agent }));
      }),
    [link],
  );

  useEffect(() => {
    const onPop = () => {
      // Invalidate an in-flight response before React commits the new route.
      link.cancelPair();
      const nextPath = window.location.pathname;
      applyStage(parseRoute(nextPath, base));
      setPathname(nextPath);
      resetVisit();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [base, link]);

  useLayoutEffect(() => {
    applyStage(route);
    const stage =
      route.kind === 'system'
        ? systemName(route.id, locale)
        : route.kind === 'missing'
          ? deskCopy(locale).missingTitle
          : undefined;
    const title = stage ? `${stage} · ${productName(locale)}` : productName(locale);
    applyLocaleToDocument(locale, title);
  }, [route, locale]);

  useEffect(() => {
    applyColorScheme(choice, document.documentElement);
  }, [choice]);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    if (askingAgain.current) {
      askingAgain.current = false;
      document.getElementById('question')?.focus({ preventScroll: true });
    }
  }, [visit, record]);

  function resetVisit(next: StoredReading | null = null) {
    setArchive(false);
    setRecord(next);
    setVisit((current) => current + 1);
    setQuestion(next?.question ?? '');
  }

  function navigate(target: string, item: StoredReading | null = null) {
    const next = appHref(target, base);
    if (next !== window.location.pathname) window.history.pushState(null, '', next);
    applyStage(parseRoute(window.location.pathname, base));
    setPathname(window.location.pathname);
    resetVisit(item);
  }

  function setChoice(next: ColorSchemeChoice) {
    saveColorScheme(next);
    applyColorScheme(next, document.documentElement);
    setChoiceState(next);
  }

  function replaceHistory(records: StoredReading[]) {
    currentHistory.current = saveHistory(records);
    setHistory(currentHistory.current);
  }

  function onComplete(draft: ReadingDraft, ticket: AgentState) {
    const next: StoredReading = { ...draft, id: crypto.randomUUID() };
    setDeletion(null);
    link.submit(next, ticket);
    if (link.snapshot().recordId === next.id) setLinked(next);
    setRecord(next);
    replaceHistory([next, ...currentHistory.current]);
  }

  function openRecord(item: StoredReading) {
    navigate(item.systemId, item);
  }

  function onImport(item: StoredReading) {
    setDeletion(null);
    if (currentHistory.current.length < 40) replaceHistory([item, ...currentHistory.current]);
    openRecord(item);
  }

  function removeRecord(id: string) {
    if (!deleteStored(id)) {
      setDeletion('failed');
      return;
    }
    setDeletion(null);
    if (linked?.id === id) {
      setLinked(null);
      if (link.snapshot().recordId === id) link.removeRecord();
    }
    setAnswers((current) => {
      const map = new Map(current);
      map.delete(id);
      return map;
    });
    currentHistory.current = currentHistory.current.filter((item) => item.id !== id);
    setHistory(currentHistory.current);
    if (record?.id === id) resetVisit();
  }

  function clearHistory() {
    if (!deleteStored()) {
      setDeletion('failed');
      return;
    }
    setLinked(null);
    link.removeRecord();
    setAnswers(new Map());
    setDeletion('cleared');
    currentHistory.current = [];
    setHistory([]);
    resetVisit();
  }

  const answer = record && answers.get(record.id);
  const linkedSystem =
    linked && linked.id === agent.recordId ? systemName(linked.systemId, locale) : undefined;
  const readingState: AgentState =
    record && answer && record.id !== agent.recordId
      ? { phase: 'answered', recordId: record.id, ...answer }
      : agent;
  return (
    <div className="desk">
      <TopBar
        connection={
          <AgentPanel
            key={visit}
            state={agent}
            linkedSystem={linkedSystem}
            link={link}
            onExpanded={setConnecting}
            busy={!!attempt}
            sharingNow={
              !!attempt?.generation && attempt.generation === agent.generation && !agent.recordId
            }
          />
        }
        onHistory={() => setArchive(true)}
        key={visit}
        onSettings={setSettings}
        currentId={system?.id ?? null}
        foyerCurrent={route.kind === 'foyer'}
        choice={choice}
        href={(target) => appHref(target, base)}
        onNavigate={navigate}
        onScheme={setChoice}
      />
      {linked && linkedSystem && linked.id !== record?.id && (
        <div className="linked-note">
          {agent.generation && (
            <span>
              {record && !answer
                ? en
                  ? 'This connection did not send the current reading. Use Copy for AI to get an interpretation without starting over.'
                  : '本次连接未发送当前记录。点「复制给 AI」即可请 AI 解读，无需重抽。'
                : en
                  ? 'This connection is for a previous reading. Reconnect before starting another.'
                  : '当前连接仅用于之前的一局。新局开始前请断开重连。'}
            </span>
          )}
          <button type="button" onClick={() => openRecord(linked)}>
            {en ? 'Return to linked reading' : '返回关联局'} · {linkedSystem}
          </button>
        </div>
      )}
      {deletion === 'cleared' && (
        <p className="session-note" role="status">
          {en ? 'Local history cleared.' : '已清空本机历史。'}
        </p>
      )}
      {historyDamaged() ? (
        <p className="session-note" role="alert">
          {en
            ? 'Some history is unreadable. New readings stay in memory. Clearing also deletes unreadable records.'
            : '部分历史无法读取。新记录仅在本页保留，清空会一并删除损坏的记录。'}
        </p>
      ) : historyIsVolatile() || (record && !history.some((item) => item.id === record.id)) ? (
        <p className="session-note" role="status">
          {en
            ? 'History full, unavailable or changed. Export a copy before leaving.'
            : '历史已满、不可用或已变化。离开前请导出备份。'}
        </p>
      ) : null}
      {system ? (
        <CuePaused value={archive || connecting || settings}>
          <Stage
            key={routeKey + visit}
            system={system}
            question={question}
            onQuestion={setQuestion}
            record={record}
            onNew={() => {
              askingAgain.current = true;
              resetVisit();
            }}
            agent={readingState}
            link={link}
            onBusy={(busy) => setAttempt(busy ? link.snapshot() : null)}
            onComplete={onComplete}
          />
        </CuePaused>
      ) : (
        <Foyer
          key="foyer"
          missing={route.kind === 'missing'}
          href={(target) => appHref(target, base)}
          onNavigate={navigate}
        />
      )}
      {archive && (
        <History
          records={history}
          activeId={record?.id ?? null}
          onOpen={openRecord}
          onImport={onImport}
          deletionFailed={deletion === 'failed'}
          onRemove={removeRecord}
          onClear={clearHistory}
          onClose={() => setArchive(false)}
        />
      )}
    </div>
  );
}
