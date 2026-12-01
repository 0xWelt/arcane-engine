import { productName } from "../../branding.ts";
import { AGENT_PROMPT } from "../../lib/agent-prompt.ts";
import { formatShanghai } from "../../lib/time.ts";
import { SOURCE_CITATION, cardById, displayName, type TarotCard } from "./catalog.ts";
import { resolveScheme, spreadById, type PositionSchemeId, type SpreadId } from "./spreads.ts";

export const CAVEAT = "按传统读法对照记录里的原文。";

export const READING_NOTE =
  "按抽出的牌与正逆位，读韦特《塔罗图解钥匙》（1910）第三部的占卜义。简述是本仓库自撰的短注，写在原文后面。附录《牌义补遗》收在参照里，供与当读对照。";

export interface PlacedCard {
  positionId: string;
  positionLabel: string;
  cardId: string;
  nameZh: string;
  nameEn: string;
  waiteTitle: string;
  upright: boolean;
  orientation: "正位" | "逆位";
}

export interface TarotCitation {
  role: "primary";
  heading: string;
  /** principal = Part III main entry; additional = appendix, only when the principal reversed text is missing. */
  textKind: "principal" | "additional";
  text: string;
  gloss: string;
  note: string | null;
}

export interface TarotSupport {
  label: string;
  text: string;
}

export interface TarotDetail {
  version: 1;
  spread: SpreadId;
  positions: PositionSchemeId;
  reversalsAllowed: boolean;
  cards: Array<{ cardId: string; upright: boolean; positionId: string }>;
}

export interface TarotView {
  question: string;
  timeLabel: string;
  title: string;
  method: "draw";
  methodLabel: string;
  spread: SpreadId;
  spreadLabel: string;
  positions: PositionSchemeId;
  positionsLabel: string;
  reversalsAllowed: boolean;
  cards: PlacedCard[];
  readingNote: string;
  citations: TarotCitation[];
  support: TarotSupport[];
  source: string;
  caveat: string;
  plainText: string;
}

export function orientationOf(upright: boolean): "正位" | "逆位" {
  return upright ? "正位" : "逆位";
}

export function selectWaiteText(
  card: TarotCard,
  upright: boolean,
): { textKind: "principal" | "additional"; text: string; note: string | null; gloss: string } {
  if (upright) {
    return {
      textKind: "principal",
      text: card.waiteUpright,
      note: null,
      gloss: card.glossUpright,
    };
  }
  if (card.waiteReversed) {
    return {
      textKind: "principal",
      text: card.waiteReversed,
      note: null,
      gloss: card.glossReversed,
    };
  }
  if (card.waiteAdditionalReversed) {
    return {
      textKind: "additional",
      text: card.waiteAdditionalReversed,
      note: "这张牌的逆位在同书附录 Some Additional Meanings of the Lesser Arcana 中，标为附义。",
      gloss: card.glossReversed,
    };
  }
  throw new Error(`${displayName(card)} 没有可用的逆位原文，又未允许改写。`);
}

export function presentTarot(input: {
  question: string;
  castAt: Date;
  detail: TarotDetail;
}): TarotView {
  const spread = spreadById(input.detail.spread);
  const scheme = resolveScheme(input.detail.spread, input.detail.positions);
  if (input.detail.cards.length !== scheme.positions.length) {
    throw new Error(`牌阵 ${spread.label} 需要 ${scheme.positions.length} 张牌。`);
  }
  const cards: PlacedCard[] = input.detail.cards.map((item, index) => {
    const position = scheme.positions[index];
    if (item.positionId !== position.id) {
      throw new Error(`第 ${index + 1} 张牌的位置应为 ${position.id}，收到 ${item.positionId}`);
    }
    const card = cardById(item.cardId);
    return {
      positionId: position.id,
      positionLabel: position.label,
      cardId: card.id,
      nameZh: card.nameZh,
      nameEn: card.nameEn,
      waiteTitle: card.waiteTitle,
      upright: item.upright,
      orientation: orientationOf(item.upright),
    };
  });
  const citations: TarotCitation[] = [];
  const support: TarotSupport[] = [];
  for (const placed of cards) {
    const card = cardById(placed.cardId);
    const selected = selectWaiteText(card, placed.upright);
    citations.push({
      role: "primary",
      heading: `${placed.positionLabel} · ${placed.nameZh}（${placed.orientation}）`,
      textKind: selected.textKind,
      text: selected.text,
      gloss: selected.gloss,
      note: selected.note,
    });
    const extraUpright = card.waiteAdditionalUpright;
    const extraReversed = card.waiteAdditionalReversed;
    if (placed.upright && extraUpright) {
      support.push({
        label: `${placed.positionLabel} · ${placed.nameZh}（附义，正位）`,
        text: extraUpright,
      });
    }
    if (!placed.upright && extraReversed && selected.textKind === "principal") {
      support.push({
        label: `${placed.positionLabel} · ${placed.nameZh}（附义，逆位）`,
        text: extraReversed,
      });
    }
  }
  const cardTitle = cards.map((item) => `${item.nameZh}（${item.orientation}）`).join("，");
  const title = `${spread.label} · ${cardTitle}`;
  const view: TarotView = {
    question: input.question,
    timeLabel: formatShanghai(input.castAt),
    title,
    method: "draw",
    methodLabel: "抽牌",
    spread: spread.id,
    spreadLabel: spread.label,
    positions: scheme.id,
    positionsLabel: scheme.label,
    reversalsAllowed: input.detail.reversalsAllowed,
    cards,
    readingNote: READING_NOTE,
    citations,
    support,
    source: SOURCE_CITATION,
    caveat: CAVEAT,
    plainText: "",
  };
  view.plainText = renderPlainText(view);
  return view;
}

function renderPlainText(view: TarotView): string {
  const lines = view.cards.map(
    (card) => `${card.positionLabel}：${card.nameZh}（${card.nameEn}，${card.orientation}）`,
  );
  const selected = view.citations.flatMap((cite) => {
    const note = cite.note ? [cite.note] : [];
    const kind = cite.textKind === "additional" ? "附义（韦特附录）" : "原文（Waite, 1910）";
    return [`${cite.heading}`, ...note, `${kind}：${cite.text}`, `简述：${cite.gloss}`];
  });
  const support =
    view.support.length > 0
      ? [
          "",
          "参照",
          "这些是韦特附录中的附义，可与上面的当读对照。",
          ...view.support.map((block) => `${block.label}：${block.text}`),
        ]
      : [];
  return [
    AGENT_PROMPT,
    "",
    `${productName} · 塔罗`,
    "",
    `问题：${view.question}`,
    `时间：${view.timeLabel}`,
    `方法：${view.methodLabel}`,
    `牌阵：${view.spreadLabel}`,
    `立场：${view.positionsLabel}`,
    `逆位：${view.reversalsAllowed ? "允许（各张独立判定）" : "关闭（全部正位）"}`,
    "",
    ...lines,
    "",
    `名称：${view.title}`,
    "",
    view.readingNote,
    "当读",
    ...selected,
    ...support,
    "",
    "文本出处",
    view.source,
    "",
    view.caveat,
  ].join("\n");
}
