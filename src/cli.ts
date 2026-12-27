import { agentCommand } from './local/commands.ts';
import { readLimited } from './local/protocol.ts';
import { MAX_QUESTION } from './lib/record.ts';
import { productName } from './branding.ts';
import type { Locale } from './i18n/locale.ts';
import { pick } from './i18n/locale.ts';
import { textFormat } from './lib/text-format.ts';
import {
  castTarot,
  type PositionSchemeId,
  type SpreadId,
  type TarotRecord,
} from './systems/tarot/cast.ts';
import { parsePositions, parseSpread } from './systems/tarot/spreads.ts';
import {
  castZhouyi,
  parseNumberPair,
  type ZhouyiMethod,
  type ZhouyiRecord,
} from './systems/zhouyi/cast.ts';

export function usage(locale: Locale = 'zh-Hans'): string {
  if (locale === 'en') {
    return `${productName('en')} — cast a hexagram or draw cards, and print a structured record.
plainText opens by asking an agent to interpret from the texts in the record.

Usage:
  arcane-engine cast (--question "<text>" | --question-stdin) [options]
  arcane-engine connect --invite PUBLIC_KEY [--agent codex|claude-code|local]
                        [--timeout seconds] [--dev-port port]
  arcane-engine wait <session>
  arcane-engine status <session> <request-id>
  arcane-engine reply <session> <request-id> < interpretation.txt
  arcane-engine cancel <session>

Options:
  --question, -q <text>     Question (required for cast).
  --system <id>             zhouyi (default) or tarot
  --locale <zh-Hans|en>     Language of labels and plainText. Default: zh-Hans
  --format <json|text>      json (default) or text
  -h, --help                Show this help

Zhouyi (--system zhouyi):
  --method <name>           coins (default, three-coin method) | numbers (two numbers)
  --numbers <A,B>           Two positive integers supplied by the asker.
                            The first sets the upper trigram, the second the lower.

On the coins, the character side counts as 2 and the plain back as 3. Six lines are thrown in one cast.

Tarot (--system tarot):
  --spread <name>           three (default, three-card) or single
  --positions <id>          For three cards: past-present-future (default)
                            or situation-advice-outcome
  --reversals <on|off>      Whether reversed cards are allowed (default on)
  --no-reversals            Same as --reversals off

connect opens a local communication channel (macOS/Linux, 900s by default, 1–3600s).
Use the current tab’s public invitation. Keep wait open until disconnect or expiry. It streams one JSON line per reading. reply reads plain text from stdin.
Use --dev-port only with a separate loopback test page. See docs/usage.md.
From a checkout run vp run build, then vp exec node bin/arcane-engine.js <command>.
--format text prints the record’s plainText, including your question.
See AGENTS.md, .agents/skills/arcane-engine/SKILL.md,
and the skill for each system.
`;
  }
  return `${productName('zh-Hans')} — 起卦或抽牌，打印一份结构化记录。
plainText 开头请 agent 按记录里的原文帮助解释。

Usage:
  arcane-engine cast (--question "<text>" | --question-stdin) [options]
  arcane-engine connect --invite PUBLIC_KEY [--agent codex|claude-code|local]
                        [--timeout seconds] [--dev-port port]
  arcane-engine wait <session>
  arcane-engine status <session> <request-id>
  arcane-engine reply <session> <request-id> < interpretation.txt
  arcane-engine cancel <session>

Options:
  --question, -q <text>     所问的事（cast 必填）。
  --system <id>             zhouyi（默认）或 tarot
  --locale <zh-Hans|en>     记录用词的语言。默认 zh-Hans
  --format <json|text>      json（默认）或 text
  -h, --help                显示此说明

周易（--system zhouyi）:
  --method <name>           coins（默认，三钱法）| numbers（两数）
  --numbers <A,B>           两个正整数，由问者给出。
                            第一个定上卦，第二个定下卦。

三钱的字面计 2、光背计 3，一次摇完六爻。

塔罗（--system tarot）:
  --spread <name>           three（默认，三张）或 single（单张）
  --positions <id>          三张立场：past-present-future（默认）
                            或 situation-advice-outcome
  --reversals <on|off>      是否允许逆位（默认 on）
  --no-reversals            与 --reversals off 相同

connect 启动本机通信（macOS/Linux，默认 900 秒，可设 1–3600 秒）。
使用原标签页的公开邀请，保持 wait 到断开或到期，每局接收一行 JSON，reply 从标准输入读取解读。
--dev-port 仅供独立回环页面测试。详见 docs/usage.md。
在仓库运行 vp run build 后用 vp exec node bin/arcane-engine.js <命令>。
--format text 输出记录中的 plainText，包含所问问题。
详见 AGENTS.md、.agents/skills/arcane-engine/SKILL.md，
以及各体系 skill。
`;
}

