import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import { formatRecord, main } from "../cli.ts";
import { LocaleProvider } from "../i18n/context.tsx";
import { AGENT_PROMPT, AGENT_PROMPT_EN, CAVEAT_EN, CAVEAT_ZH } from "../lib/agent-prompt.ts";
import type { ReadingDraft, StoredReading } from "./types.ts";
import { castTarot, draftFieldsFromRecord as tarotDraft } from "./tarot/cast.ts";
import { TarotResult } from "./tarot/ResultView.tsx";
import { castZhouyi, draftFieldsFromRecord as zhouyiDraft } from "./zhouyi/cast.ts";
import { ZhouyiResult } from "./zhouyi/ResultView.tsx";

const SENTENCE = CAVEAT_ZH;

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

  it("英文周易桌面仍是中文经文，导出改用英文提示和对照句", () => {
    const record = castZhouyi({
      question: "这件事可做吗",
      method: "coins",
      locale: "en",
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
    const zh = castZhouyi({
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
      createElement(
        LocaleProvider,
        { initial: "en" },
        createElement(ZhouyiResult, { record: stored(zhouyiDraft(record), "zhouyi-en") }),
      ),
    );
    expect(markup).toContain("Texts to read");
    expect(markup).toContain(zh.citations[0]?.text ?? "");
    expect(markup).not.toContain(CAVEAT_EN);
    expect(markup).not.toContain(SENTENCE);
    expect(record.plainText.startsWith(AGENT_PROMPT_EN)).toBe(true);
    expect(record.plainText.endsWith(CAVEAT_EN)).toBe(true);
    expect(record.plainText).toContain(zh.citations[0]?.text ?? "");
    const text = formatRecord(record, "text");
    expect(text.startsWith(AGENT_PROMPT_EN)).toBe(true);
    expect(text.trimEnd().endsWith(CAVEAT_EN)).toBe(true);
  });

  it("英文塔罗桌面读韦特英文和牌名，不把简述当成原文", () => {
    const record = castTarot({
      question: "这件事可做吗",
      spread: "single",
      reversals: false,
      locale: "en",
      castAt: new Date("2026-12-01T02:00:00Z"),
      drawn: [{ cardId: "major-0", upright: true }],
    });
    const markup = renderToStaticMarkup(
      createElement(
        LocaleProvider,
        { initial: "en" },
        createElement(TarotResult, { record: stored(tarotDraft(record), "tarot-en") }),
      ),
    );
    expect(markup).toContain("The Fool");
    expect(markup).toContain("Folly, mania, extravagance");
    expect(markup).not.toContain("轻率、放纵");
    expect(markup).not.toContain(CAVEAT_EN);
    expect(record.plainText.startsWith(AGENT_PROMPT_EN)).toBe(true);
    expect(record.plainText.endsWith(CAVEAT_EN)).toBe(true);
    expect(record.plainText).toContain("Folly, mania, extravagance");
    expect(record.plainText).not.toContain("简述");
    expect(record.plainText).not.toContain("轻率、放纵");
  });
});

describe("CLI locale", () => {
  it("英文 --format text 以英文提示开头，并以英文对照句收束", async () => {
    const stdout: string[] = [];
    const code = await main(
      [
        "cast",
        "--question",
        "这件事可做吗",
        "--numbers",
        "8,4",
        "--format",
        "text",
        "--locale",
        "en",
      ],
      {
        stdout: (text) => stdout.push(text),
        stderr: () => {},
      },
    );
    expect(code).toBe(0);
    const text = stdout.join("");
    expect(text.startsWith(AGENT_PROMPT_EN)).toBe(true);
    expect(text.trimEnd().endsWith(CAVEAT_EN)).toBe(true);
    expect(text).toContain("这件事可做吗");
  });
});
