import { lookupHexagram, trigramByName, type HexagramText, type Trigram } from "./catalog.ts";
import {
  changedBits,
  changedIsYang,
  isMoving,
  isYang,
  lineHeading,
  originalBits,
  type LineValue,
} from "./engine.ts";

export interface CitedText {
  role: "primary" | "secondary";
  source: "original" | "changed";
  kind: "statement" | "line" | "yong";
  lineIndex?: number;
  heading: string;
  text: string;
}

export interface SupportText {
  label: string;
  text: string;
}

export interface ZhuXiReading {
  changeCount: number;
  movingIndexes: number[];
  stillIndexes: number[];
  /** Set only when three lines move. */
  group?: "前十卦" | "后十卦";
  ruleSummary: string;
  citations: CitedText[];
}

function indexesWhere(values: readonly LineValue[], moving: boolean): number[] {
  return values.flatMap((value, index) => (isMoving(value) === moving ? [index] : []));
}

function citeLine(
  source: "original" | "changed",
  index: number,
  values: readonly LineValue[],
  role: CitedText["role"],
): CitedText {
  const hex = lookupHexagram(source === "original" ? originalBits(values) : changedBits(values));
  const yang = source === "original" ? isYang(values[index]) : changedIsYang(values[index]);
  const place = source === "original" ? "本卦" : "之卦";
  return {
    role,
    source,
    kind: "line",
    lineIndex: index,
    heading: `${place}${lineHeading(index, yang)}`,
    text: hex.lines[index],
  };
}

/**
 * Zhu Xi, 易学启蒙·考变占.
 * Three moving lines: combinations that include the initial line are the first ten
 * (本卦为主); the other ten, 之卦为主. That split is Zhang Erqi's line-position
 * summary of the 启蒙 chart, and it matches Hu Fangping's order.
 */
export function readByZhuXi(values: readonly LineValue[]): ZhuXiReading {
  if (values.length !== 6) throw new Error("一卦六爻");
  const movingIndexes = indexesWhere(values, true);
  const stillIndexes = indexesWhere(values, false);
  const original = lookupHexagram(originalBits(values));
  const changed = lookupHexagram(changedBits(values));
  const count = movingIndexes.length;

  if (count === 0) {
    return {
      changeCount: 0,
      movingIndexes,
      stillIndexes,
      ruleSummary: "六爻皆不变：读本卦卦辞。内卦为贞，外卦为悔。",
      citations: [
        {
          role: "primary",
          source: "original",
          kind: "statement",
          heading: "本卦卦辞",
          text: original.statement,
        },
      ],
    };
  }

  if (count === 1) {
    return {
      changeCount: 1,
      movingIndexes,
      stillIndexes,
      ruleSummary: "一爻变：读本卦这一爻的爻辞。",
      citations: [citeLine("original", movingIndexes[0], values, "primary")],
    };
  }

  if (count === 2) {
    const [lower, upper] = movingIndexes;
    return {
      changeCount: 2,
      movingIndexes,
      stillIndexes,
      ruleSummary: "二爻变：读本卦两变爻的爻辞，以上爻为主。",
      citations: [
        citeLine("original", upper, values, "primary"),
        citeLine("original", lower, values, "secondary"),
      ],
    };
  }

  if (count === 3) {
    const front = movingIndexes.includes(0);
    const originalCite: CitedText = {
      role: front ? "primary" : "secondary",
      source: "original",
      kind: "statement",
      heading: "本卦卦辞",
      text: original.statement,
    };
    const changedCite: CitedText = {
      role: front ? "secondary" : "primary",
      source: "changed",
      kind: "statement",
      heading: "之卦卦辞",
      text: changed.statement,
    };
    return {
      changeCount: 3,
      movingIndexes,
      stillIndexes,
      group: front ? "前十卦" : "后十卦",
      ruleSummary: front
        ? "三爻变，变爻含初爻，属前十卦：两卦卦辞并读，本卦为贞、为主，之卦为悔、为辅。"
        : "三爻变，初爻不变，属后十卦：两卦卦辞并读，之卦为悔、为主，本卦为贞、为辅。",
      citations: front ? [originalCite, changedCite] : [changedCite, originalCite],
    };
  }

  if (count === 4) {
    const [lower, upper] = stillIndexes;
    return {
      changeCount: 4,
      movingIndexes,
      stillIndexes,
      ruleSummary: "四爻变：读之卦两不变爻的爻辞，以下爻为主。",
      citations: [
        citeLine("changed", lower, values, "primary"),
        citeLine("changed", upper, values, "secondary"),
      ],
    };
  }

  if (count === 5) {
    return {
      changeCount: 5,
      movingIndexes,
      stillIndexes,
      ruleSummary: "五爻变：读之卦那一不变爻的爻辞。",
      citations: [citeLine("changed", stillIndexes[0], values, "primary")],
    };
  }

  if (original.number === 1 && original.yong) {
    return {
      changeCount: 6,
      movingIndexes,
      stillIndexes,
      ruleSummary: "六爻皆变，本卦为乾：读用九。",
      citations: [
        {
          role: "primary",
          source: "original",
          kind: "yong",
          heading: "用九",
          text: original.yong.text,
        },
      ],
    };
  }

  if (original.number === 2 && original.yong) {
    return {
      changeCount: 6,
      movingIndexes,
      stillIndexes,
      ruleSummary: "六爻皆变，本卦为坤：读用六。",
      citations: [
        {
          role: "primary",
          source: "original",
          kind: "yong",
          heading: "用六",
          text: original.yong.text,
        },
      ],
    };
  }

  return {
    changeCount: 6,
    movingIndexes,
    stillIndexes,
    ruleSummary: "六爻皆变：读之卦卦辞。",
    citations: [
      {
        role: "primary",
        source: "changed",
        kind: "statement",
        heading: "之卦卦辞",
        text: changed.statement,
      },
    ],
  };
}

