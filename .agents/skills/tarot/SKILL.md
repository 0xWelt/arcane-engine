---
name: tarot
description: >
  用 Arcane Engine 抽取并解释标准 Rider-Waite-Smith 七十八张塔罗。在有人要抽塔罗、读牌阵、问正逆位，或要查阅韦特《塔罗图解钥匙》的牌义时使用。
  说明如何读一条塔罗记录、正条与附录和简述如何分开、何种问题去查 reference/。
  命令行与界面用法见 Arcane Engine 起卦 skill。引擎只交抽出的牌和当读的文本，不写命辞。
---

# 塔罗

解释一次已经抽出的 Rider–Waite–Smith 牌。引擎交出牌、正逆位和应当阅读的英文，不写命辞。解释在记录之后由人或 agent 写出。这是传统牌义对照，不是预言，也不能代替医疗、法律或财务意见。

命令和界面见 [Arcane Engine 起卦](../arcane-engine/SKILL.md)。牌组、韦特原文、牌阵、逆位和版权在 `reference/`。

## 何时用

有人要抽塔罗、读牌阵、问正逆位，或要核对韦特 1910 年书里的占卜义。已有记录或追问沿用原阵。只有明确要新抽牌时，才按入口 skill 选择对话或亲手操作。单纯查义不用抽牌。

## 记录里读什么

| 字段 | 用法 |
| --- | --- |
| `question` | 所问。一次一事。 |
| `spread` / `positions` | `single` 单张，或 `three` 加上 `past-present-future`（过去／现在／未来）或 `situation-advice-outcome`（现状／建议／结果）。 |
| `reversalsAllowed` | 假则全部按正位，即使牌面数据里写了逆位。 |
| `cards` | 位置、牌名、`upright`。三张按数组顺序，就是位置顺序。 |
| `readingNote` | 固定说明：读韦特第三部；简述是仓库短注；附录收在参照里。 |
| `citations` | 当读。每条有 `heading`、英文 `text`、`gloss`、`textKind`。 |
| `support` | 附录里的对照句，可与当读一起看。 |
| `source` | 书名与版本。 |
| `caveat` | 短句，只出现在 `plainText` 和 `--format text` 的末尾，不出现在结果桌面上。解释以当读原文为主。 |
| `plainText` | 开头是请 agent 帮助解释的提示，接着是所问、牌阵、位置和当读，末尾是 `caveat`。与 `--format text` 相同。英文记录用英文提示、英文牌名和韦特英文，不附简述。 |
| `locale` | `zh-Hans` 或 `en`。旧记录可以没有这一字段。 |

`textKind: principal` 是第三部正条。`textKind: additional` 只在正条没有逆位段落时出现：圣杯二逆位，英文是附录的 Passion，不得说成正条。

`gloss` 和中文牌名不是韦特的话，不得写成「韦特说」。中文牌名选用通行的 RWS 中文，异称见 [reference/06-中英术语.md](reference/06-中英术语.md)。英文与 `src/systems/tarot/data/cards.json`、[reference/02-韦特占卜义.md](reference/02-韦特占卜义.md) 一致。冲突时以英文正条为准。英文记录不收入简述，以免把它当成韦特的英文。

## 按问题打开哪一份 reference

| 问题 | 文件 |
| --- | --- |
| 78 张的结构、力量 VIII 与正义 XI、为何没有牌图 | [reference/01-牌组结构.md](reference/01-牌组结构.md) |
| 某一张的正条、逆位、附录、仓库简述 | [reference/02-韦特占卜义.md](reference/02-韦特占卜义.md) |
| 单张、三张怎么读；凯尔特十字和书中另外两种阵的步骤 | [reference/03-牌阵与实操.md](reference/03-牌阵与实操.md) |
| 逆位从哪来、哪些牌写「意思不变」、圣杯二 | [reference/04-正逆位.md](reference/04-正逆位.md) |
| 1910 年书、维基文库、什么没有收进仓库 | [reference/05-书目与版权.md](reference/05-书目与版权.md) |
| 中英牌名、正逆位、牌阵，以及哪些中文是异称 | [reference/06-中英术语.md](reference/06-中英术语.md) |

## 默认读法

引擎只实现单张和三张。三张按位置顺序读，不调换。单张不使用三张的位置名。

正位读正条正位，逆位读正条逆位。原文写 the same 或 unaltered 的，逆位不是好坏对调。圣杯二没有正条逆位，逆位只用附录并标明附义。附录与正条常常不一致；正条在时，附录只作 `support`。

凯尔特十字、四十二张、三十五张在牌阵篇，依据韦特第三部 §7 至 §9。引擎没有这些阵。不要用多次单张拼成十字。不要把未实现的阵写进程序，除非一次做完并测试。

## 写成一次解释

1. 先写所问、牌阵、位置。三张先过去或现状，再中间，再未来或结果。
2. 每张先引 `citations.text`。并列的几种读法都留下，不单留顺耳的半句。`gloss` 只帮助抓住大意。
3. 把词落到所问的情境：倾向、态度、宜注意的方面。有利的句子不是保证。Death、The Tower 不说成必然的人身灾祸。宝剑十的正条写明它并不是一张特别表示横死的牌。
4. 原词里的肤色、婚况或贬抑人称，说明是 1910 年的用词，不安到问事者身上。
5. 一次抽牌对应这一次所问。

牌阵篇里的三张和凯尔特十字是固定牌面的算例，不是一次真实问事。

## 界限

- 不编造牌义，不把现代中文塔罗书的句子说成韦特。那些书不收进仓库。
- 不写命辞、预言或神秘评论。
- 中文牌名和简述是仓库自撰。
- 不改力量 VIII、正义 XI 的 RWS 顺序。对外牌名 Strength、Judgement；韦特原题 Fortitude、The Last Judgment 留在 `waiteTitle`。
- 不假装引擎出示了 Pamela Colman Smith 的牌图。画面散文没有收进 `cards.json`，不当成当读。
- 抽完再看辞。看过之后不关闭逆位、不重抽。
