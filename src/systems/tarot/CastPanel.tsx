import { useContext, useRef, useLayoutEffect, useState, type CSSProperties } from 'react';
import { Begin, Table } from '../../app/Table.tsx';
import { useCastAttempt } from '../../app/useCastAttempt.ts';
import { CuePaused, useCue, useStill } from '../../app/useCue.ts';
import { deskCopy } from '../../i18n/copy.ts';
import { useLocale } from '../../i18n/context.tsx';
import { term, type TermId } from '../../i18n/glossary.ts';
import type { CastProps } from '../types.ts';
import { preloadCardArt } from './art.ts';
import { draftFieldsFromRecord, castTarot, type TarotDetail } from './cast.ts';
import {
  advanceDeal,
  completePicks,
  deal,
  dealDelay,
  dealFan,
  fanSize,
  pickCard,
  type Deal,
} from './deal.ts';
import { TarotCardBack, TurningCard } from './Figures.tsx';
import { loadSettings, saveSettings } from './settings.ts';
import { resolveScheme, POSITION_SCHEMES, SPREADS, type PositionSchemeId } from './spreads.ts';

function fanStyle(index: number) {
  // Each leaf and its in-flight counterpart share one circular fan, in card widths.
  const angle = (index - (fanSize - 1) / 2) * 0.118;
  return {
    '--angle': angle + 'rad',
    '--across': 3.45 * Math.sin(angle),
    '--down': 3.45 * (1 - Math.cos(angle)),
    '--order': index,
    '--packet': Math.floor(index / 3) - 1,
  } as CSSProperties;
}

