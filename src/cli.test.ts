import { describe, expect, it } from 'vite-plus/test';
import { executeCast, formatRecord, main, parseArgv, usage } from './cli.ts';
import { textFormat } from './lib/text-format.ts';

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

describe('CLI 参数', () => {
  it('explains that text output includes the question without implying web copy parity', () => {
    expect(usage('en')).toContain('plainText, including your question');
    expect(usage('zh-Hans')).toContain('plainText，包含所问问题');
    expect(usage('en')).not.toContain('matching Copy');
    expect(usage('zh-Hans')).not.toContain('界面勾选');
  });

  it('缺问题或命令时打印用法并以非零退出', async () => {
    const missing = capture();
    expect(await main([], missing.io)).toBe(1);
    expect(missing.stderr.join('')).toContain('需要命令 cast');
    expect(missing.stderr.join('')).toContain('Usage:');

    const noQuestion = capture();
    expect(await main(['cast'], noQuestion.io)).toBe(1);
    expect(noQuestion.stderr.join('')).toContain('--question');

    const help = capture();
    expect(await main(['--help'], help.io)).toBe(0);
    expect(help.stdout.join('')).toContain('Usage:');
    expect(help.stderr.join('')).toBe('');
  });

  it('推断 numbers，默认 format 为 json，并拒绝已取消的标志', () => {
    const numbers = parseArgv(['cast', '--question', '两数', '--numbers', '8', '4']);
    expect(numbers).toMatchObject({
      kind: 'cast',
      numbers: '8,4',
      format: 'json',
      system: 'zhouyi',
    });

    const manual = parseArgv(['cast', '--question', '可做吗', '--manual', '9,7,7,8,6,7']);
    expect(manual.kind).toBe('error');
    const method = parseArgv(['cast', '--question', '可做吗', '--method', 'manual']);
    expect(method.kind).toBe('error');
    const convention = parseArgv(['cast', '--question', '可做吗', '--convention', 'emblem-back']);
    expect(convention.kind).toBe('error');
  });

  it('两数的文本格式与 plainText 相同', async () => {
    const args = ['cast', '--question', '这件事可做吗', '--numbers', '8,4', '--format', 'text'];
    const run = capture();
    expect(await main(args, run.io)).toBe(0);
    const text = run.stdout.join('');
    expect(text.startsWith('请根据下面这份记录帮助解释')).toBe(true);
    expect(text.trimEnd().endsWith('按传统读法对照记录里的原文。')).toBe(true);
    expect(text).toContain('这件事可做吗');
    expect(text).toContain('数字起卦');
    expect(text).not.toContain('不是必然的预言');
    expect(run.stderr.join('')).toBe('');

    const parsed = parseArgv(['cast', '--question', '这件事可做吗', '--numbers', '8,4']);
    expect(parsed.kind).toBe('cast');
    if (parsed.kind !== 'cast') throw new Error('expected cast');
    const record = executeCast(parsed);
    expect(record.systemId).toBe('zhouyi');
    expect(JSON.parse(formatRecord(record, 'json'))).toMatchObject({
      systemId: 'zhouyi',
      method: 'numbers',
    });
    expect(formatRecord(record, 'text')).toBe(textFormat(record.plainText));
    expect(formatRecord(record, 'text').endsWith('\n')).toBe(true);
  });

  it('未知体系或互相冲突的方法会失败', async () => {
    const system = capture();
    expect(await main(['cast', '--question', '问', '--system', 'astrology'], system.io)).toBe(1);
    expect(system.stderr.join('')).toContain('astrology');

    const conflict = capture();
    expect(
      await main(
        ['cast', '--question', '问', '--method', 'coins', '--numbers', '8,4'],
        conflict.io,
      ),
    ).toBe(1);
    expect(conflict.stderr.join('')).toContain('--method numbers');
  });
});

describe('CLI 塔罗', () => {
  it('在标志齐全时直接抽牌，默认 json', async () => {
    const run = capture();
    expect(
      await main(
        [
          'cast',
          '--system',
          'tarot',
          '--question',
          '这件事可做吗',
          '--spread',
          'single',
          '--no-reversals',
        ],
        run.io,
      ),
    ).toBe(0);
    const record = JSON.parse(run.stdout.join(''));
    expect(record.systemId).toBe('tarot');
    expect(record.spread).toBe('single');
    expect(record.cards).toHaveLength(1);
    expect(record.cards[0].orientation).toBe('正位');
    expect(record.plainText).toContain('这件事可做吗');
    expect(record.plainText.startsWith('请根据下面这份记录帮助解释')).toBe(true);
    expect(record.plainText.endsWith('按传统读法对照记录里的原文。')).toBe(true);
    expect(run.stderr.join('')).toBe('');
  });

  it('塔罗 --format text 以提示开头，并以对照句收束', async () => {
    const args = [
      'cast',
      '--system',
      'tarot',
      '--question',
      '这件事可做吗',
      '--spread',
      'single',
      '--no-reversals',
      '--format',
      'text',
    ];
    const run = capture();
    expect(await main(args, run.io)).toBe(0);
    const text = run.stdout.join('');
    expect(text.startsWith('请根据下面这份记录帮助解释')).toBe(true);
    expect(text.trimEnd().endsWith('按传统读法对照记录里的原文。')).toBe(true);
    expect(text).toContain('这件事可做吗');
    expect(run.stderr.join('')).toBe('');
  });
});
