import { productName } from "../../branding.ts";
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
import { readByZhuXi, supportTexts, tiYong, type CitedText, type SupportText, type TiYong } from "./reading.ts";

export const CAVEAT =
  "这是传统的象辞对照，不是必然的预言，也不能代替医疗、法律或财务上的判断。";

export type ConventionId = "emblem-back" | "character-back";

export interface Convention {
  id: ConventionId;
  detail: string;
}

export const CONVENTIONS: readonly Convention[] = [
  {
    id: "emblem-back",
    detail: "国徽或光背为背（3），面额或有字一面为字（2）。",
  },
  {
    id: "character-back",
    detail: "有字一面为背（3），国徽或光背为字（2）。",
  },
];

export function conventionById(id: ConventionId): Convention {
  const found = CONVENTIONS.find((item) => item.id === id);
  if (!found) return CONVENTIONS[0];
  return found;
}

export type ZhouyiMethod = "coins" | "numbers" | "manual";

export function methodLabelOf(method: ZhouyiMethod): string {
  if (method === "numbers") return "数字起卦（梅花两数）";
  if (method === "manual") return "手工录入";
  return "三钱法";
}

export function moneyFaceNote(method: ZhouyiMethod, convention: Convention): string {
  if (method === "coins") return convention.detail;
  if (method === "numbers") return "这次用两数起卦，没有摇铜钱。";
  return "这次按六爻数值录入，没有摇铜钱。";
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

export function formatShanghai(date: Date): string {
  const parts = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")} ${pick("hour")}:${pick("minute")}:${pick("second")}（北京时间）`;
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
      ? "数字起卦只动一爻，读本卦这一爻的爻辞。体用只标出卦与五行，不作生克推演。此法不按朱熹多爻变的考变占。"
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
    view.rows.filter((row) => row.moving).map((row) => row.position).join("、") || "无";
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
    "参照（不是当读）",
    ...support,
    "",
    view.caveat,
  ].join("\n");
}
