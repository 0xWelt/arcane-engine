---
name: zhouyi
description: >
  Cast and interpret a Zhouyi / I Ching (周易) reading with Arcane Engine.
  Use when someone asks to 起卦, 算卦, 解卦, consult the Yijing, or read
  卦辞 and 爻辞. Covers 三钱法, 数字起卦 / 梅花两数, manual six-line entry,
  朱熹《易学启蒙·考变占》七条, text provenance, and how to interpret the
  engine's record without inventing 经文 or writing fortunes.
---

# Zhouyi

Arcane Engine casts a Zhouyi question and returns a structured record. The engine does not write fortunes, predictions, or commentary. Do not invent 爻象 or 经文. Read what the record already selected, then interpret.

This is traditional 象数 / 义理, not prophecy, and not a substitute for medical, legal, or financial advice.

## How an agent casts and interprets

1. Run the CLI from a repo checkout after `npm install`. JSON is the default:

```bash
npm run cast -- --question "这件事可做吗"
```

After `npm run build`, `npx arcane-engine cast --question "这件事可做吗"` works the same way. Flags, default output, and the shared record shape are in [AGENTS.md](../../../AGENTS.md).

Useful methods:

```bash
npm run cast -- --question "这件事可做吗" --method coins
npm run cast -- --question "这件事可做吗" --method numbers --numbers 8,4
npm run cast -- --question "这件事可做吗" --method manual --manual 9,7,7,8,6,7
npm run cast -- --question "这件事可做吗" --manual 9,7,7,8,6,7 --format text
```

2. Take the record as given. `citations` (当读) are the texts to read. `support` (参照) may inform the reading but does not replace 当读. `plainText` is the same copyable record the visual app produces.
3. Interpret from those texts and, where useful, 象数 / 义理. Do not add 卦辞 or 爻辞 that are not in the record. Do not present the result as a guaranteed prediction.

The engine does not write fortunes. The interpretation is written after the record exists, by the agent or the person, not by the core, the CLI, or the visual app.

## How a person uses the visual app

```bash
npm install
npm run dev
```

The desk listens on port **43123**. Write one question, choose a method, and read the figures and the selected texts on screen. **复制结果** copies the same `plainText` record. History stays in this browser's `localStorage`.

A person may paste that record (or the CLI JSON) into a conversation and ask for interpretation. Treat a pasted record the same way: do not recast unless they ask, and do not invent texts that are not in it.

Times are shown in Asia/Shanghai.

## 三钱法

Default method. Six throws, initial line first.

- 背 = 3 (少), 字 = 2 (多). This arithmetic does not change.
- Before a cast, choose which physical side is 背. The default is: national emblem or blank back = 背 (3); denomination or inscribed side = 字 (2). In the visual app the choice is stored in this browser and written into the result. The CLI default is the same convention (`--convention emblem-back`); `--convention character-back` reverses the faces.
- 3 backs = 9 old yang, moving, becomes yin.
- 2 backs and 1 character = 8 young yin, still.
- 1 back and 2 characters = 7 young yang, still.
- 3 characters = 6 old yin, moving, becomes yang.
- Programmatic throws use `crypto.getRandomValues`. A person can also type six physical throws by hand in the visual app; that is still 三钱法 and is recorded as `method: coins` with the faces.

The line under the coin setting in the app quotes 《蒙》：「初筮告，再三渎，渎则不告。」 It is a reminder, not a lock.

## 手工录入

The CLI `--method manual` (or `--manual` without `--method`) accepts six line values, initial line first: 6 老阴, 7 少阳, 8 少阴, 9 老阳. There are no coin faces. Texts to read follow the same Zhu Xi rules as 三钱法.

```bash
npm run cast -- --question "这件事可做吗" --manual 9,7,7,8,6,7
```

## 数字起卦 / 梅花两数

