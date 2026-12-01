import { CONVENTIONS, type ConventionId } from "./systems/zhouyi/present.ts";
import {
  castZhouyi,
  parseLineValues,
  parseNumberPair,
  type ZhouyiMethod,
  type ZhouyiRecord,
} from "./systems/zhouyi/cast.ts";

export const USAGE = `Arcane Engine — cast a question and print a structured record.
The engine does not write fortunes, predictions, or invented texts.

Usage:
  npx arcane-engine cast --question "<text>" [options]
  npm run cast -- --question "<text>" [options]

Options:
  --question, -q <text>     Required. The question being asked.
  --method <name>           coins (default, 三钱法) | numbers | manual
  --manual <v1,v2,v3,v4,v5,v6>
                            Six line values, initial line first.
                            6 老阴, 7 少阳, 8 少阴, 9 老阳.
                            Also accepts six separate numbers.
  --numbers <A,B>           Two positive integers for 数字起卦 / 梅花两数.
  --format <json|text>      json (default) or text
  --system <id>             zhouyi (default; only system today)
  --convention <id>         emblem-back (default) | character-back
  -h, --help                Show this help

The JSON record is the same shape the visual app keeps: the cast, the
texts to read, and a plainText field. Interpretation is not generated.
See AGENTS.md and .agents/skills/zhouyi/SKILL.md.
`;

