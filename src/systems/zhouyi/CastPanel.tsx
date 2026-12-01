import { useEffect, useRef, useState } from "react";
import type { CastProps } from "../types.ts";
import { HEXAGRAMS } from "./catalog.ts";
import {
  castFromNumbers,
  modCycle,
  throwThreeCoins,
  type CoinFace,
  type LineValue,
} from "./engine.ts";
import { CONVENTIONS, presentZhouyi, type ConventionId, type ZhouyiDetail } from "./present.ts";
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

  function finish(detail: ZhouyiDetail, text: string) {
    const view = presentZhouyi({ question: text, castAt: new Date(), detail });
    onComplete({
      systemId: "zhouyi",
      title: view.title,
      methodLabel: view.methodLabel,
      timeLabel: view.timeLabel,
      plainText: view.plainText,
      detail,
    });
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
        setFacesNow(null);
        finish(
          {
            version: 1,
            method: "coins",
            conventionId,
            values: collected,
            coinFaces,
            numbers: null,
          },
          text,
        );
        setProgress([]);
        setProgressFaces([]);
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
            finish(
              {
                version: 1,
                method: "coins",
                conventionId,
                values: collected,
                coinFaces,
                numbers: null,
              },
              text,
            );
            setProgress([]);
            setProgressFaces([]);
            setFacesNow(null);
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
    const values = coinFaces.map(
      (row) =>
        ({
          3: 9,
          2: 8,
          1: 7,
          0: 6,
        })[row.filter((face) => face === "back").length] as LineValue,
    );
    finish({ version: 1, method: "coins", conventionId, values, coinFaces, numbers: null }, text);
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
    const cast = castFromNumbers(a, b);
    finish(
      {
        version: 1,
        method: "numbers",
        conventionId,
        values: cast.values,
        coinFaces: null,
        numbers: { a, b },
      },
      text,
    );
  }

  const parsedA = Number(numberA);
  const parsedB = Number(numberB);
  const numbersReady =
    Number.isInteger(parsedA) && Number.isInteger(parsedB) && parsedA >= 1 && parsedB >= 1;
  const preview = numbersReady
    ? {
        upper: modCycle(parsedA, 8),
        lower: modCycle(parsedB, 8),
        moving: modCycle(parsedA + parsedB, 6),
      }
    : null;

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
          <p>六次都从初爻摇起，末次是上爻。少阳、少阴不动；老阳变阴，老阴变阳。</p>
          <div className="coin-row" aria-live="polite">
            {(facesNow ?? [null, null, null]).map((face, index) => (
              <span key={index} className={spinning ? "coin is-spinning" : "coin"}>
                {spinning || !face ? "钱" : face === "back" ? "背" : "字"}
              </span>
            ))}
          </div>
          <p className="fine">
            {active === null
              ? progress.length
                ? `已得 ${progress.length} 爻。`
                : "尚未摇。"
              : `正在摇${["初", "二", "三", "四", "五", "上"][active]}爻。`}
          </p>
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
            {spinning || progress.length > 0 ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  stop();
                  setProgress([]);
                  setProgressFaces([]);
                }}
              >
                停下
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {mode === "manual" ? (
        <div className="manual">
          <p>按已经选定的钱面，从初爻到上爻，记下每一爻三枚钱。</p>
          {manual.map((row, line) => (
            <fieldset key={line}>
              <legend>{["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"][line]}</legend>
              {row.map((face, coin) => (
                <div key={coin} className="face-pair">
                  <button
                    type="button"
                    aria-pressed={face === "back"}
                    onClick={() =>
                      setManual((current) => {
                        const next = current.map((item) => [...item] as ManualRow);
                        next[line][coin] = "back";
                        return next;
                      })
                    }
                  >
                    背
                  </button>
                  <button
                    type="button"
                    aria-pressed={face === "character"}
                    onClick={() =>
                      setManual((current) => {
                        const next = current.map((item) => [...item] as ManualRow);
                        next[line][coin] = "character";
                        return next;
                      })
                    }
                  >
                    字
                  </button>
                </div>
              ))}
            </fieldset>
          ))}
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
            <p className="fine">
              上卦先天 {preview.upper}，下卦先天 {preview.lower}，动爻第 {preview.moving} 爻。
            </p>
          ) : (
            <p className="fine">填入两个正整数后，这里先显示余数，再决定是否成卦。</p>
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
