# AGENTS

本文件是给 agent 的仓库入口。人从 [README.md](README.md) 开始。

怎么用命令行和界面，见 [.agents/skills/arcane-engine/SKILL.md](.agents/skills/arcane-engine/SKILL.md)。各体系怎么读一条记录、按什么规则解释，见该体系的 skill。原文、起卦或抽牌的步骤、异文和书目在同目录的 `reference/`：

- [.agents/skills/zhouyi/SKILL.md](.agents/skills/zhouyi/SKILL.md)，材料在 [.agents/skills/zhouyi/reference/](.agents/skills/zhouyi/reference/)
- [.agents/skills/tarot/SKILL.md](.agents/skills/tarot/SKILL.md)，材料在 [.agents/skills/tarot/reference/](.agents/skills/tarot/reference/)

不要把某一体系的细则整段写进本文件或 README。

## 引擎做什么

Arcane Engine 为一问起卦或抽牌，然后交出结构化记录：方法、图象（本卦／之卦／变爻，或牌阵与正逆位）、应当阅读的文本，以及可复制的 `plainText`。命令行与可视化界面共用同一套核心，同一份记录形状。

引擎不得编造经文或牌义，也不得写命辞、预言或神秘评论。得到记录之后，按对应 skill 由你或问者自己解释。解释是传统读法，不是预言，也不能代替医疗、法律或财务意见。

时间按 Asia/Shanghai 标记。随机起卦与抽牌使用 `crypto.getRandomValues`。

## 命令行（提要）

安装依赖后：

```bash
npm run cast -- --question "这件事可做吗"
npm run cast -- --system tarot --question "这件事可做吗"
```

默认输出 JSON。构建后可用 `npx arcane-engine cast …`。标志齐全时不进入交互；缺项或冲突则以非零状态退出。完整例子与记录字段见用法 skill。

`npm run dev`（端口 **43123**）是给人用的桌面，不是 agent 的默认路径。

## 增加体系

新体系放在 `src/systems/<id>/`，并在 `src/systems/registry.ts` 登记，与现有体系并列。

1. 起卦或抽牌、选辞、JSON 与 `plainText` 写在无 React、无 DOM 的 TypeScript 里，供命令行引用。
2. 界面只复用这套核心，不要在 UI 里另写一套规则。
3. 导出 `DivinationSystem`（见 `src/systems/types.ts`），并接好 `--system <id>`。
4. 解释规则写入 `.agents/skills/<id>/SKILL.md`，给 agent 在拿到记录之后使用。原文和步骤放进同目录的 `reference/`，不写进 README，也不把 skill 写成课程。用法 skill 只补充如何调用。`.claude/skills` 是指向 `../.agents/skills` 的符号链接，不要改成普通目录。
5. 不要生成解释。只交记录和应当阅读的文本。运行时不要加后端、账户或网络请求。署名用 0xWelt，不要用本名。
