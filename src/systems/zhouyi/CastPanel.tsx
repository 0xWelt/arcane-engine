import { useContext, useLayoutEffect, useRef, useState } from 'react';
import { Begin, Table } from '../../app/Table.tsx';
import { useCastAttempt } from '../../app/useCastAttempt.ts';
import { CuePaused, useCue, useStill } from '../../app/useCue.ts';
import { deskCopy } from '../../i18n/copy.ts';
import { useLocale } from '../../i18n/context.tsx';
import { LINE_PLACES, VALUE_EN } from '../../i18n/glossary.ts';
import type { CastProps } from '../types.ts';
import { castZhouyi, draftFieldsFromRecord } from './cast.ts';
import { CashCoin } from './Coins.tsx';
import { castFromNumbers, changedBits, isMoving, VALUE_NAME, type CoinFace } from './engine.ts';
import { HexFigure } from './Figures.tsx';
import { settledAt } from './flight.ts';
import { coinLegend, physicalCoin, type ConventionId, type ZhouyiDetail } from './present.ts';
import { advance, cueDelay, firstThrow, type ThrowStep } from './sequence.ts';

function useThrowTime(tossing: boolean) {
  const paused = useContext(CuePaused);
  const still = useStill();
  const [slow] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(update: slow)').matches,
  );
  const [ms, setMs] = useState(0);
  const elapsed = useRef(0);
  useLayoutEffect(() => {
    if (!tossing || paused || still || slow || elapsed.current >= settledAt) return;
    let frame = 0;
    const origin = performance.now() - elapsed.current;
    function draw() {
      frame = 0;
      const next = performance.now() - origin;
      if (next - elapsed.current >= 15 || next >= settledAt) {
        elapsed.current = next;
        setMs(next);
      }
      if (next < settledAt) frame = requestAnimationFrame(draw);
    }
    function visibility() {
      cancelAnimationFrame(frame);
      if (!document.hidden) draw();
    }
    if (!document.hidden) frame = requestAnimationFrame(draw);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [tossing, paused, still, slow]);
  return tossing && !still && !slow ? ms : settledAt;
}

function Bronze({
  faces,
  tossing,
  previous,
  convention = 'back-three',
  index,
}: {
  index?: number;
  faces?: CoinFace[];
  previous?: CoinFace[];
  convention?: ConventionId;
  tossing: boolean;
}) {
  const en = useLocale() === 'en';
  const ms = useThrowTime(tossing);
  function art(face?: CoinFace): CoinFace {
    return !face || physicalCoin(face, convention).inscribed ? 'character' : 'back';
  }
  function spoken(face?: CoinFace) {
    if (tossing || !face) return;
    const { inscribed, value } = physicalCoin(face, convention);
    if (en) return `${inscribed ? 'Inscribed' : 'Plain'}, ${value}`;
    return `${inscribed ? '有字面' : '光面'}，计 ${value}`;
  }
  return (
    <div className="bronze" data-cast={index}>
      {[0, 1, 2].map((i) => (
        <span className="trajectory" data-from={art(previous?.[i])} key={i}>
          <CashCoin
            ms={ms}
            from={art(previous?.[i])}
            lane={i}
            round={index ?? -1}
            face={art(faces?.[i])}
            label={spoken(faces?.[i])}
            tossing={tossing}
            decorative={!faces}
          />
        </span>
      ))}
    </div>
  );
}

