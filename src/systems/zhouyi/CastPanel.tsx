import { useEffect, useRef, useState } from "react";
import type { CastProps } from "../types.ts";
import { castZhouyi, draftFieldsFromRecord } from "./cast.ts";
import { HEXAGRAMS } from "./catalog.ts";
import { CashCoin, ThrowLog } from "./Coins.tsx";
import {
  LINE_POSITIONS,
  castFromNumbers,
  throwThreeCoins,
  valueFromBacks,
  type CoinFace,
  type LineValue,
} from "./engine.ts";
import { HexFigure } from "./Figures.tsx";
import { CONVENTIONS, type ConventionId } from "./present.ts";
import { loadConvention, saveConvention } from "./settings.ts";

const MENG = HEXAGRAMS.find((hex) => hex.name === "蒙");
const MENG_NOTE = "初筮告，再三渎，渎则不告。";

type ManualRow = [CoinFace | null, CoinFace | null, CoinFace | null];

const emptyManual = (): ManualRow[] =>
  Array.from({ length: 6 }, () => [null, null, null] as ManualRow);

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function ZhouyiCast({ question, onComplete }: CastProps) {
  const [conventionId, setConventionId] = useState<ConventionId>(() => loadConvention());
  const [mode, setMode] = useState<"auto" | "manual" | "numbers">("auto");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<LineValue[]>([]);
  const [progressFaces, setProgressFaces] = useState<CoinFace[][]>([]);
  const [spinning, setSpinning] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [facesNow, setFacesNow] = useState<CoinFace[] | null>(null);
  const [manual, setManual] = useState<ManualRow[]>(emptyManual);
  const [numberA, setNumberA] = useState("");
  const [numberB, setNumberB] = useState("");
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
    setSpinning(false);
    setActive(null);
    setFacesNow(null);
  }

  function requireQuestion(): string | null {
    const text = question.trim();
    if (!text) {
      setError("先写下要问的事。");
      return null;
    }
    setError("");
    return text;
  }

  function finishCoins(coinFaces: CoinFace[][], text: string) {
    try {
      onComplete(
        draftFieldsFromRecord(
          castZhouyi({
            question: text,
            method: "coins",
            conventionId,
            coinFaces,
          }),
        ),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  }

  function chooseConvention(id: ConventionId) {
    setConventionId(id);
    saveConvention(id);
  }

  function castCoins(sequence: "all" | "next") {
    const text = requireQuestion();
    if (!text || spinning) return;
    const token = run.current + 1;
    run.current = token;
    const delay = reducedMotion() ? 40 : 680;
    const gap = reducedMotion() ? 20 : 260;
    const collected: LineValue[] = sequence === "next" ? [...progress] : [];
    const coinFaces: CoinFace[][] = sequence === "next" ? progressFaces.map((row) => [...row]) : [];
    if (sequence === "all") {
      setProgress([]);
      setProgressFaces([]);
    }

    const step = (index: number) => {
      if (run.current !== token) return;
      if (index === 6) {
        setSpinning(false);
        setActive(null);
        finishCoins(coinFaces, text);
        return;
      }
      setSpinning(true);
      setActive(index);
      setFacesNow(null);
      const timer = window.setTimeout(() => {
        if (run.current !== token) return;
        const thrown = throwThreeCoins();
        collected[index] = thrown.value;
        coinFaces[index] = [...thrown.faces];
        const snapshot = collected.filter((value): value is LineValue => value !== undefined);
        setProgress(snapshot);
        setProgressFaces(coinFaces.map((row) => [...row]));
        setFacesNow(thrown.faces);
        setSpinning(false);
        if (sequence === "next") {
          setActive(null);
          if (index === 5) {
            finishCoins(coinFaces, text);
          }
          return;
        }
        const pause = window.setTimeout(() => step(index + 1), gap);
        timers.current.push(pause);
      }, delay);
      timers.current.push(timer);
    };

    step(sequence === "next" ? progress.length : 0);
  }

  function castManual() {
    const text = requireQuestion();
    if (!text) return;
    if (manual.some((row) => row.some((face) => face === null))) {
      setError("六爻都要记下三枚钱的背或字。");
      return;
    }
    const coinFaces = manual.map((row) => row as CoinFace[]);
    finishCoins(coinFaces, text);
  }

  function castNumbers() {
    const text = requireQuestion();
    if (!text) return;
    const a = Number(numberA);
    const b = Number(numberB);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 1) {
      setError("上卦、下卦都要填正整数。");
      return;
    }
    try {
      onComplete(
        draftFieldsFromRecord(
          castZhouyi({
            question: text,
            method: "numbers",
            conventionId,
            numbers: { a, b },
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
    Number.isInteger(parsedA) && Number.isInteger(parsedB) && parsedA >= 1 && parsedB >= 1;
  const preview = numbersReady ? castFromNumbers(parsedA, parsedB) : null;

  return (
    <div className="cast">
      <p className="meng">
        《蒙》卦辞：「{MENG?.statement.includes(MENG_NOTE) ? MENG_NOTE : MENG_NOTE}」
        一次问一件事。再摇也可以，只是不必把同一问反复掷到自己想要的样子。
      </p>

      <fieldset className="convention">
        <legend>钱面先定死，再起卦</legend>
        <p className="fine">背计 3，是少；字计 2，是多。这个对应不随卦改变。</p>
        {CONVENTIONS.map((item) => (
          <label key={item.id} className={conventionId === item.id ? "is-selected" : ""}>
            <input
              type="radio"
              name="convention"
              checked={conventionId === item.id}
              onChange={() => chooseConvention(item.id)}
            />
            <span>{item.detail}</span>
          </label>
        ))}
      </fieldset>

      <div className="mode-switch" role="tablist" aria-label="起卦方式">
        {(
          [
            ["auto", "三钱"],
            ["manual", "手录"],
            ["numbers", "两数"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            className={mode === id ? "is-selected" : ""}
            onClick={() => {
              stop();
              setMode(id);
              setError("");
              setProgress([]);
              setProgressFaces([]);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "auto" ? (
        <div className="throw-panel">
          <p>
            六次都从初爻摇起，末次是上爻。少阳、少阴不动；老阳变阴，老阴变阳。掷过的钱留在席上。
          </p>
          <div className="rite">
            <div className="coin-mat">
              <div className="coin-row" aria-live="polite">
                {(facesNow ?? [null, null, null]).map((face, index) => (
                  <CashCoin key={index} face={spinning ? null : face} spinning={spinning} />
                ))}
              </div>
              <p className="fine">
                {active !== null
                  ? `正在摇${["初", "二", "三", "四", "五", "上"][active]}爻。`
                  : progress.length >= 6
                    ? "六爻已齐。初爻在下。"
                    : progress.length
                      ? `已得 ${progress.length} 爻。席上留着这几掷。`
                      : "尚未摇。三枚钱在席上。"}
              </p>
              <ThrowLog faces={progressFaces} values={progress} />
            </div>
            <HexFigure values={progress} guides label="正在长成的卦，初爻在下" />
          </div>
          <div className="actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => castCoins("all")}
              disabled={spinning}
            >
              摇六次
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => castCoins("next")}
              disabled={spinning || progress.length >= 6}
            >
              逐爻摇
            </button>
            {spinning ? (
              <button type="button" className="btn btn-ghost" onClick={stop}>
                停下
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {mode === "manual" ? (
        <div className="manual">
          <p>按已经选定的钱面，从初爻到上爻，点每枚钱来翻面。背是光面，字是有字的一面。</p>
          <div className="rite">
            <div className="coin-mat">
              <div className="manual-lines">
                {manual.map((row, line) => (
                  <div key={LINE_POSITIONS[line]} className="manual-line">
                    <span>{LINE_POSITIONS[line]}</span>
                    {row.map((face, coin) => (
                      <button
                        key={coin}
                        type="button"
                        className="coin-place"
                        aria-pressed={face !== null}
                        aria-label={`${LINE_POSITIONS[line]}第${coin + 1}枚，${
                          face === "back" ? "背" : face === "character" ? "字" : "未放"
                        }`}
                        onClick={() =>
                          setManual((current) => {
                            const next = current.map((item) => [...item] as ManualRow);
                            const now = next[line][coin];
                            next[line][coin] = now === "back" ? "character" : "back";
                            return next;
                          })
                        }
                      >
                        <CashCoin face={face} small decorative />
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <HexFigure
              values={manual.map((row) =>
                row.some((face) => face === null)
                  ? null
                  : valueFromBacks(row.filter((face) => face === "back").length),
              )}
              guides
              label="手录将成的卦，初爻在下"
            />
          </div>
          <button type="button" className="btn btn-primary" onClick={castManual}>
            按手录成卦
          </button>
        </div>
      ) : null}

      {mode === "numbers" ? (
        <div className="numbers">
          <p>
            先天数：乾 1、兑 2、离 3、震 4、巽 5、坎 6、艮 7、坤 8。上卦是第一个数除以 8
            的余数，下卦是第二个数；余数 0 作 8。动爻是两数之和除以 6 的余数，余数 0 作
            6。只动一爻。
          </p>
          <div className="number-fields">
            <label>
              上卦之数
              <input
                inputMode="numeric"
                value={numberA}
                onChange={(event) => setNumberA(event.target.value.trim())}
              />
            </label>
            <label>
              下卦之数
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
                上卦先天 {preview.upper.xian}，下卦先天 {preview.lower.xian}，动爻第{" "}
                {preview.moving} 爻。
              </p>
              <HexFigure values={preview.values} label="两数将成的卦，初爻在下" />
            </>
          ) : (
            <p className="fine">填入两个正整数后，这里先摆出将成的卦，再决定是否成卦。</p>
          )}
          <button type="button" className="btn btn-primary" onClick={castNumbers}>
            以这两数成卦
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
