import {
  castTarot,
  type PositionSchemeId,
  type SpreadId,
  type TarotRecord,
} from "./systems/tarot/cast.ts";
import { parsePositions, parseSpread } from "./systems/tarot/spreads.ts";
import { CONVENTIONS, type ConventionId } from "./systems/zhouyi/present.ts";
import {
  castZhouyi,
  parseLineValues,
  parseNumberPair,
  type ZhouyiMethod,
  type ZhouyiRecord,
} from "./systems/zhouyi/cast.ts";

export const USAGE = `Arcane Engine — 起卦或抽牌，打印一份结构化记录。
引擎不写命辞、预言或编造的文本。

Usage:
  npx arcane-engine cast --question "<text>" [options]
  vp run cast -- --question "<text>" [options]

Options:
  --question, -q <text>     必填。所问的事。
  --system <id>             zhouyi（默认）或 tarot
  --format <json|text>      json（默认）或 text
  -h, --help                显示此说明

周易（--system zhouyi）:
  --method <name>           coins（默认，三钱法）| numbers | manual
  --manual <v1,v2,v3,v4,v5,v6>
                            六个爻值，由初爻到上爻。
                            6 老阴, 7 少阳, 8 少阴, 9 老阳。
                            也可写成六个分开的数字。
  --numbers <A,B>           数字起卦 / 梅花两数的两个正整数。
  --convention <id>         emblem-back（默认）或 character-back

塔罗（--system tarot）:
  --spread <name>           three（默认，三张）或 single（单张）
  --positions <id>          三张立场：past-present-future（默认）
                            或 situation-advice-outcome
  --reversals <on|off>      是否允许逆位（默认 on）
  --no-reversals            与 --reversals off 相同

默认输出 JSON，形状与可视化界面保存的记录相同：这次起卦或抽牌、
当读的文本，以及 plainText。引擎不生成解释。
详见 AGENTS.md、.agents/skills/arcane-engine/SKILL.md，
以及各体系 skill。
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
      conventionProvided: boolean;
      spread?: SpreadId;
      positions?: PositionSchemeId;
      reversals?: boolean;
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

function takeTokens(
  args: string[],
  start: number,
  flag: string,
  needed: number,
): { values: string[]; next: number } {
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

function parseReversals(raw: string): boolean {
  const value = raw.trim().toLowerCase();
  if (["on", "true", "yes", "1", "allow", "allowed"].includes(value)) return true;
  if (["off", "false", "no", "0", "deny", "none"].includes(value)) return false;
  throw new Error(`--reversals 只能是 on 或 off，收到 ${raw}`);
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
  let conventionProvided = false;
  let spread: SpreadId | undefined;
  let positions: PositionSchemeId | undefined;
  let reversals: boolean | undefined;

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
          return {
            kind: "error",
            message: `--method 只能是 coins、numbers 或 manual，收到 ${value}`,
          };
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
          return {
            kind: "error",
            message: `--convention 只能是 emblem-back 或 character-back，收到 ${value}`,
          };
        }
        conventionId = value;
        conventionProvided = true;
        i = taken.next;
        continue;
      }
      if (arg === "--spread" || arg.startsWith("--spread=")) {
        const taken = takeTokens(args, i, "--spread", 1);
        spread = parseSpread(taken.values.join(" "));
        i = taken.next;
        continue;
      }
      if (arg === "--positions" || arg.startsWith("--positions=")) {
        const taken = takeTokens(args, i, "--positions", 1);
        positions = parsePositions(taken.values.join(" "));
        i = taken.next;
        continue;
      }
      if (arg === "--no-reversals") {
        reversals = false;
        i += 1;
        continue;
      }
      if (arg === "--reversals") {
        if (i + 1 < args.length && !args[i + 1].startsWith("-")) {
          reversals = parseReversals(args[i + 1]);
          i += 2;
        } else {
          reversals = true;
          i += 1;
        }
        continue;
      }
      if (arg.startsWith("--reversals=")) {
        reversals = parseReversals(arg.slice("--reversals=".length));
        i += 1;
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

  if (
    command === undefined &&
    question === undefined &&
    manual === undefined &&
    numbers === undefined &&
    method === undefined &&
    spread === undefined &&
    positions === undefined &&
    reversals === undefined
  ) {
    return { kind: "error", message: "需要命令 cast，或传入 --question。" };
  }

  return {
    kind: "cast",
    question,
    method,
    manual,
    numbers,
    format,
    system,
    conventionId,
    conventionProvided,
    spread,
    positions,
    reversals,
  };
}

function validateCast(parsed: Extract<ParsedCli, { kind: "cast" }>): string | undefined {
  if (!parsed.question?.trim()) {
    return "需要问题（--question）。";
  }
  if (parsed.system !== "zhouyi" && parsed.system !== "tarot") {
    return `未知体系：${parsed.system}。可用：zhouyi、tarot。`;
  }
  if (parsed.system === "tarot") {
    if (parsed.method || parsed.manual || parsed.numbers || parsed.conventionProvided) {
      return "塔罗不使用 --method、--manual、--numbers 或 --convention。";
    }
    return undefined;
  }
  if (parsed.spread || parsed.positions || parsed.reversals !== undefined) {
    return "周易不使用 --spread、--positions 或 --reversals。";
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

export type CastRecord = ZhouyiRecord | TarotRecord;

export function executeCast(parsed: Extract<ParsedCli, { kind: "cast" }>): CastRecord {
  if (parsed.system === "tarot") {
    return castTarot({
      question: parsed.question ?? "",
      spread: parsed.spread,
      positions: parsed.positions,
      reversals: parsed.reversals,
    });
  }
  const method = inferredMethod(parsed) ?? "coins";
  return castZhouyi({
    question: parsed.question ?? "",
    method,
    conventionId: parsed.conventionId,
    values: parsed.manual ? parseLineValues(parsed.manual) : undefined,
    numbers: parsed.numbers ? parseNumberPair(parsed.numbers) : undefined,
  });
}

export function formatRecord(record: CastRecord, format: "json" | "text"): string {
  if (format === "text")
    return record.plainText.endsWith("\n") ? record.plainText : `${record.plainText}\n`;
  return `${JSON.stringify(record, null, 2)}\n`;
}

export async function main(
  argv: string[] = process.argv.slice(2),
  io: CliIo = defaultIo,
): Promise<number> {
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