先天数 are 乾 1, 兑 2, 离 3, 震 4, 巽 5, 坎 6, 艮 7, 坤 8. The upper trigram is A mod 8, the lower is B mod 8, and a remainder of 0 counts as 8. The moving line is (A+B) mod 6, and a remainder of 0 counts as 6. Exactly one line moves. 体 and 用 are labeled with their 五行 and are not turned into a generated reading. This path is not Zhu Xi's multi-line system. The text to read is that one moving line of the original hexagram.

```bash
npm run cast -- --question "这件事可做吗" --method numbers --numbers 8,4
```

## 朱熹七条

When the cast is 三钱法 or six typed line values, the texts to read follow Zhu Xi, 《易学启蒙·考变占》:

| Moving lines | What is read |
| --- | --- |
| 0 | 本卦卦辞. 内卦为贞, 外卦为悔. |
| 1 | That line of the original hexagram. |
| 2 | Both moving lines of the original. The upper one is primary. |
| 3 | Both hexagram statements. 本卦为贞, 之卦为悔. If the initial line moves, this is 前十卦 and the original statement is primary. Otherwise it is 后十卦 and the changed statement is primary. |
| 4 | The two still lines of the changed hexagram. The lower one is primary. |
| 5 | The one still line of the changed hexagram. |
| 6 | 用九 if the original is 乾, 用六 if it is 坤, otherwise the changed hexagram's 卦辞. |

The 前十 / 后十 split is the line-position summary in 张尔岐《蒿庵闲话》 of the chart in 《易学启蒙》. It matches the order 胡方平 gives for 乾 and 坤 in 《易学启蒙通释》: every trio that includes the initial line is in the first ten.

卦辞, 彖, 大象, and the relevant 小象 stay in the record under 参照 / `support`. They do not replace the selected texts.

## 解卦

- Start from `citations` (当读). The primary citation is the main text; a secondary citation is auxiliary.
- You may consult `support` (彖, 大象, 小象, and unused 卦辞) and the figures (本卦, 之卦, 变爻, and 体用 when present).
- Do not invent 爻象 or 经文. If a needed sentence is not in the record, say so; do not fill the gap from memory as if the engine had produced it.
- Keep the register of traditional interpretation. Do not write a fortune as if the engine had spoken it, and do not treat the reading as a substitute for medical, legal, or financial judgment.

## Texts

The 64 hexagrams, including every 卦辞, all six 爻辞, 用九 / 用六, 彖, 大象, and 小象, come from the [Wikisource 《周易》](https://zh.wikisource.org/wiki/周易) hexagram pages fetched on 2026-12-01. The page's main lemma is the default. Where the page records an alternate and that alternate is the received reading (often also the same page's 象, or the Wikisource 《周易/彖》 and 《周易/小象》 pages), the bundle uses the alternate. Characters are in Simplified Chinese. 乾 is not rewritten as 干. The hexagram name 遯 is written 遁.

No line was left blank, and none was invented to fill a gap. These places still follow the Wikisource hexagram page where a common received edition differs:

- 履上九, 「考详」. Received editions often read 「考祥」.
- 同人九五, 「号啕」. Often 「号咷」.
- 大有上九, 「自天佑之」. The page notes 「右」; received editions often read 「祐」.
- 大有六五象, 「明辨晰」. Often 「明辨晢」.
- 大畜九三, 「利艰贞，吉。日闲舆卫」. Often 「利艰贞。曰闲舆卫」, without 「吉」.
- 坎六四象, 「刚柔济」. Often 「刚柔际」.
- 萃卦辞 does not open with 「亨」. Received editions often do.
- 涣初六 includes 「悔亡」. Received editions often omit it.
- 节九二象 has no 「凶」. Received editions often include it in the image text. The line statement itself has 「凶」.
- 坤卦辞 is punctuated 「先迷后得主。利西南得朋……安贞，吉。」 Other received punctuations group 「主利」 differently.
- 乾卦辞 is punctuated 「元亨。利贞。」
- 乾彖 is 「保合大和」. The Wikisource page notes 「一作太和」. Received editions often read 「太和」.

The bundled file is `src/systems/zhouyi/data/hexagrams.json`. King Wen order and the 经文 in that file must not be invented or rewritten to match another edition unless a later, explicit data change says so.
