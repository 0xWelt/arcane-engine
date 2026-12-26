import {
  useContext,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { deskCopy, systemName } from '../i18n/copy.ts';
import { useLocale } from '../i18n/context.tsx';
import { TRIGRAMS } from '../systems/zhouyi/catalog.ts';
import type { CastProps } from '../systems/types.ts';
import { CuePaused } from './useCue.ts';
import { Atmosphere, Frame, Scene, Star } from './Engraving.tsx';

const dialOrder = [0, 4, 5, 6, 7, 3, 2, 1];

function Dial({ id }: { id: string }) {
  return (
    <svg
      className="dial"
      viewBox="-205 -205 410 410"
      stroke="currentColor"
      fill="none"
      aria-hidden="true"
    >
      <circle r="198" />
      <circle r="194" strokeWidth=".5" />
      <circle r="188" strokeWidth="5" strokeDasharray=".7 3.4" />
      <circle r="180" strokeWidth=".5" />
      <circle r="144" />
      <circle r="139" strokeDasharray="2 4" />
      {Array.from({ length: id === 'zhouyi' ? 8 : 12 }, (_, i) => (
        <g key={i} transform={`rotate(${i * (id === 'zhouyi' ? 45 : 30)})`}>
          <path d="M0 -202V-173M-4 -179L0 -172L4 -179M-3 -196L0 -201L3 -196L0 -191Z" />
          {id === 'zhouyi' ? (
            <g strokeWidth="3">
              {[0, 1, 2].map((line) => (
                <path
                  key={line}
                  transform={`translate(0 ${line * 6 - 166})`}
                  d={
                    TRIGRAMS[dialOrder[i]].bits[2 - line] === '0' ? 'M-12 0H-2M2 0H12' : 'M-12 0H12'
                  }
                />
              ))}
            </g>
          ) : (
            <path
              d="M0 -170 Q2 -160 10 -159 Q2 -158 0 -148 Q-2 -158 -10 -159 Q-2 -160 0 -170Z"
              fill="currentColor"
            />
          )}
        </g>
      ))}
      {id === 'tarot' && (
        <g opacity=".5">
          <path d="M0 -140L121 70H-121ZM0 140L121 -70H-121Z" />
          <circle r="70" />
        </g>
      )}
    </svg>
  );
}

type TableProps = Pick<CastProps, 'question' | 'onQuestion' | 'onCancel' | 'record'> & {
  id: string;
  objects: ReactNode;
  children: ReactNode;
  status?: string;
  live: boolean;
  /** Share the last cue's deadline. Only the cast controls completion. */
  finishIn: number | null;
  error?: string;
  onSkip: () => void;
  onStart: () => void;
  note?: ReactNode;
};

export function Table({
  id,
  objects,
  children,
  status,
  live,
  finishIn,
  error,
  question,
  onQuestion,
  onSkip,
  onStart,
  onCancel,
  note,
  record,
}: TableProps) {
  const locale = useLocale();
  const en = locale === 'en';
  const copy = deskCopy(locale);
  const paused = useContext(CuePaused);
  const ending = !paused && !!finishIn;
  const focus = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const wasLive = useRef(false);
  const action = useRef<HTMLElement | null>(null);
  const escape = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.key !== 'Escape' ||
      event.isComposing ||
      event.repeat ||
      event.defaultPrevented ||
      document.querySelector('dialog[open]')
    )
      return;
    event.preventDefault();
    if (record) onSkip();
    else onCancel();
  });

  useLayoutEffect(() => {
    if (!live || paused) return;
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [live, paused]);

  // A focused deal / throw control can disappear at a phase boundary.
  useLayoutEffect(() => {
    if (!action.current || action.current.isConnected) return;
    action.current = null;
    if (live && !paused && document.activeElement === document.body)
      focus.current?.focus({ preventScroll: true });
  });
  useLayoutEffect(() => {
    if (live) {
      focus.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    } else if (wasLive.current) {
      input.current?.focus();
    }
    wasLive.current = live;
  }, [live]);
  return (
    <div className={live ? 'is-live table' : 'table'}>
      <div
        className="theatre"
        tabIndex={-1}
        ref={focus}
        data-ending={ending || undefined}
        style={ending ? ({ '--finish-in': finishIn + 'ms' } as CSSProperties) : undefined}
      >
        <Scene id={id} />
        <Frame />
        <div className="felt" />
        <div className="playfield">
          <Atmosphere />
          <div className="dial-bed">
            <Dial id={id} />
          </div>
          {live && (
            <div className="intention">
              <span className="inscription">
                {record ? (en ? 'Replay' : '重温仪式') : systemName(id, locale)}
              </span>
              <p>{question}</p>
            </div>
          )}
          <div className="objects">{objects}</div>
        </div>
        <div className="table-foot">
          <p className="cue" role="status">
            {status}
          </p>
          {live && (
            <div
              className="controls"
              onFocusCapture={(event) => {
                action.current = event.target;
              }}
            >
              {!record && (
                <button className="btn" onClick={onCancel} aria-keyshortcuts="Escape">
                  {en ? 'Cancel' : '中止'}
                </button>
              )}
              {children}
              <button
                className="btn"
                onClick={onSkip}
                aria-keyshortcuts={record ? 'Escape' : undefined}
              >
                {en ? 'Skip' : '跳过演出'}
              </button>
            </div>
          )}
        </div>
      </div>
      {!live && (
        <form
          className="invocation"
          onSubmit={(event) => {
            event.preventDefault();
            onStart();
          }}
        >
          <div className="room-title">
            <span className="inscription" lang={en ? 'zh-Hans' : 'en'}>
              {systemName(id, en ? 'zh-Hans' : 'en')}
            </span>
            <h1>{systemName(id, locale)}</h1>
          </div>
          <label className="question-label" htmlFor="question">
            {copy.question}
            <small>{copy.oneMatter}</small>
          </label>
          <textarea
            ref={input}
            id="question"
            maxLength={800}
            rows={2}
            value={question}
            placeholder={copy.questionPlaceholder}
            onChange={(event) => onQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                (event.metaKey || event.ctrlKey) &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                onStart();
              }
            }}
          />
          {children}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {note}
        </form>
      )}
    </div>
  );
}

export function Begin({ children }: { children: ReactNode }) {
  return (
    <button className="btn btn-primary begin" type="submit">
      <Star />
      {children}
      <Star />
    </button>
  );
}