export const USAGE = usage('zh-Hans');

export interface CliIo {
  stdout: (text: string) => unknown;
  stderr: (text: string) => void;
}

const defaultIo: CliIo = {
  stdout: (text) =>
    new Promise<void>((resolve, reject) => {
      // A failed write invokes its callback and then emits an error (e.g. EPIPE).
      process.stdout.once('error', reject);
      process.stdout.write(text, (error) => {
        if (error) return reject(error);
        process.stdout.off('error', reject);
        resolve();
      });
    }),
  stderr: (text) => {
    process.stderr.write(text);
  },
};

export type ParsedCli =
  | { kind: 'help' }
  | { kind: 'error'; message: string }
  | {
      kind: 'cast';
      stdin?: boolean;
      question?: string;
      method?: ZhouyiMethod;
      numbers?: string;
      format: 'json' | 'text';
      system: string;
      spread?: SpreadId;
      positions?: PositionSchemeId;
      reversals?: boolean;
      locale: Locale;
    };

function isMethod(value: string): value is ZhouyiMethod {
  return value === 'coins' || value === 'numbers';
}

function looksLikeLauncher(arg: string): boolean {
  return /(?:^|[/\\])(?:cli\.(?:ts|js)|arcane-engine(?:\.js)?)$/.test(arg);
}

export function normalizeArgv(argv: string[]): string[] {
  const args = argv[0] === '--' ? argv.slice(1) : argv;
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
  while (gathered.length < needed && index < args.length && !args[index].startsWith('-')) {
    gathered.push(args[index]);
    index += 1;
  }
  if (gathered.length === 0) {
    throw new Error(`${flag} 需要一个参数`);
  }
  return { values: gathered, next: index };
}

export function parseLocaleFlag(raw: string): Locale {
  const value = raw.trim();
  if (value === 'zh-Hans' || value === 'zh' || value === 'zh-CN') return 'zh-Hans';
  if (value === 'en' || value.toLowerCase().startsWith('en-')) return 'en';
  throw new Error(`--locale 只能是 zh-Hans 或 en，收到 ${raw}`);
}

function parseReversals(raw: string): boolean {
  const value = raw.trim().toLowerCase();
  if (['on', 'true', 'yes', '1', 'allow', 'allowed'].includes(value)) return true;
  if (['off', 'false', 'no', '0', 'deny', 'none'].includes(value)) return false;
  throw new Error(`--reversals 只能是 on 或 off，收到 ${raw}`);
}

