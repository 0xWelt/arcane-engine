# AGENTS

This file is the repo-level guide for agents. Humans start at [README.md](README.md). Zhouyi methods, Zhu Xi's reading rules, and text-provenance notes live in [.agents/skills/zhouyi/SKILL.md](.agents/skills/zhouyi/SKILL.md).

## What the engine does

Arcane Engine casts a question and returns a structured record: the method, the figures (本卦 / 之卦 / 变爻), the texts that should be read, and a `plainText` field. The same record shape is used by the command line and the visual app.

The engine must not invent 经文, invent 爻象, or write fortunes, predictions, or mystical commentary. After you have the record, interpret it yourself from the selected texts, following the skill. That interpretation is traditional 象数 / 义理, not prophecy, and not a substitute for medical, legal, or financial advice.

## Command line

From a clone, after `npm install`:

```bash
npm run cast -- --question "这件事可做吗"
```

JSON is the default output (for agents). After `npm run build`, the same command is available as:

```bash
npx arcane-engine cast --question "这件事可做吗"
```

### Examples

```bash
# 三钱法 (default). Cryptographic coin throws.
npm run cast -- --question "这件事可做吗"
npm run cast -- --question "这件事可做吗" --method coins --format json

# 数字起卦 / 梅花两数. Two positive integers, exactly one moving line.
npm run cast -- --question "这件事可做吗" --method numbers --numbers 8,4

# Six typed line values, initial line first: 6 老阴, 7 少阳, 8 少阴, 9 老阳.
npm run cast -- --question "这件事可做吗" --method manual --manual 9,7,7,8,6,7
npm run cast -- --question "这件事可做吗" --manual 9 7 7 8 6 7

# Plain text instead of JSON (same content as the app's 复制结果).
npm run cast -- --question "这件事可做吗" --manual 9,7,7,8,6,7 --format text
```

`--system zhouyi` is accepted and is the default. It is the only system today. `--convention emblem-back` (default) or `--convention character-back` applies only to 三钱法 and records which physical face is 背.

If a required argument is missing, or flags conflict, the CLI prints usage and exits with a non-zero status. It does not prompt.

`npm run dev` (port **43123**) is the human desk, not the agent path: one question, a method, figures, a copyable record, and history in `localStorage`.

## Record shape

A successful `cast` with `--format json` prints one object. Important fields:

- `systemId`, `question`, `castAt` (ISO-8601), `timeLabel` (Asia/Shanghai)
- `title` (for example 大畜之巽), `method`, `methodLabel`
- `values` and `rows` (six lines, initial line first)
- `original`, `changed` (number, name, alias, lower, upper, bits)
- `readingNote` — which Zhu Xi rule (or 数字起卦 note) selected the texts
- `citations` — the texts to read, each with `role` (`primary` / `secondary`), `heading`, and `text`
- `support` — 参照 texts (卦辞, 彖, 大象, 小象). They do not replace `citations`.
- `body` — 体 / 用 labels for 数字起卦 only; not a generated reading
- `caveat`, `plainText`, `detail`

`--format text` prints `plainText` only. Use `citations` as the texts to read. Do not add 经文 that is not in the record.

## How to interpret

1. Run the CLI (or accept a record pasted from the visual app).
2. Open [.agents/skills/zhouyi/SKILL.md](.agents/skills/zhouyi/SKILL.md).
3. Interpret from the selected texts and, where useful, 象数 / 义理. Do not invent lines or statements.

## Adding a system

A system lives under `src/systems/<id>/`.

1. Put casting, text selection, and the record (JSON + `plainText`) in plain TypeScript with no React or DOM, so the CLI can import it.
2. Reuse that core from any visual views. Do not duplicate the rules in the UI.
3. Export a `DivinationSystem` (see `src/systems/types.ts`) and append it to the array in `src/systems/registry.ts`.
4. Wire a CLI path (`--system <id>`).
5. Do not generate an interpretation. Return the cast and the texts a person or agent should read. Do not add a backend, accounts, or a network call at runtime.
