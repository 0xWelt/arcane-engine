import { useState } from 'react';
import { Begin, Table } from '../../app/Table.tsx';
import { useCastAttempt } from '../../app/useCastAttempt.ts';
import { useCue, useStill } from '../../app/useCue.ts';
import { deskCopy } from '../../i18n/copy.ts';
import { useLocale } from '../../i18n/context.tsx';
import { LINE_PLACES, VALUE_EN } from '../../i18n/glossary.ts';
import type { CastProps } from '../types.ts';
import { castZhouyi, draftFieldsFromRecord } from './cast.ts';
import { CashCoin } from './Coins.tsx';
import { castFromNumbers, changedBits, isMoving, VALUE_NAME, type CoinFace } from './engine.ts';
import { HexFigure } from './Figures.tsx';
import type { ZhouyiDetail } from './present.ts';
import { advance, cueDelay, firstThrow, type ThrowStep } from './sequence.ts';

function Bronze({
  faces,
  tossing,
  previous,
  reversed = false,
  index,
}: {
  index?: number;
  faces?: CoinFace[];
  previous?: CoinFace[];
  reversed?: boolean;
  tossing: boolean;
}) {
  // Legacy records use "back" for the side worth three, even when it bears the inscription.
  const en = useLocale() === 'en';
  function art(face?: CoinFace): CoinFace {
    if (!face || !reversed) return face ?? 'character';
    return face === 'back' ? 'character' : 'back';
  }
  function spoken(face?: CoinFace) {
    if (tossing || !reversed || !face) return;
    if (face === 'back') return en ? 'Inscribed, 3' : '有字面，计 3';
    return en ? 'Plain, 2' : '光面，计 2';
  }
  return (
    <div className="bronze" data-cast={index}>
      {[0, 1, 2].map((i) => (
        <span className="trajectory" data-from={art(previous?.[i])} key={i}>
          <CashCoin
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
          reversed={detail.conventionId === 'character-back'}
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
                          .map((face) =>
                            detail.conventionId === 'character-back'
                              ? face === 'back'
                                ? '3'
                                : '2'
                              : face === 'back'
                                ? copy.back
                                : copy.character,
                          )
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
            ? 'Casting the ' + LINE_PLACES[step.count].en
            : '取' + LINE_PLACES[step.count].zh
          : copy.gotLines(step.count)
    : coins
      ? en
        ? 'Inscribed = 2 · Plain = 3'
        : copy.coinRule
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
          ? (en ? 'Inscribed = 3 · Plain = 2' : '有字计 3 · 光面计 2') + '　' + status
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
            <HexFigure values={preview?.values} guides label={copy.previewFigure} />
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
