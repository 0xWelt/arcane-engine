# AGENTS

本文件给开发和运行本仓库的 agent。人从 [README.md](README.md) 开始。

解释规则在 `.agents/skills/`，由 skill 机制自动载入。某一体系的长材料在该 skill 的 `reference/`。不要把某一体系的细则整段写进本文件或 README。

## 使用

Arcane Engine 为一问起卦或抽牌，然后交出结构化记录：方法、图象（本卦／之卦／变爻，或牌阵与正逆位）、应当阅读的文本，以及可复制的 `plainText`。命令行与可视化界面共用同一套核心，同一份记录形状。

引擎不得编造经文或牌义，也不得写命辞、预言或神秘评论。得到记录之后，用该体系自动载入的 skill 解释，或由问者自己解释。解释是传统读法，不是预言，也不能代替医疗、法律或财务意见。

时间按 Asia/Shanghai 标记。随机起卦与抽牌使用 `crypto.getRandomValues`。

已有结果先复用。在仓库运行 `vp install --frozen-lockfile` 和 `vp run build` 后，Agent 用命令行。

```bash
vp exec node bin/arcane-engine.js cast --question "这件事可做吗"
vp exec node bin/arcane-engine.js cast --system tarot --question "这件事可做吗"
```

直接读 stdout 的单份 JSON。已有记录可在官网导入。本机连接按官网的固定 `/connect/` 说明在首次提问前启动原生 Bridge，详见[使用指引](docs/usage.md)。

`vp dev`（端口 **43123**）是给人用的桌面，不是 agent 的默认路径。

## 开发

### 公共约定

- 约定式提交（Conventional Commits），格式为 `type(scope): 描述`，描述可以用中文。commit 和 PR 标题都用这个格式。类型用 `feat`、`fix`、`docs`、`chore`、`refactor`、`test`、`ci`、`style`。例如：`feat(ui): put ritual objects on the Zhouyi and Tarot stages`。
- 每个任务在仓库根目录的 `.worktrees/` 下用独立 worktree，自包含，项目相关内容写在仓库内。
- 默认从分支开 PR，并请 review。本仓库开出的 PR 由开发 agent 自审，检查通过后 squash 合入并删除分支，不要留着开放。
- 合并使用 squash and merge，并删除分支。
- 行宽统一为 100。

原生 Bridge 在 `native/`，按 `rust-toolchain.toml` 和 `Cargo.lock` 构建。在该目录运行 `cargo fmt --all -- --check`、`cargo clippy --workspace --all-targets --locked -- -D warnings`、`cargo test --workspace --locked` 和 `cargo build --release --locked`。发行与验收见[使用指引](docs/usage.md#本地调试--local-development)。

网页与开发 CLI 的工具链是 [Vite+](https://viteplus.dev)（`vp`）。安装、检查、测试、构建、开发服务器和其余脚本都从 `vp` 进入。

```bash
vp install
vp check
vp test
vp run build
vp dev
vp run preview
vp exec node bin/arcane-engine.js cast --question "这件事可做吗"
```

`vp check` 做格式、lint 与类型检查。格式化用 Oxfmt，lint 用 Oxlint。`vp test` 与 `vp dev` 是内建命令。`vp run build` 跑构建脚本：`vp build` 写出静态站点，`vp exec node scripts/build-cli.mjs` 打包命令行。`vp run <script>` 跑 `package.json` 里的其它脚本。

格式是单引号、`trailingComma: 'all'`、`printWidth: 100`。lint 打开 react、typescript、oxc，以及 `vite-plus/prefer-vite-plus-imports`。

生产构建的 `base` 是 `/arcane-engine/`，对应 GitHub Pages 项目站点 <https://0xwelt.github.io/arcane-engine/>。`vp dev` 仍从 `http://localhost:43123/` 提供页面。`vp build` 只写出网页；Pages 工作流上传这份 `dist`，并带上一份 `404.html`，刷新客户端路径时仍打开同一张桌面。

依赖更新由 Renovate 按 Asia/Shanghai 处理。每周一凌晨把 minor、patch、pin、digest 合成一个 PR，检查通过后自动 squash 合入；lockfile 维护同样自动合入。需要人工审核的 major 更新与 vite-plus 锁步组随时开 PR，审核后 squash 合入。`vite-plus`、`@voidzero-dev/vite-plus-core` 与 pin 住的 `vitest` 必须锁步升级，单独分组，人工审核后合入。

开出或更新 pull request 之后，盯住这次的 CI，直到通过。检查失败就查原因并修好，不要把红着的 PR 放着不管。检查通过后按上面的约定 squash 合入并删除分支。

新体系放在 `src/systems/<id>/`，并在 `src/systems/registry.ts` 登记，与现有体系并列。

1. 起卦或抽牌、选辞、JSON 与 `plainText` 写在无 React、无 DOM 的 TypeScript 里，供命令行引用。
2. 界面只复用这套核心，不要在 UI 里另写一套规则。
3. 导出 `DivinationSystem`（见 `src/systems/types.ts`），并接好 `--system <id>`。
4. 解释规则写入 `.agents/skills/<id>/SKILL.md`，给 agent 在拿到记录之后使用。原文和步骤放进同目录的 `reference/`。不要把 skill 写成给人上课的课程，也不要把细则写进 README。用法 skill 只写如何调用引擎。`.claude/skills` 是指向 `../.agents/skills` 的符号链接，不要改成普通目录。
5. 不要在引擎里生成解释。只交记录和应当阅读的文本。官网是唯一前端，用户复制完整启动指令前不探测本机。只联系固定的限时回环服务，核对本页临时密钥和接收流就绪状态后才连接。本机通信不提供网页，不加公共后端、账户或内置模型。署名用 0xWelt，不要用本名。
