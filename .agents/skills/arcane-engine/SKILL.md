---
name: Arcane Engine 起卦
description: >
  说明如何用 Arcane Engine 起卦或抽牌：可视化桌面（npm run dev）与命令行（npm run cast / npx arcane-engine cast）。
  在需要运行本仓库、选择体系、阅读 JSON 或纯文本记录，或把记录交给各体系 skill 作解释时使用。
  不含周易或塔罗的方法细则、选辞表或牌义表。
---

# Arcane Engine 起卦

本 skill 只说明产品怎么用。拿到记录之后如何解释，见各体系的解释手册；原文和步骤在该手册旁边的 `reference/`：

- 周易：[.agents/skills/zhouyi/SKILL.md](../zhouyi/SKILL.md)，原文与步骤在 [reference/](../zhouyi/reference/)
- 塔罗：[.agents/skills/tarot/SKILL.md](../tarot/SKILL.md)，原文与步骤在 [reference/](../tarot/reference/)

仓库级约束见 [AGENTS.md](../../../AGENTS.md)。给人看的产品介绍见 [README.md](../../../README.md)。

引擎只交起卦或抽牌的记录，以及应当阅读的文本。不写命辞、预言或神秘评论。不要编造经文或牌义。

## 可视化桌面

人在浏览器里看卦画或牌阵：

```bash
npm install
npm run dev
```

开发服务器监听 **43123** 端口。先写下所问（一次一件事），再选择体系（周易或塔罗），按该体系的面板起卦或抽牌。结果出现在「结果」一栏，可点「复制结果」得到与命令行 `--format text` 相同的 `plainText`。历史只存在这台浏览器的 `localStorage`，不会送到别处。时间按 Asia/Shanghai 显示，标记为北京时间。

构建静态站点：

```bash
npm test
npm run build
npm run preview
```

`npm run build` 把静态文件写到 `dist/`。页面加载之后不再需要网络。

若有人把复制的记录或命令行 JSON 贴进对话，请按记录解释，不要擅自重摇，也不要补上记录里没有的原文。

## 命令行（agent 默认路径）

在仓库目录安装依赖之后：

```bash
npm run cast -- --question "这件事可做吗"
```

默认输出 JSON。标志已经齐全时，不会进入交互提问；缺必填项或标志冲突时，打印用法并以非零状态退出。

构建之后，也可用：

```bash
npx arcane-engine cast --question "这件事可做吗"
```

### 共用标志

- `--question` / `-q`：所问的事，必填。
- `--system`：`zhouyi`（默认）或 `tarot`。
- `--format`：`json`（默认）或 `text`（只打印 `plainText`）。
- `-h` / `--help`：打印用法。

### 周易

```bash
npm run cast -- --question "这件事可做吗"
npm run cast -- --question "这件事可做吗" --method coins --format json
npm run cast -- --question "这件事可做吗" --method numbers --numbers 8,4
npm run cast -- --question "这件事可做吗" --method manual --manual 9,7,7,8,6,7
npm run cast -- --question "这件事可做吗" --manual 9 7 7 8 6 7 --format text
```

`--method` 为 `coins`（默认，三钱法）、`numbers` 或 `manual`。只给 `--manual` 或只给 `--numbers` 时，会推断方法。`--convention emblem-back`（默认）或 `character-back` 只用于三钱法，记录哪一面为背。方法细则见周易 skill。

### 塔罗

```bash
npm run cast -- --system tarot --question "这件事可做吗"
npm run cast -- --system tarot --question "这件事可做吗" --spread three --positions past-present-future
npm run cast -- --system tarot --question "这件事可做吗" --spread single --no-reversals
npm run cast -- --system tarot --question "这件事可做吗" --reversals off --format text
```

`--spread` 为 `three`（默认，三张）或 `single`（单张）。三张的 `--positions` 为 `past-present-future`（默认，过去／现在／未来）或 `situation-advice-outcome`（现状／建议／结果）。逆位默认允许；`--no-reversals` 或 `--reversals off` 则全部正位。牌义与读法见塔罗 skill。

## 记录怎么用

成功的 `cast` 在 `--format json` 时打印一个对象。各体系都会有：

- `systemId`、`question`、`castAt`（ISO-8601）、`timeLabel`（Asia/Shanghai）
- `title`、`method`、`methodLabel`
- `citations`：当读的文本（主辞／辅辞，或该张牌的原文与简述）
- `caveat`、`plainText`、`detail`

周易记录还有本卦／之卦／变爻、`readingNote`（所用规则）和 `support`（参照，不替换当读）。塔罗记录还有牌阵、立场、正逆位和韦特原文出处。具体字段以当次 JSON 为准。

解释时：用 `citations` 作为当读；不要添加记录里没有的经文或牌义；解释本身由人或 agent 按对应 skill 写出，不是引擎生成的。
