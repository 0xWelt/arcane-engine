import { describe, expect, it } from "vite-plus/test";
import { executeCast, formatRecord, main, parseArgv } from "./cli.ts";
import { textFormat } from "./lib/text-format.ts";

function capture() {
  const stdout: string[] = [];
  const stderr: string[] = [];
  return {
    stdout,
    stderr,
    io: {
      stdout: (text: string) => {
        stdout.push(text);
      },
      stderr: (text: string) => {
        stderr.push(text);
      },
    },
  };
}

describe("CLI 参数", () => {
  it("缺问题或命令时打印用法并以非零退出", async () => {
    const missing = capture();
    expect(await main([], missing.io)).toBe(1);
    expect(missing.stderr.join("")).toContain("需要命令 cast");
    expect(missing.stderr.join("")).toContain("Usage:");

    const noQuestion = capture();
    expect(await main(["cast"], noQuestion.io)).toBe(1);
    expect(noQuestion.stderr.join("")).toContain("--question");

    const help = capture();
    expect(await main(["--help"], help.io)).toBe(0);
    expect(help.stdout.join("")).toContain("Usage:");
    expect(help.stderr.join("")).toBe("");
  });

  it("推断 manual 与 numbers，默认 format 为 json", () => {
    const manual = parseArgv(["cast", "--question", "可做吗", "--manual", "9,7,7,8,6,7"]);
    expect(manual).toMatchObject({
      kind: "cast",
      question: "可做吗",
      format: "json",
      system: "zhouyi",
    });
    if (manual.kind !== "cast") throw new Error("expected cast");
    expect(manual.manual).toBe("9,7,7,8,6,7");

    const sixArgs = parseArgv([
      "cast",
      "-q",
      "可做吗",
      "--method",
      "manual",
      "--manual",
      "7",
      "8",
      "9",
      "6",
      "7",
      "8",
    ]);
    expect(sixArgs).toMatchObject({ kind: "cast", manual: "7,8,9,6,7,8" });

    const numbers = parseArgv(["cast", "--question", "两数", "--numbers", "8", "4"]);
    expect(numbers).toMatchObject({ kind: "cast", numbers: "8,4" });
  });

  it("手工录入与文本格式给出大畜之巽", async () => {
    const args = [
      "cast",
      "--question",
      "这件事可做吗",
      "--manual",
      "9,7,7,8,6,7",
      "--format",
      "text",
    ];
    const run = capture();
    expect(await main(args, run.io)).toBe(0);
    const text = run.stdout.join("");
    expect(text).toContain("大畜之巽");
    expect(text).toContain("这件事可做吗");
    expect(text).toContain("主 · 本卦六五");
    expect(text).toContain("不是必然的预言");
    expect(run.stderr.join("")).toBe("");

    const parsed = parseArgv(["cast", "--question", "这件事可做吗", "--manual", "9,7,7,8,6,7"]);
    expect(parsed.kind).toBe("cast");
    if (parsed.kind !== "cast") throw new Error("expected cast");
    const record = executeCast(parsed);
    expect(record.title).toBe("大畜之巽");
    expect(JSON.parse(formatRecord(record, "json"))).toMatchObject({
      systemId: "zhouyi",
      title: "大畜之巽",
      method: "manual",
    });
    expect(formatRecord(record, "text")).toBe(textFormat(record.plainText));
    expect(formatRecord(record, "text").endsWith("\n")).toBe(true);
  });

  it("未知体系或互相冲突的方法会失败", async () => {
    const system = capture();
    expect(await main(["cast", "--question", "问", "--system", "astrology"], system.io)).toBe(1);
    expect(system.stderr.join("")).toContain("astrology");

    const conflict = capture();
    expect(
      await main(
        ["cast", "--question", "问", "--method", "coins", "--manual", "7,8,9,6,7,8"],
        conflict.io,
      ),
    ).toBe(1);
    expect(conflict.stderr.join("")).toContain("--method manual");
  });
});

describe("CLI 塔罗", () => {
  it("在标志齐全时直接抽牌，默认 json", async () => {
    const run = capture();
    expect(
      await main(
        [
          "cast",
          "--system",
          "tarot",
          "--question",
          "这件事可做吗",
          "--spread",
          "single",
          "--no-reversals",
        ],
        run.io,
      ),
    ).toBe(0);
    const record = JSON.parse(run.stdout.join(""));
    expect(record.systemId).toBe("tarot");
    expect(record.spread).toBe("single");
    expect(record.cards).toHaveLength(1);
    expect(record.cards[0].orientation).toBe("正位");
    expect(record.plainText).toContain("这件事可做吗");
    expect(run.stderr.join("")).toBe("");
  });
});