export function parseArgv(argv: string[]): ParsedCli {
  const args = normalizeArgv(argv);
  let command: string | undefined;
  let stdin = false;
  let question: string | undefined;
  let method: ZhouyiMethod | undefined;
  let numbers: string | undefined;
  let format: 'json' | 'text' = 'json';
  let system = 'zhouyi';
  let spread: SpreadId | undefined;
  let positions: PositionSchemeId | undefined;
  let reversals: boolean | undefined;
  let locale: Locale = 'zh-Hans';

  let i = 0;
  while (i < args.length) {
    const arg = args[i];
    if (arg === '-h' || arg === '--help' || arg === 'help') {
      return { kind: 'help' };
    }
    if (!arg.startsWith('-') && command === undefined && i === 0) {
      command = arg;
      i += 1;
      continue;
    }
    if (arg === '--question-stdin') {
      stdin = true;
      i++;
      continue;
    }
    try {
      if (arg === '--question' || arg.startsWith('--question=') || arg === '-q') {
        const flag = arg === '-q' ? '-q' : '--question';
        const taken = takeTokens(args, i, flag, 1);
        question = taken.values.join(' ');
        i = taken.next;
        continue;
      }
      if (arg === '--method' || arg.startsWith('--method=')) {
        const taken = takeTokens(args, i, '--method', 1);
        const value = taken.values.join(' ');
        if (!isMethod(value)) {
          return {
            kind: 'error',
            message: `--method 只能是 coins 或 numbers，收到 ${value}`,
          };
        }
        method = value;
        i = taken.next;
        continue;
      }
      if (
        arg === '--manual' ||
        arg.startsWith('--manual=') ||
        arg === '--convention' ||
        arg.startsWith('--convention=')
      ) {
        return {
          kind: 'error',
          message: '三钱法一次摇完六爻，字面计 2、光背计 3。两数起卦用 --numbers。',
        };
      }
      if (arg === '--numbers' || arg.startsWith('--numbers=')) {
        const taken = takeTokens(args, i, '--numbers', 2);
        numbers = taken.values.join(',');
        i = taken.next;
        continue;
      }
      if (arg === '--format' || arg.startsWith('--format=')) {
        const taken = takeTokens(args, i, '--format', 1);
        const value = taken.values.join(' ');
        if (value !== 'json' && value !== 'text') {
          return { kind: 'error', message: `--format 只能是 json 或 text，收到 ${value}` };
        }
        format = value;
        i = taken.next;
        continue;
      }
      if (arg === '--locale' || arg.startsWith('--locale=')) {
        const taken = takeTokens(args, i, '--locale', 1);
        locale = parseLocaleFlag(taken.values.join(' '));
        i = taken.next;
        continue;
      }
      if (arg === '--system' || arg.startsWith('--system=')) {
        const taken = takeTokens(args, i, '--system', 1);
        system = taken.values.join(' ');
        i = taken.next;
        continue;
      }
      if (arg === '--spread' || arg.startsWith('--spread=')) {
        const taken = takeTokens(args, i, '--spread', 1);
        spread = parseSpread(taken.values.join(' '));
        i = taken.next;
        continue;
      }
      if (arg === '--positions' || arg.startsWith('--positions=')) {
        const taken = takeTokens(args, i, '--positions', 1);
        positions = parsePositions(taken.values.join(' '));
        i = taken.next;
        continue;
      }
      if (arg === '--no-reversals') {
        reversals = false;
        i += 1;
        continue;
      }
      if (arg === '--reversals') {
        if (i + 1 < args.length && !args[i + 1].startsWith('-')) {
          reversals = parseReversals(args[i + 1]);
          i += 2;
        } else {
          reversals = true;
          i += 1;
        }
        continue;
      }
      if (arg.startsWith('--reversals=')) {
        reversals = parseReversals(arg.slice('--reversals='.length));
        i += 1;
        continue;
      }
    } catch (error) {
      return { kind: 'error', message: error instanceof Error ? error.message : String(error) };
    }
    return { kind: 'error', message: `未知参数：${arg}` };
  }

  if (stdin && question !== undefined)
    return { kind: 'error', message: '--question / --question-stdin' };
  if (command !== undefined && command !== 'cast') {
    return { kind: 'error', message: `未知命令：${command}` };
  }

  if (
    command === undefined &&
    !stdin &&
    question === undefined &&
    numbers === undefined &&
    method === undefined &&
    spread === undefined &&
    positions === undefined &&
    reversals === undefined
  ) {
    return { kind: 'error', message: '需要命令 cast，或传入 --question。' };
  }

  return {
    kind: 'cast',
    ...(stdin ? { stdin } : {}),
    question,
    method,
    numbers,
    format,
    system,
    spread,
    positions,
    reversals,
    locale,
  };
}

function validateCast(parsed: Extract<ParsedCli, { kind: 'cast' }>): string | undefined {
  const locale = parsed.locale;
  if (parsed.question && parsed.question.length > MAX_QUESTION) return '--question max 4096';
  if (!parsed.question?.trim()) {
    return pick(locale, '需要问题（--question）。', 'A question is required (--question).');
  }
  if (parsed.system !== 'zhouyi' && parsed.system !== 'tarot') {
    return pick(
      locale,
      `未知体系：${parsed.system}。可用：zhouyi、tarot。`,
      `Unknown system: ${parsed.system}. Use zhouyi or tarot.`,
    );
  }
  if (parsed.system === 'tarot') {
    if (parsed.method || parsed.numbers) {
      return pick(
        locale,
        '塔罗请用 --spread、--positions 与 --reversals。',
        'For Tarot, use --spread, --positions, and --reversals.',
      );
    }
    return undefined;
  }
  if (parsed.spread || parsed.positions || parsed.reversals !== undefined) {
    return pick(
      locale,
      '周易请用 --method 与 --numbers。',
      'For Zhouyi, use --method and --numbers.',
    );
  }
  const method = inferredMethod(parsed);
  if (!method) {
    return pick(
      locale,
      '无法判断起卦方法。请使用 --method coins 或 --method numbers。',
      'The cast method is missing. Use --method coins or --method numbers.',
    );
  }
  if (method === 'numbers' && !parsed.numbers) {
    return pick(
      locale,
      '数字起卦需要 --numbers 两个正整数，例如 --numbers 8,4。',
      'A two-number cast needs --numbers, two positive integers, for example --numbers 8,4.',
    );
  }
  if (method === 'coins' && parsed.numbers) {
    return pick(
      locale,
      '两数起卦请加上 --method numbers。',
      'A two-number cast needs --method numbers.',
    );
  }
  return undefined;
}

