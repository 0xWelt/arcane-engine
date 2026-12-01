import { useEffect, useRef, useState } from "react";
import type { CastProps } from "../types.ts";
import { castZhouyi, draftFieldsFromRecord } from "./cast.ts";
import { HEXAGRAMS } from "./catalog.ts";
import { CashCoin, ThrowLog } from "./Coins.tsx";
import { castFromNumbers, throwThreeCoins, type CoinFace, type LineValue } from "./engine.ts";
import { HexFigure } from "./Figures.tsx";
import { COIN_FACE_RULE } from "./present.ts";

const MENG = HEXAGRAMS.find((hex) => hex.name === "蒙");
const MENG_NOTE = "初筮告，再三渎，渎则不告。";

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function ZhouyiCast({ question, onComplete }: CastProps) {
  const [mode, setMode] = useState<"auto" | "numbers">("auto");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<LineValue[]>([]);
  const [progressFaces, setProgressFaces] = useState<CoinFace[][]>([]);
  const [spinning, setSpinning] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [facesNow, setFacesNow] = useState<CoinFace[] | null>(null);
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
            coinFaces,
          }),
        ),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  }

  function castCoins() {
    const text = requireQuestion();
    if (!text || spinning) return;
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
        一次问一件事，记下这一次。
      </p>

      <div className="mode-switch" role="tablist" aria-label="起卦方式">
        {(
          [
            ["auto", "三钱"],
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
          <p className="coin-rule">模拟的是方孔铜钱。{COIN_FACE_RULE}</p>
          <p>
            六次摇爻，从初爻到上爻一次做完。少阳、少阴为静爻，老阳变阴，老阴变阳。掷过的钱留在席上。
          </p>
          <div className="rite">
            <div className="coin-mat">
              <div className="coin-row" aria-live="polite">
                {(facesNow ?? [null, null, null]).map((face, index) => (
                  <CashCoin key={index} face={face} tossing={spinning} />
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
              onClick={castCoins}
              disabled={spinning}
            >
              六次摇爻
            </button>
            {spinning ? (
              <button type="button" className="btn btn-ghost" onClick={stop}>
                停下
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {mode === "numbers" ? (
        <div className="numbers">
          <p>
            这两个数由你自己填入。传统上取当时看见、想到或遇到的数，称为偶发之数。这里接受任意两个正整数。
          </p>
          <p>第一个数定上卦，第二个数定下卦。</p>
          <p className="fine">
            先天数：乾 1、兑 2、离 3、震 4、巽 5、坎 6、艮 7、坤 8。上卦取第一个数除以 8
            的余数，下卦取第二个数除以 8 的余数，余数 0 作 8。动爻是两数之和除以 6 的余数，余数 0 作
            6。
          </p>
          <div className="number-fields">
            <label>
              第一个数 · 上卦
              <input
                inputMode="numeric"
                value={numberA}
                onChange={(event) => setNumberA(event.target.value.trim())}
              />
            </label>
            <label>
              第二个数 · 下卦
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
            <p className="fine">填入两个正整数后，这里先摆出将成的卦。</p>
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