export interface CliIo {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

const defaultIo: CliIo = {
  stdout: (text) => {
    process.stdout.write(text);
  },
  stderr: (text) => {
    process.stderr.write(text);
  },
};

export type ParsedCli =
  | { kind: "help" }
  | { kind: "error"; message: string }
  | {
      kind: "cast";
      question?: string;
      method?: ZhouyiMethod;
      manual?: string;
      numbers?: string;
      format: "json" | "text";
      system: string;
      conventionId: ConventionId;
    };

function isConventionId(value: string): value is ConventionId {
  return CONVENTIONS.some((item) => item.id === value);
}

function isMethod(value: string): value is ZhouyiMethod {
  return value === "coins" || value === "numbers" || value === "manual";
}

function looksLikeLauncher(arg: string): boolean {
  return /(?:^|[/\\])(?:cli\.(?:ts|js)|arcane-engine(?:\.js)?)$/.test(arg);
}

export function normalizeArgv(argv: string[]): string[] {
  const args = argv[0] === "--" ? argv.slice(1) : argv;
  let start = 0;
  while (start < args.length && looksLikeLauncher(args[start])) start += 1;
  return args.slice(start);
}

function takeTokens(args: string[], start: number, flag: string, needed: number): { values: string[]; next: number } {
  const current = args[start];
  const prefix = `${flag}=`;
  const gathered: string[] = [];
  let index = start;
  if (current.startsWith(prefix)) {
    const inline = current.slice(prefix.length);
    if (inline) gathered.push(inline);
    index += 1;
  } else {
    index += 1;
  }
  while (gathered.length < needed && index < args.length && !args[index].startsWith("-")) {
    gathered.push(args[index]);
    index += 1;
  }
  if (gathered.length === 0) {
    throw new Error(`${flag} 需要一个参数`);
  }
  return { values: gathered, next: index };
}

export function parseArgv(argv: string[]): ParsedCli {
  const args = normalizeArgv(argv);
  let command: string | undefined;
  let question: string | undefined;
  let method: ZhouyiMethod | undefined;
  let manual: string | undefined;
  let numbers: string | undefined;
  let format: "json" | "text" = "json";
  let system = "zhouyi";
  let conventionId: ConventionId = "emblem-back";

  let i = 0;
  while (i < args.length) {
    const arg = args[i];
    if (arg === "-h" || arg === "--help" || arg === "help") {
      return { kind: "help" };
    }
    if (!arg.startsWith("-") && command === undefined && i === 0) {
      command = arg;
      i += 1;
      continue;
    }
    try {
      if (arg === "--question" || arg.startsWith("--question=") || arg === "-q") {
        const flag = arg === "-q" ? "-q" : "--question";
        const taken = takeTokens(args, i, flag, 1);
        question = taken.values.join(" ");
        i = taken.next;
        continue;
      }
      if (arg === "--method" || arg.startsWith("--method=")) {
        const taken = takeTokens(args, i, "--method", 1);
        const value = taken.values.join(" ");
        if (!isMethod(value)) {
          return { kind: "error", message: `--method 只能是 coins、numbers 或 manual，收到 ${value}` };
        }
        method = value;
        i = taken.next;
        continue;
      }
      if (arg === "--manual" || arg.startsWith("--manual=")) {
        const taken = takeTokens(args, i, "--manual", 6);
        manual = taken.values.join(",");
        i = taken.next;
        continue;
      }
      if (arg === "--numbers" || arg.startsWith("--numbers=")) {
        const taken = takeTokens(args, i, "--numbers", 2);
        numbers = taken.values.join(",");
        i = taken.next;
        continue;
      }
      if (arg === "--format" || arg.startsWith("--format=")) {
        const taken = takeTokens(args, i, "--format", 1);
        const value = taken.values.join(" ");
        if (value !== "json" && value !== "text") {
          return { kind: "error", message: `--format 只能是 json 或 text，收到 ${value}` };
        }
        format = value;
        i = taken.next;
        continue;
      }
      if (arg === "--system" || arg.startsWith("--system=")) {
        const taken = takeTokens(args, i, "--system", 1);
        system = taken.values.join(" ");
        i = taken.next;
        continue;
      }
      if (arg === "--convention" || arg.startsWith("--convention=")) {
        const taken = takeTokens(args, i, "--convention", 1);
        const value = taken.values.join(" ");
        if (!isConventionId(value)) {
          return { kind: "error", message: `--convention 只能是 emblem-back 或 character-back，收到 ${value}` };
        }
        conventionId = value;
        i = taken.next;
        continue;
      }
    } catch (error) {
      return { kind: "error", message: error instanceof Error ? error.message : String(error) };
    }
    return { kind: "error", message: `未知参数：${arg}` };
  }

  if (command !== undefined && command !== "cast") {
    return { kind: "error", message: `未知命令：${command}` };
  }

  if (command === undefined && question === undefined && manual === undefined && numbers === undefined && method === undefined) {
    return { kind: "error", message: "需要命令 cast，或传入 --question。" };
  }

  return { kind: "cast", question, method, manual, numbers, format, system, conventionId };
}

function validateCast(parsed: Extract<ParsedCli, { kind: "cast" }>): string | undefined {
  if (!parsed.question?.trim()) {
    return "需要问题（--question）。";
  }
  if (parsed.system !== "zhouyi") {
    return `未知体系：${parsed.system}。目前只有 zhouyi。`;
  }
  const method = inferredMethod(parsed);
  if (!method) {
    return "无法判断起卦方法。请使用 --method coins、--method numbers 或 --method manual。";
  }
  if (method === "manual" && !parsed.manual) {
    return "手工录入需要 --manual 六个爻值，例如 --manual 7,8,9,6,7,8。";
  }
  if (method === "numbers" && !parsed.numbers) {
    return "数字起卦需要 --numbers 两个正整数，例如 --numbers 8,4。";
  }
  if (method === "coins" && parsed.manual) {
    return "三钱法不使用 --manual。若要按爻值录入，请加上 --method manual。";
  }
  if (method === "coins" && parsed.numbers) {
    return "三钱法不使用 --numbers。若要用两数起卦，请加上 --method numbers。";
  }
  if (method === "manual" && parsed.numbers) {
    return "手工录入不使用 --numbers。";
  }
  if (method === "numbers" && parsed.manual) {
    return "数字起卦不使用 --manual。";
  }
  return undefined;
}

function inferredMethod(parsed: Extract<ParsedCli, { kind: "cast" }>): ZhouyiMethod | undefined {
  if (parsed.method) return parsed.method;
  if (parsed.manual && !parsed.numbers) return "manual";
  if (parsed.numbers && !parsed.manual) return "numbers";
  if (!parsed.manual && !parsed.numbers) return "coins";
  return undefined;
}

export function executeCast(parsed: Extract<ParsedCli, { kind: "cast" }>): ZhouyiRecord {
  const method = inferredMethod(parsed) ?? "coins";
  return castZhouyi({
    question: parsed.question ?? "",
    method,
    conventionId: parsed.conventionId,
    values: parsed.manual ? parseLineValues(parsed.manual) : undefined,
    numbers: parsed.numbers ? parseNumberPair(parsed.numbers) : undefined,
  });
}

export function formatRecord(record: ZhouyiRecord, format: "json" | "text"): string {
  if (format === "text") return record.plainText.endsWith("\n") ? record.plainText : `${record.plainText}\n`;
  return `${JSON.stringify(record, null, 2)}\n`;
}

export async function main(argv: string[] = process.argv.slice(2), io: CliIo = defaultIo): Promise<number> {
  const parsed = parseArgv(argv);
  if (parsed.kind === "help") {
    io.stdout(USAGE.endsWith("\n") ? USAGE : `${USAGE}\n`);
    return 0;
  }
  if (parsed.kind === "error") {
    io.stderr(`${parsed.message}\n\n${USAGE}`);
    return 1;
  }
  const problem = validateCast(parsed);
  if (problem) {
    io.stderr(`${problem}\n\n${USAGE}`);
    return 1;
  }
  try {
    const record = executeCast(parsed);
    io.stdout(formatRecord(record, parsed.format));
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    io.stderr(`${message}\n\n${USAGE}`);
    return 1;
  }
}
