# Arcane Engine

[![GitHub stars](https://img.shields.io/github/stars/0xWelt/arcane-engine?style=social)](https://github.com/0xWelt/arcane-engine)
[![GitHub forks](https://img.shields.io/github/forks/0xWelt/arcane-engine?style=social)](https://github.com/0xWelt/arcane-engine/fork)
[![License: MIT](https://img.shields.io/badge/License-MIT-lightgrey.svg)](https://github.com/0xWelt/arcane-engine/blob/main/LICENSE)

A modular engine for divinatory systems. Zhouyi first; more to come.

![Arcane Engine](docs/Arcane-Engine.png)

Cast one question, keep a structured record, and leave the reading to a person. The engine does not write fortunes, predictions, or commentary. Hexagram texts are bundled. History stays in the browser. There is no account and no server.

## Run

```bash
npm install
npm run dev
```

The dev server listens on port **43123**.

```bash
npm test
npm run build
npm run preview
```

`npm run build` writes a static site to `dist/`. Any static file server can host it. After the page loads, it does not need a network.

## Zhouyi

Default method: **三钱法**. Six throws, initial line first.

- 背 = 3 (少), 字 = 2 (多). This arithmetic does not change.
- Before a cast, choose which physical side is 背. The default is: national emblem or blank back = 背 (3); denomination or inscribed side = 字 (2). The choice is stored in this browser and written into the result.
- 3 backs = 9 old yang, moving, becomes yin.
- 2 backs and 1 character = 8 young yin, still.
- 1 back and 2 characters = 7 young yang, still.
- 3 characters = 6 old yin, moving, becomes yang.
- Throws use `crypto.getRandomValues`. You can also type six physical throws by hand.

Optional method: **数字起卦 / 梅花两数**. 先天数 are 乾 1, 兑 2, 离 3, 震 4, 巽 5, 坎 6, 艮 7, 坤 8. The upper trigram is A mod 8, the lower is B mod 8, and a remainder of 0 counts as 8. The moving line is (A+B) mod 6, and a remainder of 0 counts as 6. Exactly one line moves. 体 and 用 are labeled with their 五行 and are not turned into a generated reading. This path is not Zhu Xi's multi-line system.

When the cast is the three-coin method, the texts to read follow Zhu Xi, 《易学启蒙·考变占》:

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

卦辞, 彖, 大象, and the relevant 小象 stay on screen under **参照**. They do not replace the selected texts. Times are shown in Asia/Shanghai.

The line under the coin setting quotes 《蒙》: 「初筮告，再三渎，渎则不告。」 It is a reminder, not a lock.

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

## Add a system

A system is a `DivinationSystem` in `src/systems/types.ts`: an id, a name, a one-line summary, a cast panel, and a result view. The result's `plainText` is what **复制结果** copies. `detail` is opaque to the shell.

1. Add `src/systems/<id>/` with the cast logic and the two React views.
2. Export a `DivinationSystem`.
3. Append it to the array in `src/systems/registry.ts`.

Do not generate an interpretation. Return the cast and the texts a person should read. Do not add a backend, accounts, or a network call at runtime.

Brand files live in `docs/`: `logo.png` (square mark, also the favicon), `logo-mark.png`, `Arcane-Engine.png`, and `social.png` (1280×640). Do not redraw them.

## Repo Status

<!-- Repobeats: no real embed id yet. Replace this comment with the chart from https://repobeats.axiom.co. Do not invent a hash. -->

## Contributors

This project exists thanks to all the people who contribute.

<a href="https://github.com/0xWelt/arcane-engine/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=0xWelt/arcane-engine" />
</a>

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=0xWelt/arcane-engine&type=Date)](https://star-history.com/#0xWelt/arcane-engine&Date)

## License

[MIT](LICENSE) © 2026 Hao Ding
