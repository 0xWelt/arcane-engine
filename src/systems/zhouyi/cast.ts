import { productName } from "../../branding.ts";
import {
  castFromNumbers,
  throwThreeCoins,
  valueFromBacks,
  type CoinFace,
  type LineValue,
} from "./engine.ts";
import {
  presentZhouyi,
  type ConventionId,
  type ZhouyiDetail,
  type ZhouyiMethod,
  type ZhouyiView,
} from "./present.ts";

export type { LineValue, ZhouyiMethod };

export interface HexagramRef {
  number: number;
  name: string;
  alias: string;
  lower: string;
  upper: string;
  bits: string;
}

export interface BodyRef {
  ti: { place: "上卦" | "下卦"; name: string; nature: string; element: string };
  yong: { place: "上卦" | "下卦"; name: string; nature: string; element: string };
}

/** Shared record used by the CLI and the visual app's copyable text. */
export interface ZhouyiRecord {
  engine: typeof productName;
  systemId: "zhouyi";
  question: string;
  /** ISO-8601. */
  castAt: string;
  timeLabel: string;
  title: string;
  method: ZhouyiMethod;
  methodLabel: string;
  convention: { id: ConventionId; detail: string } | null;
  numbers: { a: number; b: number } | null;
  values: LineValue[];
  rows: ZhouyiView["rows"];
  original: HexagramRef;
  changed: HexagramRef;
  changedDiffers: boolean;
  readingNote: string;
  citations: ZhouyiView["citations"];
  support: ZhouyiView["support"];
  body: BodyRef | null;
  caveat: string;
  plainText: string;
  detail: ZhouyiDetail;
}

export function isLineValue(value: number): value is LineValue {
  return value === 6 || value === 7 || value === 8 || value === 9;
}

export function parseLineValues(raw: string): LineValue[] {
  const parts = raw
    .split(/[,，\s]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length !== 6) {
    throw new Error("手工录入需要六个爻值，由初爻到上爻，取值 6、7、8、9");
  }
  return parts.map((part, index) => {
    if (!/^[6789]$/.test(part)) {
      throw new Error(`第 ${index + 1} 爻的值必须是 6、7、8 或 9，收到 ${part}`);
    }
    return Number(part) as LineValue;
  });
}

export function parseNumberPair(raw: string): { a: number; b: number } {
  const parts = raw
    .split(/[,，\s]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length !== 2) {
    throw new Error("数字起卦需要两个正整数，例如 --numbers 8,4");
  }
  const pair = parts.map((part) => Number(part));
  if (!pair.every((value) => Number.isInteger(value) && value >= 1)) {
    throw new Error("数字起卦的两个数都需要是正整数");
  }
  return { a: pair[0], b: pair[1] };
}

function hexRef(view: ZhouyiView, which: "original" | "changed"): HexagramRef {
  const hex = view[which];
  return {
    number: hex.number,
    name: hex.name,
    alias: which === "original" ? view.originalAlias : view.changedAlias,
    lower: hex.lower,
    upper: hex.upper,
    bits: hex.bits,
  };
}

export function recordFromView(view: ZhouyiView, detail: ZhouyiDetail, castAt: Date): ZhouyiRecord {
  return {
    engine: productName,
    systemId: "zhouyi",
    question: view.question,
    castAt: castAt.toISOString(),
    timeLabel: view.timeLabel,
    title: view.title,
    method: view.method,
    methodLabel: view.methodLabel,
    convention:
      view.method === "coins" ? { id: view.convention.id, detail: view.convention.detail } : null,
    numbers: view.numbers,
    values: view.values,
    rows: view.rows,
    original: hexRef(view, "original"),
    changed: hexRef(view, "changed"),
    changedDiffers: view.changedDiffers,
    readingNote: view.readingNote,
    citations: view.citations,
    support: view.support,
    body: view.body
      ? {
          ti: {
            place: view.body.tiPlace,
            name: view.body.ti.name,
            nature: view.body.ti.nature,
            element: view.body.ti.element,
          },
          yong: {
            place: view.body.yongPlace,
            name: view.body.yong.name,
            nature: view.body.yong.nature,
            element: view.body.yong.element,
          },
        }
      : null,
    caveat: view.caveat,
    plainText: view.plainText,
    detail,
  };
}

