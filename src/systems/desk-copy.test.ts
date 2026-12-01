import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import { formatRecord } from "../cli.ts";
import { AGENT_PROMPT } from "../lib/agent-prompt.ts";
import type { ReadingDraft, StoredReading } from "./types.ts";
import { castTarot, draftFieldsFromRecord as tarotDraft } from "./tarot/cast.ts";
import { TarotResult } from "./tarot/ResultView.tsx";
import { castZhouyi, draftFieldsFromRecord as zhouyiDraft } from "./zhouyi/cast.ts";
import { ZhouyiResult } from "./zhouyi/ResultView.tsx";

const SENTENCE = "按传统读法对照记录里的原文。";

function stored(draft: ReadingDraft, id: string): StoredReading {
  return { ...draft, id };
}

function deskText(markup: string) {
  expect(markup).toContain("当读");
  expect(markup).not.toContain("plain-fallback");
  expect(markup).not.toContain('class="caveat"');
  expect(markup).not.toContain(SENTENCE);
}

describe("结果桌面与导出", () => {
  it("周易桌面不显示对照句，复制文本与 --format text 保留它", () => {
    const record = castZhouyi({
      question: "这件事可做吗",
      method: "coins",
      castAt: new Date("2026-12-01T02:00:00Z"),
      coinFaces: [
        ["back", "back", "back"],
        ["back", "character", "character"],
        ["character", "character", "back"],
        ["back", "back", "character"],
        ["character", "character", "character"],
        ["back", "character", "character"],
      ],
    });
    const markup = renderToStaticMarkup(
      createElement(ZhouyiResult, { record: stored(zhouyiDraft(record), "zhouyi-1") }),
    );
    deskText(markup);
    expect(markup).toContain("这件事可做吗");
    expect(record.plainText.startsWith(AGENT_PROMPT)).toBe(true);
    expect(record.plainText.endsWith(SENTENCE)).toBe(true);
    const text = formatRecord(record, "text");
    expect(text.startsWith(AGENT_PROMPT)).toBe(true);
    expect(text.trimEnd().endsWith(SENTENCE)).toBe(true);
    expect(text).toBe(`${record.plainText}\n`);
  });

  it("塔罗桌面不显示对照句，复制文本与 --format text 保留它", () => {
    const record = castTarot({
      question: "这件事可做吗",
      spread: "three",
      reversals: true,
      castAt: new Date("2026-12-01T02:00:00Z"),
      drawn: [
        { cardId: "major-0", upright: true },
        { cardId: "major-18", upright: false },
        { cardId: "major-19", upright: true },
      ],
    });
    const markup = renderToStaticMarkup(
      createElement(TarotResult, { record: stored(tarotDraft(record), "tarot-1") }),
    );
    deskText(markup);
    expect(markup).toContain("这件事可做吗");
    expect(markup).toContain("愚者");
    expect(record.plainText.startsWith(AGENT_PROMPT)).toBe(true);
    expect(record.plainText.endsWith(SENTENCE)).toBe(true);
    const text = formatRecord(record, "text");
    expect(text.startsWith("请根据下面这份记录帮助解释")).toBe(true);
    expect(text.trimEnd().endsWith(SENTENCE)).toBe(true);
    expect(text).toBe(`${record.plainText}\n`);
  });
});
