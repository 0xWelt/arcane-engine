import { useEffect, useRef, useState } from 'react';
import { deskCopy } from '../../i18n/copy.ts';
import { useLocale } from '../../i18n/context.tsx';
import { LINE_PLACES } from '../../i18n/glossary.ts';
import type { CastProps } from '../types.ts';
import { castZhouyi, draftFieldsFromRecord } from './cast.ts';
import { HEXAGRAMS } from './catalog.ts';
import { CashCoin, ThrowLog } from './Coins.tsx';
import { castFromNumbers, throwThreeCoins, type CoinFace, type LineValue } from './engine.ts';
import { HexFigure } from './Figures.tsx';
import { COIN_FACE_RULE } from './present.ts';

const MENG = HEXAGRAMS.find((hex) => hex.name === '蒙');
const MENG_NOTE = '初筮告，再三渎，渎则不告。';

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function ZhouyiCast({ question, onComplete, onBusy }: CastProps) {
  const locale = useLocale();
  const copy = deskCopy(locale);
  const [mode, setMode] = useState<'auto' | 'numbers'>('auto');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<LineValue[]>([]);
  const [progressFaces, setProgressFaces] = useState<CoinFace[][]>([]);
  const [spinning, setSpinning] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [facesNow, setFacesNow] = useState<CoinFace[] | null>(null);
  const [numberA, setNumberA] = useState('');
  const [numberB, setNumberB] = useState('');
  const timers = useRef<number[]>([]);
  const run = useRef(0);

  useEffect(() => {
    return () => {
      run.current += 1;
      for (const timer of timers.current) window.clearTimeout(timer);
    };
  }, []);

  function stop() {
    run.current += 1;
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current = [];
    onBusy?.(false);
    setSpinning(false);
    setActive(null);
    setFacesNow(null);
  }

  function requireQuestion(): string | null {
    const text = question.trim();
    if (!text) {
      setError(copy.needQuestion);
      return null;
    }
    setError('');
    return text;
  }

  function finishCoins(coinFaces: CoinFace[][], text: string) {
    try {
      onComplete(
        draftFieldsFromRecord(
          castZhouyi({
            question: text,
            method: 'coins',
            coinFaces,
            locale,
          }),
        ),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  }

  function castCoins() {
    const text = requireQuestion();
    if (!text || active !== null) return;
    onBusy?.(true);
    const token = run.current + 1;
    run.current = token;
    const calm = reducedMotion();
    const delay = calm ? 40 : 740;
    const gap = calm ? 20 : 200;
    const collected: LineValue[] = [];
    const coinFaces: CoinFace[][] = [];
    setProgress([]);
    setProgressFaces([]);

    const step = (index: number) => {
      if (run.current !== token) return;
      if (index === 6) {
        setSpinning(false);
        setActive(null);
        finishCoins(coinFaces, text);
        onBusy?.(false);
        return;
      }
      const thrown = throwThreeCoins();
      setSpinning(!calm);
      setActive(index);
      setFacesNow(thrown.faces);
      const timer = window.setTimeout(() => {
        if (run.current !== token) return;
        collected[index] = thrown.value;
        coinFaces[index] = [...thrown.faces];
        setProgress(collected.filter((value): value is LineValue => value !== undefined));
        setProgressFaces(coinFaces.map((row) => [...row]));
        setSpinning(false);
        const pause = window.setTimeout(() => step(index + 1), gap);
        timers.current.push(pause);
      }, delay);
      timers.current.push(timer);
    };

    step(0);
  }

  function castNumbers() {
    const text = requireQuestion();
    if (!text) return;
    const a = Number(numberA);
    const b = Number(numberB);
    if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 1 || b < 1) {
      setError(copy.needIntegers);
      return;
    }
    try {
      onComplete(
        draftFieldsFromRecord(
          castZhouyi({
            question: text,
            method: 'numbers',
            numbers: { a, b },
            locale,
          }),
        ),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  }

  const parsedA = Number(numberA);
  const parsedB = Number(numberB);
  const numbersReady =
    Number.isSafeInteger(parsedA) && Number.isSafeInteger(parsedB) && parsedA >= 1 && parsedB >= 1;
  const preview = numbersReady ? castFromNumbers(parsedA, parsedB) : null;

  return (
    <div className="cast">
      <p className="meng">
        {locale === 'en' ? 'Meng, explanation of the entire figure: ' : '《蒙》卦辞：'}「
        {MENG?.statement.includes(MENG_NOTE) ? MENG_NOTE : MENG_NOTE}」{copy.mengLead}
      </p>

      <div className="mode-switch" role="tablist" aria-label={copy.castMode}>
        {(
          [
            ['auto', copy.threeCoinsShort],
            ['numbers', copy.twoNumbersShort],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"

            aria-selected={mode === id}
            className={mode === id ? 'is-selected' : ''}
            onClick={() => {
              stop();
              setMode(id);
              setError('');
              setProgress([]);
              setProgressFaces([]);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'auto' ? (
        <div className="throw-panel">
          <p className="coin-rule">
            {copy.coinIntro}
            {locale === 'en' ? ' ' : ''}
            {locale === 'en' ? copy.coinRule : COIN_FACE_RULE}
          </p>
          <p>{copy.coinSteps}</p>
          <div className="rite">
            <div className="coin-mat">
              <div className="coin-row" aria-live="polite">
                {(facesNow ?? [null, null, null]).map((face, index) => (
                  <CashCoin key={index} face={face} tossing={spinning} />
                ))}
              </div>
              <p className="fine">
                {active !== null
                  ? copy.tossing(
                      locale === 'en'
                        ? LINE_PLACES[active].en
                        : ['初', '二', '三', '四', '五', '上'][active],
                    )
                  : progress.length >= 6
                    ? copy.sixReady
                    : progress.length
                      ? copy.gotLines(progress.length)
                      : copy.notYet}
              </p>
              <ThrowLog faces={progressFaces} values={progress} />
            </div>
            <HexFigure values={progress} guides label={copy.growing} />
          </div>
          <div className="actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={castCoins}
              disabled={active !== null}
            >
              {copy.throwSix}
            </button>
            {active !== null ? (
              <button type="button" className="btn btn-ghost" onClick={stop}>
                {copy.stop}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {mode === 'numbers' ? (
        <div className="numbers">
          <p>{copy.numbersIntro}</p>
          <p>{copy.numbersOrder}</p>
          <p className="fine">{copy.xianList}</p>
          <div className="number-fields">
            <label>
              {copy.firstNumber}
              <input
                inputMode="numeric"

                value={numberA}
                onChange={(event) => setNumberA(event.target.value.trim())}
              />
            </label>
            <label>
              {copy.secondNumber}
              <input
                inputMode="numeric"

                value={numberB}
                onChange={(event) => setNumberB(event.target.value.trim())}
              />
            </label>
          </div>
          {preview ? (
            <>
              <p className="fine">
                {copy.previewNumbers(preview.upper.xian, preview.lower.xian, preview.moving)}
              </p>
              <HexFigure values={preview.values} label={copy.previewFigure} />
            </>
          ) : (
            <p className="fine">{copy.previewEmpty}</p>
          )}
          <button type="button" className="btn btn-primary" onClick={castNumbers}>
            {copy.castNumbers}
          </button>
        </div>
      ) : null}

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