export function TarotCast(props: CastProps) {
  const { question, record } = props;
  const attempt = useCastAttempt(props);
  const locale = useLocale();
  const en = locale === 'en';
  const copy = deskCopy(locale);
  const paused = useContext(CuePaused);
  const still = useStill();
  const replay = record?.detail as TarotDetail | undefined;
  const [settings, setSettings] = useState(() =>
    replay
      ? { spread: replay.spread, positions: replay.positions, reversals: replay.reversalsAllowed }
      : loadSettings(),
  );
  const [error, setError] = useState<'needQuestion' | null>(null);
  const [run, setRun] = useState<Deal | null>(() => (replay ? deal(replay.cards, true) : null));
  const spread = settings.spread;
  const positions =
    spread === 'single'
      ? 'single'
      : settings.positions === 'single'
        ? 'past-present-future'
        : settings.positions;
  const scheme = resolveScheme(spread, positions);
  const count = scheme.positions.length;
  const labels = scheme.positions.map((p) =>
    p.id === 'card' ? copy.thisCard : en ? term(p.id as TermId, locale) : p.label,
  );
  const shuffling = run?.phase === 'shuffle';
  const choosing = run?.phase === 'choose';
  const dealing = run?.phase === 'deal' || run?.phase === 'placed-all';
  const turning = run?.phase === 'turn';
  const interactive = run && !run.auto;
  const picks = run?.picks ?? [];

  const pack = useRef<HTMLDivElement>(null);
  const follow = useRef<number | null>(null);
  useLayoutEffect(() => {
    const area = pack.current;
    const start = follow.current;
    if (start === null || !area) return;
    // Move focus only for keyboard activation. Never take it back from another control.
    if (
      !run ||
      run.auto ||
      (document.activeElement !== document.body && !area.contains(document.activeElement))
    ) {
      follow.current = null;
      return;
    }
    const buttons = Array.from(area.querySelectorAll('button'));
    const target =
      buttons.slice(start).find((button) => !button.disabled) ??
      buttons.find((button) => !button.disabled);
    // During the deal, keep Esc available while the first place moves into reach.
    (target ?? area).focus({ preventScroll: true });
    if (target || run.open === count) follow.current = null;
  }, [run, count]);

  function configure(patch: Partial<typeof settings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings({
      ...next,
      positions:
        next.spread === 'single'
          ? 'single'
          : next.positions === 'single'
            ? 'past-present-future'
            : next.positions,
    });
  }

  function begin() {
    if (run) return;
    if (!question.trim()) {
      setError('needQuestion');
      document.getElementById('question')?.focus();
      return;
    }
    setError(null);
    attempt.begin(() => setRun(deal(dealFan(settings.reversals), false)));
  }

  function finish() {
    if (!run) return;
    attempt.finish((question, locale) => {
      const drawn = completePicks(picks, count).map((index) => run.fan[index]);
      const cast = castTarot({
        question,
        spread,
        positions,
        reversals: settings.reversals,
        locale,
        drawn,
      });
      return draftFieldsFromRecord(cast);
    });
  }

  function progress(following: Deal | null) {
    if (!run) return;
    if (!following) {
      finish();
      return;
    }
    if (following.picks.length > picks.length) {
      void preloadCardArt(run.fan[following.picks[picks.length]].cardId);
    }
    setRun(following);
  }

  function next() {
    if (run) progress(advanceDeal(run, count));
  }

  const delay = dealDelay(run, count, still);
  useCue(run, delay, next);

  function cue() {
    if (!run) return labels.join('　·　');
    if (shuffling) return en ? 'Shuffling and cutting the deck' : '洗牌 · 切牌';
    if (dealing) {
      if (count === 1) return en ? 'Placing the card' : '落牌';
      return en ? 'Laying the spread' : '布阵';
    }
    if (run.open === count) {
      if (count === 1) return en ? 'Card revealed' : '牌面已揭晓';
      return en ? 'The spread is open' : '牌阵已开';
    }
    const position = count === 1 ? '' : ' · ' + labels[choosing ? picks.length : run.open];
    if (choosing) {
      if (run.auto) return (en ? 'Dealing' : '正在发牌') + position;
      return (en ? 'Choose a card' : '选一张牌') + position;
    }
    if (run.auto) return (en ? 'Revealing' : '正在翻牌') + position;
    return (en ? 'Turn the card' : count === 1 ? '翻开牌面' : '翻开') + position;
  }

  const objects = (
    <div
      ref={pack}
      tabIndex={-1}
      className={`pack ${run?.phase ?? 'idle'}`}
      data-paused={paused || undefined}
    >
      <div className="fan">
        {Array.from({ length: fanSize }, (_, i) => (
          <button
            key={i}
            type="button"
            className={picks.includes(i) ? 'leaf is-picked' : 'leaf'}
            style={fanStyle(i)}
            onClick={(event) => {
              follow.current = event.detail === 0 ? i + 1 : null;
              if (run) progress(pickCard(run, count, i));
            }}
            disabled={!choosing || !interactive || picks.includes(i)}
            aria-hidden={!choosing || !interactive || picks.includes(i)}
            aria-label={en ? 'Pick card ' + (i + 1) : '选第 ' + (i + 1) + ' 张'}
          >
            <span className="stock">
              <TarotCardBack />
            </span>
          </button>
        ))}
      </div>
      {run && (
        <div className={'spread spread-' + spread}>
          {labels.map((label, i) => {
            const chosen = picks[i] !== undefined;
            const canTurn = turning && interactive && i === run.open;
            return (
              <button
                type="button"
                key={i}
                disabled={!canTurn}
                aria-label={canTurn ? cue() : undefined}
                onClick={(event) => {
                  follow.current = event.detail === 0 ? fanSize + i + 1 : null;
                  progress(advanceDeal(run, count, false));
                }}
                style={chosen ? fanStyle(picks[i]) : undefined}
                className={chosen ? 'place placed' : 'place'}
              >
                {chosen ? (
                  <TurningCard
                    face={i < run.open ? run.fan[picks[i]] : undefined}
                    position={label}
                  />
                ) : (
                  <span>{label}</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <Table
      {...props}
      id="tarot"
      onCancel={() => {
        attempt.abort();
        setRun(null);
      }}
      live={!!run}
      finishIn={run?.open === count ? delay : null}
      status={cue()}
      objects={objects}
      onSkip={finish}
      error={error ? copy[error] : undefined}
      onStart={begin}
      note={
        !run && (
          <details>
            <summary>Rider–Waite–Smith · 78</summary>
            {copy.deckNote}
          </details>
        )
      }
    >
      {run ? (
        <>
          {choosing && interactive && (
            <button className="btn btn-primary" onClick={next}>
              {en ? 'Auto deal' : '自动发牌'}
            </button>
          )}
          {turning && interactive && run.open < count && (
            <button className="btn btn-primary" onClick={next}>
              {en ? 'Reveal all' : '依次翻开'}
            </button>
          )}
        </>
      ) : (
        <>
          <div className="choices" role="group" aria-label={copy.spreadLegend}>
            {SPREADS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={spread === item.id}
                onClick={() => configure({ spread: item.id })}
              >
                {item.id === 'single' ? copy.spreadSingle : copy.spreadThree}
              </button>
            ))}
          </div>
          {spread === 'three' && (
            <select
              aria-label={copy.positionsLegend}
              value={positions}
              onChange={(e) => configure({ positions: e.target.value as PositionSchemeId })}
            >
              {POSITION_SCHEMES.filter((item) => item.spread === 'three').map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id === 'past-present-future' ? copy.schemePast : copy.schemeSituation}
                </option>
              ))}
            </select>
          )}
          <label className="toggle">
            <input
              type="checkbox"
              checked={settings.reversals}
              onChange={(e) => configure({ reversals: e.target.checked })}
            />
            {en ? 'Allow reversed cards' : '允许逆位'}
          </label>
          <Begin>{en ? 'Shuffle and choose' : '洗牌选牌'}</Begin>
        </>
      )}
    </Table>
  );
}
