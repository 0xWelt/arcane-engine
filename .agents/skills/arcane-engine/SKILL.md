---
name: Arcane Engine 起卦
description: >
  说明如何用 Arcane Engine 起卦或抽牌：可视化桌面（vp dev）与命令行（vp run cast / npx arcane-engine cast）。
  在需要运行本仓库、选择体系、阅读 JSON 或纯文本记录，或把记录交给各体系 skill 作解释时使用。
  不含周易或塔罗的方法细则、选辞表或牌义表。
---

# Arcane Engine 起卦

本 skill 只说明产品怎么用。拿到记录之后如何解释，用自动载入的各体系 skill；长材料在该 skill 的 `reference/`。

仓库的使用与开发约束见 [AGENTS.md](../../../AGENTS.md)。该文件不列 skill 名单。给人看的产品介绍见 [README.md](../../../README.md)。

引擎只交起卦或抽牌的记录，以及应当阅读的文本。不写命辞、预言或神秘评论。不要编造经文或牌义。

## 可视化桌面

人在浏览器里看卦画或牌阵：

```bash
vp install
vp dev
```

开发服务器监听 **43123** 端口，页面在该端口的根路径。页面先是门厅，从这里进入周易或塔罗。每个体系是一间自己的房间：所问、起法、图象、当读和复制都在那间房间里。顶栏可以换房间，也可以把配色设为浅色、深色或跟随系统，并在配色旁边切换语言。语言是 `zh-Hans` 与 `en`，记在 `localStorage` 的 `arcane-engine.locale`。没有保存过的选择时，浏览器语言以 `zh` 开头则用简体中文，否则用英文。切换后整页立刻改语言，不必重载。点「复制结果」得到的文字与命令行 `--format text` 相同，开头请 agent 按记录帮助解释；换语言之后再复制，用的是新语言。历史只存在这台浏览器的 `localStorage`，不会送到别处。打开一条旧记录会进入它所属的房间。时间按 Asia/Shanghai 显示，中文标北京时间，英文标 Beijing time。

已发布的桌面在 <https://0xwelt.github.io/arcane-engine/>。生产构建的 `base` 是 `/arcane-engine/`。

构建静态站点：

```bash
vp test
vp run build
vp run preview
```

`vp run build` 把静态站点写到 `dist/`，并打包命令行。页面加载之后不再需要网络。

若有人把复制的记录或命令行 JSON 贴进对话，请按记录解释，不要擅自重摇，也不要补上记录里没有的原文。

## 命令行（agent 默认路径）

在仓库目录安装依赖之后：

```bash
vp run cast -- --question "这件事可做吗"
```

默认输出 JSON。标志已经齐全时，不会进入交互提问；缺必填项或标志冲突时，打印用法并以非零状态退出。

构建之后，也可用：

```bash
npx arcane-engine cast --question "这件事可做吗"
```

### 共用标志

- `--question` / `-q`：所问的事，必填。
- `--system`：`zhouyi`（默认）或 `tarot`。
- `--locale`：`zh-Hans`（默认）或 `en`。决定栏目名、`plainText` 和 `--format text` 的语言。命令行不跟随浏览器。
- `--format`：`json`（默认）或 `text`（只打印 `plainText`）。
- `-h` / `--help`：打印用法。加上 `--locale en` 时用法本身也是英文。

### 周易

```bash
vp run cast -- --question "这件事可做吗"
vp run cast -- --question "这件事可做吗" --method coins --format json
vp run cast -- --question "这件事可做吗" --method numbers --numbers 8,4
vp run cast -- --question "这件事可做吗" --numbers 8,4 --format text
```

`--method` 为 `coins`（默认，三钱法）或 `numbers`（两数）。只给 `--numbers` 时，会推断为两数。三钱一次摇完六爻，字面计 2、光背计 3，记录里写明这个对应。方法细则见周易 skill。

### 塔罗

```bash
vp run cast -- --system tarot --question "这件事可做吗"
vp run cast -- --system tarot --question "这件事可做吗" --spread three --positions past-present-future
vp run cast -- --system tarot --question "这件事可做吗" --spread single --no-reversals
vp run cast -- --system tarot --question "这件事可做吗" --reversals off --format text
```

`--spread` 为 `three`（默认，三张）或 `single`（单张）。三张的 `--positions` 为 `past-present-future`（默认，过去／现在／未来）或 `situation-advice-outcome`（现状／建议／结果）。逆位默认允许；`--no-reversals` 或 `--reversals off` 则全部正位。牌义与读法见塔罗 skill。

## 记录怎么用

成功的 `cast` 在 `--format json` 时打印一个对象。各体系都会有：

- `systemId`、`question`、`castAt`（ISO-8601）、`timeLabel`（Asia/Shanghai）
- `title`、`method`、`methodLabel`
- `citations`：当读的文本（主辞／辅辞，或该张牌的原文与简述）
- `caveat`、`plainText`、`detail`

`plainText` 开头是请 agent 帮助解释的提示，接着是所问、方法、位置和当读，末尾是一句对照原文的短句。这句只在 `plainText` 和 `--format text` 里，不出现在结果桌面上。语言跟随 `--locale` 或桌面当时的语言：英文记录用英文提示和英文短句。周易的卦爻辞在两种语言里都是中文，英文只换栏目名。塔罗的当读在两种语言里都是韦特英文；英文记录用英文牌名，不附中文简述。旧记录没有 `locale` 字段时仍可读，桌面按当前语言重绘。

周易记录还有本卦／之卦／变爻、`readingNote`（所用规则）和 `support`（参照，可与当读对照）。塔罗记录还有牌阵、立场、正逆位和韦特原文出处。中英术语以 `src/i18n/glossary.ts` 为准，分写在周易与塔罗 skill 的 reference 里。具体字段以当次 JSON 为准。

解释时：用 `citations` 作为当读；按对应 skill 写出解释，并只使用记录里已有的经文或牌义。