export function LineTable({ detail, step }: { detail: ZhouyiDetail; step: ThrowStep }) {
  const locale = useLocale();
  const copy = deskCopy(locale);
  const en = locale === 'en';
  const { values, coinFaces, numbers } = detail;
  const { count, phase } = step;
  const throwing = phase === 'throw';
  const shown = values.slice(0, count);
  const index = throwing ? count : count - 1;

  if (phase === 'change')
    return (
      <div className="transmute">
        <HexFigure values={values} label={en ? 'Original hexagram' : '本卦'} />
        <span>{values.some(isMoving) ? '→' : '='}</span>
        <HexFigure bits={changedBits(values)} label={en ? 'Changed hexagram' : '之卦'} />
      </div>
    );

  return (
    <div className="line-table" data-complete={count === 6 || undefined}>
      {coinFaces ? (
        <Bronze
          key={index}
          index={index}
          convention={detail.conventionId}
          faces={coinFaces[index]}
          previous={coinFaces[index - 1]}
          tossing={throwing}
        />
      ) : (
        numbers && (
          <div className="lots">
            <span className={count > 3 ? 'etched' : ''}>
              {numbers.a}
              <small>{en ? 'Upper' : '上卦'}</small>
            </span>
            <span className={count > 0 ? 'etched' : ''}>
              {numbers.b}
              <small>{en ? 'Lower' : '下卦'}</small>
            </span>
          </div>
        )
      )}
      <div className="line-register">
        <HexFigure values={shown} guides label={copy.growing} />
        <ol>
          {LINE_PLACES.map((place, i) => {
            const value = shown[i];
            return (
              <li key={place.zh} className={value && isMoving(value) ? 'is-moving' : ''}>
                <span>{en ? place.en : place.zh}</span>
                {value && (
                  <>
                    {coinFaces && (
                      <small>
                        {coinFaces[i]
                          .map((face) => {
                            const { inscribed, value } = physicalCoin(face, detail.conventionId);
                            if (detail.conventionId === 'character-back') return value;
                            if (en) return inscribed ? 'Inscribed' : 'Plain';
                            return inscribed ? '字' : '光';
                          })
                          .join(' ')}
                      </small>
                    )}
                    <b>
                      {value} · {en ? VALUE_EN[VALUE_NAME[value]] : VALUE_NAME[value]}
                    </b>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

export function ZhouyiCast(props: CastProps) {
  const { question, record } = props;
  const attempt = useCastAttempt(props);
  const locale = useLocale();
  const en = locale === 'en';
  const copy = deskCopy(locale);
  const still = useStill();
  const [mode, setMode] = useState<'coins' | 'numbers'>('coins');
  const [numbers, setNumbers] = useState(['', '']);
  const [error, setError] = useState<'needQuestion' | 'needIntegers' | null>(null);
  const [auto, setAuto] = useState(true);
  const [draft, setDraft] = useState<ReturnType<typeof draftFieldsFromRecord> | null>(null);
  const [step, setStep] = useState(firstThrow);
  const detail = (record?.detail as ZhouyiDetail | undefined) ?? draft?.detail;
  const [a, b] = numbers.map(Number);
  const preview = [a, b].every((n) => Number.isSafeInteger(n) && n > 0)
    ? castFromNumbers(a, b)
    : null;

  function begin() {
    if (detail) return;
    if (!question.trim()) {
      setError('needQuestion');
      document.getElementById('question')?.focus();
      return;
    }
    if (mode === 'numbers' && !preview) {
      setError('needIntegers');
      return;
    }
    attempt.begin(() => {
      const cast = castZhouyi({
        question,
        method: mode,
        numbers: mode === 'numbers' ? { a, b } : undefined,
        locale,
      });
      setDraft(draftFieldsFromRecord(cast));
      setError(null);
    });
  }

  function finish() {
    if (record) return props.onCancel();
    if (draft) attempt.finish(() => draft);
  }

  function next() {
    const following = advance(step);
    if (following) setStep(following);
    else finish();
  }

  const continuous = auto || !detail?.coinFaces;
  const delay = detail ? cueDelay(detail, step, continuous, still) : null;
  useCue(step, delay, next);
  const changing = step.phase === 'change';
  const coins = mode === 'coins';
  const status = detail
    ? changing
      ? detail.values.some(isMoving)
        ? en
          ? 'Moving lines change'
          : '动爻变 · 之卦成'
        : copy.noChange
      : step.count === 6
        ? copy.sixReady
        : step.phase === 'throw'
          ? en
            ? (detail.coinFaces ? 'Casting the ' : 'Drawing the ') + LINE_PLACES[step.count].en
            : '取' + LINE_PLACES[step.count].zh
          : copy.gotLines(step.count)
    : coins
      ? coinLegend('back-three', locale)
      : preview
        ? copy.previewNumbers(preview.upper.xian, preview.lower.xian, preview.moving)
        : copy.numbersOrder;

  return (
    <Table
      {...props}
      id="zhouyi"
      onCancel={() => {
        attempt.abort();
        setDraft(null);
        setStep(firstThrow);
      }}
      live={!!detail}
      finishIn={changing ? delay : null}
      error={error ? copy[error] : undefined}
      status={
        detail?.conventionId === 'character-back' && detail.coinFaces && !changing
          ? coinLegend(detail.conventionId, locale) + '　' + status
          : status
      }
      onSkip={finish}
      onStart={begin}
      objects={
        detail ? (
          <LineTable detail={detail} step={step} />
        ) : coins ? (
          <Bronze tossing={false} />
        ) : (
          <div className="number-preview">
            <HexFigure
              values={preview?.values}
              guides
              label={preview ? copy.previewFigure : copy.previewEmpty}
            />
          </div>
        )
      }
      note={
        !detail && (
          <details>
            <summary>
              {coins ? (en ? 'About the coins' : '三钱法') : en ? 'About the numbers' : '先天数'}
            </summary>
            {coins
              ? copy.coinIntro + ' ' + copy.coinSteps
              : copy.numbersIntro + ' ' + copy.xianList}
          </details>
        )
      }
    >
      {detail ? (
        <>
          {!continuous && step.count < 6 && (
            <button
              className="btn btn-primary"
              aria-disabled={step.phase === 'throw'}
              onClick={() => {
                if (step.phase === 'rest') next();
              }}
            >
              {en ? 'Next throw' : '再掷一爻'}
            </button>
          )}
        </>
      ) : (
        <>
          <div className="choices" role="group" aria-label={copy.castMode}>
            {(['coins', 'numbers'] as const).map((id) => (
              <button
                type="button"
                key={id}
                aria-pressed={mode === id}
                onClick={() => {
                  setMode(id);
                  setError(null);
                }}
              >
                {id === 'coins' ? copy.threeCoinsShort : copy.twoNumbersShort}
              </button>
            ))}
          </div>
          {coins ? (
            <label className="toggle">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
              {en ? 'Throw all six in sequence' : '自动连掷六次'}
            </label>
          ) : (
            <div className="number-fields">
              {[copy.firstNumber, copy.secondNumber].map((label, i) => (
                <label key={i}>
                  {label}
                  <input
                    inputMode="numeric"
                    value={numbers[i]}
                    onChange={(e) =>
                      setNumbers(numbers.map((n, j) => (j === i ? e.target.value.trim() : n)))
                    }
                  />
                </label>
              ))}
            </div>
          )}
          <Begin>
            {coins ? (auto ? copy.throwSix : en ? 'First throw' : '掷初爻') : copy.castNumbers}
          </Begin>
        </>
      )}
    </Table>
  );
}
