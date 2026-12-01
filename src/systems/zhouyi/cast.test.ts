import { describe, expect, it } from "vite-plus/test";
import { AGENT_PROMPT } from "../../lib/agent-prompt.ts";
import { castZhouyi, draftFieldsFromRecord, parseNumberPair, recordFromView } from "./cast.ts";
import { presentZhouyi } from "./present.ts";

describe("记录格式", () => {
  it("固定钱面给出与界面相同的 JSON 与纯文本", () => {
    const coinFaces = [
      ["back", "back", "back"],
      ["back", "character", "character"],
      ["character", "character", "back"],
      ["back", "back", "character"],
      ["character", "character", "character"],
      ["back", "character", "character"],
    ] as const;
    const castAt = new Date("2026-12-01T02:00:00Z");
    const record = castZhouyi({
      question: "这件事可做吗",
      method: "coins",
      coinFaces,
      castAt,
    });
    expect(record.systemId).toBe("zhouyi");
    expect(record.title).toBe("大畜之巽");
    expect(record.method).toBe("coins");
    expect(record.methodLabel).toBe("三钱法");
    expect(record.timeLabel).toBe("2026-12-01 10:00:00（北京时间）");
    expect(record.castAt).toBe(castAt.toISOString());
    expect(record.convention?.detail).toBe("字面计 2，光背计 3。");
    expect(record.citations.map((cite) => [cite.role, cite.heading])).toEqual([
      ["primary", "本卦六五"],
      ["secondary", "本卦初九"],
    ]);
    expect(record.plainText.startsWith(AGENT_PROMPT)).toBe(true);
    expect(record.plainText.endsWith("按传统读法对照记录里的原文。")).toBe(true);
    expect(record.plainText).toContain("这件事可做吗");
    expect(record.plainText).toContain("三钱法");
    expect(record.plainText).toContain("主 · 本卦六五");
    expect(record.plainText).not.toContain("不是必然的预言");
    expect(JSON.parse(JSON.stringify(record))).toEqual(record);

    const view = presentZhouyi({
      question: "这件事可做吗",
      castAt,
      detail: record.detail,
    });
    expect(record.plainText).toBe(view.plainText);
    expect(recordFromView(view, record.detail, castAt).plainText).toBe(view.plainText);
    expect(draftFieldsFromRecord(record)).toMatchObject({
      question: "这件事可做吗",
      castAt: castAt.toISOString(),
      plainText: record.plainText,
      detail: record.detail,
    });
  });

  it("三钱的钱面在核心里计爻，与界面交给 shell 的字段一致", () => {
    const coinFaces = [
      ["back", "back", "back"],
      ["character", "character", "character"],
      ["back", "character", "character"],
      ["back", "back", "character"],
      ["character", "back", "character"],
      ["character", "character", "back"],
    ] as const;
    const castAt = new Date("2026-12-01T02:00:00Z");
    const record = castZhouyi({
      question: " 摇钱 ",
      method: "coins",
      coinFaces,
      castAt,
    });
    expect(record.question).toBe("摇钱");
    expect(record.method).toBe("coins");
    expect(record.values).toEqual([9, 6, 7, 8, 7, 7]);
    expect(record.detail.coinFaces).toEqual(coinFaces.map((row) => [...row]));
    expect(record.plainText).toContain("背 背 背");
    expect(draftFieldsFromRecord(record).castAt).toBe(castAt.toISOString());
    expect(() =>
      castZhouyi({
        question: "摇钱",
        method: "coins",
        coinFaces,
        values: [6, 6, 6, 6, 6, 6],
      }),
    ).toThrow(/不一致/);
  });

  it("三钱法用加密随机生成六爻", () => {
    const record = castZhouyi({ question: "今日之事", method: "coins" });
    expect(record.values).toHaveLength(6);
    expect(record.values.every((value) => [6, 7, 8, 9].includes(value))).toBe(true);
    expect(record.detail.coinFaces).toHaveLength(6);
    expect(record.convention?.id).toBe("back-three");
    expect(record.plainText).toContain("字面计 2，光背计 3。");
    expect(record.plainText.startsWith(AGENT_PROMPT)).toBe(true);
    expect(record.citations.length).toBeGreaterThan(0);
    expect(record.plainText).toContain("今日之事");
    expect(record.plainText).toContain("三钱法");
  });

  it("两数起卦只动一爻并标出体用", () => {
    const record = castZhouyi({
      question: "两数之问",
      method: "numbers",
      numbers: { a: 8, b: 4 },
      castAt: new Date("2026-12-01T02:00:00Z"),
    });
    expect(record.methodLabel).toBe("数字起卦（梅花两数）");
    expect(record.numbers).toEqual({ a: 8, b: 4 });
    expect(record.values.filter((value) => value === 6 || value === 9)).toHaveLength(1);
    expect(record.body).not.toBeNull();
    expect(record.plainText).toContain("体：");
    expect(record.plainText).toContain("用：");
  });
});

describe("录入解析", () => {
  it("解析两个正整数", () => {
    expect(parseNumberPair("8,4")).toEqual({ a: 8, b: 4 });
    expect(parseNumberPair("8 4")).toEqual({ a: 8, b: 4 });
    expect(() => parseNumberPair("0,4")).toThrow(/正整数/);
  });
});
