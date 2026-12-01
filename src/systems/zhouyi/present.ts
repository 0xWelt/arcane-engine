import { productName } from "../../branding.ts";
import { AGENT_PROMPT } from "../../lib/agent-prompt.ts";
import { formatShanghai } from "../../lib/time.ts";
import { lookupHexagram, pairedName, type HexagramText } from "./catalog.ts";
import {
  changedBits,
  LINE_POSITIONS,
  lineHeading,
  originalBits,
  VALUE_NAME,
  isMoving,
  isYang,
  type CoinFace,
  type LineValue,
} from "./engine.ts";
import {
  readByZhuXi,
  supportTexts,
  tiYong,
  type CitedText,
  type SupportText,
  type TiYong,
} from "./reading.ts";

export const CAVEAT = "按传统读法对照记录里的原文。";

/** 贾公彦疏、项安世所记：背为少，计 3；字为多，计 2。 */
export const COIN_FACE_RULE = "字面计 2，光背计 3。";

export type ConventionId = "back-three" | "emblem-back" | "character-back";

export interface Convention {
  id: ConventionId;
  detail: string;
}

const KNOWN_CONVENTIONS = new Set<ConventionId>(["back-three", "emblem-back", "character-back"]);

export function conventionById(id: string): Convention {
  const known = KNOWN_CONVENTIONS.has(id as ConventionId) ? (id as ConventionId) : "back-three";
  return { id: known, detail: COIN_FACE_RULE };
}

export type ZhouyiMethod = "coins" | "numbers" | "manual";

export function methodLabelOf(method: ZhouyiMethod): string {
  if (method === "numbers") return "数字起卦（梅花两数）";
  if (method === "manual") return "六爻数值";
  return "三钱法";
}

export function moneyFaceNote(method: ZhouyiMethod, convention: Convention): string {
  if (method === "coins") return convention.detail;
  if (method === "numbers") return "这次用两数起卦，由所填的两个数定卦。";
  return "这次按六爻数值成卦。";
}

export interface ZhouyiDetail {
  version: 1;
  method: ZhouyiMethod;
  conventionId: ConventionId;
  values: LineValue[];
  coinFaces: CoinFace[][] | null;
  numbers: { a: number; b: number } | null;
}

export interface LineRow {
  position: string;
  heading: string;
  value: LineValue;
  valueName: string;
  moving: boolean;
  faces: CoinFace[] | null;
}

export interface ZhouyiView {
  question: string;
  timeLabel: string;
  method: ZhouyiMethod;
  methodLabel: string;
  convention: Convention;
  values: LineValue[];
  rows: LineRow[];
  original: HexagramText;
  changed: HexagramText;
  changedDiffers: boolean;
  title: string;
  originalAlias: string;
  changedAlias: string;
  readingNote: string;
  citations: CitedText[];
  support: SupportText[];
  body: TiYong | null;
  numbers: { a: number; b: number } | null;
  caveat: string;
  plainText: string;
}

function faceWord(face: CoinFace): string {
  return face === "back" ? "背" : "字";
}

export function presentZhouyi(input: {
  question: string;
  castAt: Date;
  detail: ZhouyiDetail;
}): ZhouyiView {
  const { detail } = input;
  const original = lookupHexagram(originalBits(detail.values));
  const changed = lookupHexagram(changedBits(detail.values));
  const reading = readByZhuXi(detail.values);
  const changedDiffers = original.bits !== changed.bits;
  const title = changedDiffers ? `${original.name}之${changed.name}` : original.name;
  const convention = conventionById(detail.conventionId);
  const methodLabel = methodLabelOf(detail.method);
  const readingNote =
    detail.method === "numbers"
      ? "数字起卦读本卦这一爻的爻辞。体用标出卦与五行，供对照。"
      : `${reading.ruleSummary}取读依朱熹《易学启蒙·考变占》。`;
  const body =
    detail.method === "numbers" && reading.movingIndexes.length === 1
      ? tiYong(reading.movingIndexes[0], original)
      : null;
  const rows: LineRow[] = detail.values.map((value, index) => ({
    position: LINE_POSITIONS[index],
    heading: lineHeading(index, isYang(value)),
    value,
    valueName: VALUE_NAME[value],
    moving: isMoving(value),
    faces: detail.coinFaces?.[index] ?? null,
  }));
  const timeLabel = formatShanghai(input.castAt);
  const view: ZhouyiView = {
    question: input.question,
    timeLabel,
    method: detail.method,
    methodLabel,
    convention,
    values: detail.values,
    rows,
    original,
    changed,
    changedDiffers,
    title,
    originalAlias: pairedName(original),
    changedAlias: pairedName(changed),
    readingNote,
    citations: reading.citations,
    support: supportTexts(detail.values, reading),
    body,
    numbers: detail.numbers,
    caveat: CAVEAT,
    plainText: "",
  };
  view.plainText = renderPlainText(view);
  return view;
}

function renderPlainText(view: ZhouyiView): string {
  const lines = view.rows.map((row) => {
    const faces = row.faces ? `${row.faces.map(faceWord).join(" ")} · ` : "";
    const mark = row.moving ? "动" : "静";
    return `${row.position} ${row.heading} ${faces}${row.valueName} ${row.value} ${mark}`;
  });
  const moving =
    view.rows
      .filter((row) => row.moving)
      .map((row) => row.position)
      .join("、") || "无";
  const selected = view.citations.map((cite) => {
    const role = cite.role === "primary" ? "主" : "辅";
    return `${role} · ${cite.heading}：${cite.text}`;
  });
  const support = view.support.map((block) => `${block.label}：${block.text}`);
  const numberLine = view.numbers
    ? [`两数：上卦取 ${view.numbers.a}，下卦取 ${view.numbers.b}`]
    : [];
  const bodyLine = view.body
    ? [
        `体：${view.body.tiPlace}${view.body.ti.name}（${view.body.ti.nature}·${view.body.ti.element}）`,
        `用：${view.body.yongPlace}${view.body.yong.name}（${view.body.yong.nature}·${view.body.yong.element}）`,
      ]
    : [];
  return [
    AGENT_PROMPT,
    "",
    `${productName} · 周易`,
    "",
    `问题：${view.question}`,
    `时间：${view.timeLabel}`,
    `方法：${view.methodLabel}`,
    `钱面：${moneyFaceNote(view.method, view.convention)}`,
    ...numberLine,
    "",
    ...lines,
    "",
    `本卦：${view.original.number} ${view.original.name}（${view.originalAlias}，${view.original.lower}下${view.original.upper}上）`,
    `之卦：${view.changedDiffers ? `${view.changed.number} ${view.changed.name}（${view.changedAlias}，${view.changed.lower}下${view.changed.upper}上）` : "与本卦相同"}`,
    `名称：${view.title}`,
    `动爻：${moving}`,
    "",
    view.readingNote,
    "当读",
    ...selected,
    ...bodyLine,
    "",
    "参照",
    ...support,
    "",
    view.caveat,
  ].join("\n");
}