export function supportTexts(
  values: readonly LineValue[],
  reading: ZhuXiReading,
): SupportText[] {
  const original = lookupHexagram(originalBits(values));
  const changed = lookupHexagram(changedBits(values));
  const differs = original.bits !== changed.bits;
  const citedStatements = new Set(
    reading.citations.filter((cite) => cite.kind === "statement").map((cite) => cite.source),
  );
  const blocks: SupportText[] = [];
  if (!citedStatements.has("original")) {
    blocks.push({ label: "本卦卦辞", text: original.statement });
  }
  if (differs && !citedStatements.has("changed")) {
    blocks.push({ label: "之卦卦辞", text: changed.statement });
  }
  blocks.push({ label: "本卦彖", text: original.tuan });
  blocks.push({ label: "本卦大象", text: original.daXiang });
  if (differs) {
    blocks.push({ label: "之卦彖", text: changed.tuan });
    blocks.push({ label: "之卦大象", text: changed.daXiang });
  }
  for (const cite of reading.citations) {
    if (cite.kind === "line" && cite.lineIndex !== undefined) {
      const hex = cite.source === "original" ? original : changed;
      blocks.push({
        label: `小象 · ${cite.heading}`,
        text: hex.xiaoXiang[cite.lineIndex],
      });
    }
    if (cite.kind === "yong" && original.yong) {
      blocks.push({ label: `${original.yong.label}象`, text: original.yong.xiang });
    }
  }
  return blocks;
}

export interface TiYong {
  ti: Trigram;
  yong: Trigram;
  tiPlace: "上卦" | "下卦";
  yongPlace: "上卦" | "下卦";
}

/** The trigram that contains the single moving line is 用; the other is 体. */
export function tiYong(movingIndex: number, original: HexagramText): TiYong {
  const lowerMoves = movingIndex <= 2;
  return {
    yong: trigramByName(lowerMoves ? original.lower : original.upper),
    ti: trigramByName(lowerMoves ? original.upper : original.lower),
    yongPlace: lowerMoves ? "下卦" : "上卦",
    tiPlace: lowerMoves ? "上卦" : "下卦",
  };
}