function inferredMethod(parsed: Extract<ParsedCli, { kind: 'cast' }>): ZhouyiMethod | undefined {
  if (parsed.method) return parsed.method;
  if (parsed.numbers) return 'numbers';
  return 'coins';
}

export type CastRecord = ZhouyiRecord | TarotRecord;

export function executeCast(parsed: Extract<ParsedCli, { kind: 'cast' }>): CastRecord {
  if (parsed.system === 'tarot') {
    return castTarot({
      question: parsed.question ?? '',
      spread: parsed.spread,
      positions: parsed.positions,
      reversals: parsed.reversals,
      locale: parsed.locale,
    });
  }
  const method = inferredMethod(parsed) ?? 'coins';
  return castZhouyi({
    question: parsed.question ?? '',
    method,
    numbers: parsed.numbers ? parseNumberPair(parsed.numbers) : undefined,
    locale: parsed.locale,
  });
}

export function formatRecord(record: CastRecord, format: 'json' | 'text'): string {
  if (format === 'text') return textFormat(record.plainText);
  return `${JSON.stringify(record, null, 2)}\n`;
}

function localeOfArgv(argv: string[]): Locale {
  const args = normalizeArgv(argv);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    try {
      if (arg === '--locale' && args[index + 1] && !args[index + 1].startsWith('-')) {
        return parseLocaleFlag(args[index + 1]);
      }
      if (arg.startsWith('--locale=')) return parseLocaleFlag(arg.slice('--locale='.length));
    } catch {
      return 'zh-Hans';
    }
  }
  return 'zh-Hans';
}

export async function main(
  argv: string[] = process.argv.slice(2),
  io: CliIo = defaultIo,
): Promise<number> {
  const args = normalizeArgv(argv);
  if (
    ['connect', 'wait', 'reply', 'status', 'cancel'].includes(args[0]) &&
    !args.includes('--help') &&
    !args.includes('-h')
  ) {
    try {
      if (!['darwin', 'linux'].includes(process.platform)) {
        io.stderr(
          '本机连接仅支持 macOS 与 Linux。请使用网页复制或 cast。 Connection requires macOS or Linux. Use Copy or cast instead.\n',
        );
        return 1;
      }
      await agentCommand(args, io.stdout);
      return 0;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      const diagnostics: Record<string, string> = {
        EADDRINUSE:
          '43124 已占用。请先关闭原会话。 Port busy. Close your existing session or use manual copy.',
        EACCES: '本机通信权限被拒绝。 Local communication denied.',
        EPERM: '当前环境不允许本机通信。 Local communication blocked.',
        ENOENT: '未找到会话。 Check the session ID, account and temporary directory.',
        ECONNREFUSED: '会话已停止。 Session unavailable.',
        ECONNRESET: '会话已断开或到期。 Disconnected or expired.',
        ACK_UNKNOWN:
          '已输出记录但回执未确认。 Check status SESSION ID before retrying wait or reply.',
        EPIPE: '输出管道已关闭。 Retry wait on the same session after checking stdout.',
      };
      io.stderr(
        (code && Object.hasOwn(diagnostics, code)
          ? code + ' ' + diagnostics[code]
          : '本机会话失败。请检查构建、参数和会话状态，勿重抽。 Check build, command and session. Do not redraw.') +
          '\n',
      );
      return 1;
    }
  }
  const parsed = parseArgv(argv);
  if (parsed.kind === 'help') {
    const helpLocale = localeOfArgv(argv);
    const text = usage(helpLocale);
    await io.stdout(text.endsWith('\n') ? text : `${text}\n`);
    return 0;
  }
  if (parsed.kind === 'error') {
    io.stderr(`${parsed.message}\n\n${usage(localeOfArgv(argv))}`);
    return 1;
  }
  if (parsed.stdin) {
    try {
      parsed.question = (await readLimited(process.stdin)).trim();
    } catch {
      io.stderr('Invalid question input.\n');
      return 1;
    }
  }
  const problem = validateCast(parsed);
  if (problem) {
    io.stderr(`${problem}\n\n${usage(parsed.locale)}`);
    return 1;
  }
  try {
    const record = executeCast(parsed);
    await io.stdout(formatRecord(record, parsed.format));
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    io.stderr(`${message}\n\n${usage(parsed.locale)}`);
    return 1;
  }
}