export interface CastInput {
  question: string;
  method?: ZhouyiMethod;
  conventionId?: ConventionId;
  values?: readonly LineValue[];
  numbers?: { a: number; b: number };
  coinFaces?: readonly (readonly CoinFace[])[] | null;
  castAt?: Date;
  rng?: () => 0 | 1;
}

function coinThrowFromFaces(
  coinFaces: readonly (readonly CoinFace[])[],
  expected?: readonly LineValue[],
): { values: LineValue[]; coinFaces: CoinFace[][] } {
  if (coinFaces.length !== 6) {
    throw new Error("三钱法需要六爻，每爻三枚钱。");
  }
  if (expected && expected.length !== 6) {
    throw new Error("三钱法的爻值需要六个，由初爻到上爻。");
  }
  const rows = coinFaces.map((row, index) => {
    if (row.length !== 3) throw new Error(`第 ${index + 1} 爻需要三枚钱。`);
    let backs = 0;
    for (const face of row) {
      if (face === "back") backs += 1;
      else if (face !== "character") throw new Error(`第 ${index + 1} 爻出现无法识别的钱面。`);
    }
    const value = valueFromBacks(backs);
    if (expected && expected[index] !== value) {
      throw new Error(`第 ${index + 1} 爻的爻值与钱面不一致。`);
    }
    return { faces: [row[0], row[1], row[2]] as CoinFace[], value };
  });
  return {
    values: rows.map((row) => row.value),
    coinFaces: rows.map((row) => row.faces),
  };
}

/**
 * Headless Zhouyi cast. Returns the same record the CLI prints as JSON
 * and the same plain text the visual app copies.
 * Coin faces, when supplied, are scored here; the app does not score them itself.
 */
export function castZhouyi(input: CastInput): ZhouyiRecord {
  const question = input.question.trim();
  if (!question) {
    throw new Error("需要问题（--question）");
  }
  const method: ZhouyiMethod = input.method ?? "coins";
  const conventionId = input.conventionId ?? "emblem-back";
  let detail: ZhouyiDetail;

  if (method === "coins") {
    if (input.coinFaces) {
      const preset = coinThrowFromFaces(input.coinFaces, input.values);
      detail = {
        version: 1,
        method: "coins",
        conventionId,
        values: preset.values,
        coinFaces: preset.coinFaces,
        numbers: null,
      };
    } else {
      const throws = Array.from({ length: 6 }, () => throwThreeCoins(input.rng));
      detail = {
        version: 1,
        method: "coins",
        conventionId,
        values: throws.map((item) => item.value),
        coinFaces: throws.map((item) => item.faces),
        numbers: null,
      };
    }
  } else if (method === "numbers") {
    if (!input.numbers) {
      throw new Error("数字起卦需要两个正整数（--numbers）");
    }
    const result = castFromNumbers(input.numbers.a, input.numbers.b);
    detail = {
      version: 1,
      method: "numbers",
      conventionId,
      values: result.values,
      coinFaces: null,
      numbers: { a: input.numbers.a, b: input.numbers.b },
    };
  } else if (method === "manual") {
    if (!input.values || input.values.length !== 6) {
      throw new Error("手工录入需要六个爻值，由初爻到上爻，取值 6、7、8、9");
    }
    const values = input.values.map((value, index) => {
      if (!isLineValue(value)) {
        throw new Error(`第 ${index + 1} 爻的值必须是 6、7、8 或 9，收到 ${value}`);
      }
      return value;
    });
    detail = {
      version: 1,
      method: "manual",
      conventionId,
      values,
      coinFaces: input.coinFaces ? input.coinFaces.map((row) => [...row]) : null,
      numbers: null,
    };
  } else {
    throw new Error(`未知的方法：${String(method)}`);
  }

  const castAt = input.castAt ?? new Date();
  const view = presentZhouyi({ question, castAt, detail });
  return recordFromView(view, detail, castAt);
}

/** Fields the visual shell stores. Question, time, and plain text come from this cast. */
export function draftFieldsFromRecord(record: ZhouyiRecord) {
  return {
    systemId: record.systemId,
    question: record.question,
    castAt: record.castAt,
    title: record.title,
    methodLabel: record.methodLabel,
    timeLabel: record.timeLabel,
    plainText: record.plainText,
    detail: record.detail,
  };
}
