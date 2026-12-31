[English](README.md) | [简体中文](README.zh-CN.md)

# 奥术引擎

[![GitHub stars](https://img.shields.io/github/stars/0xWelt/arcane-engine?style=social)](https://github.com/0xWelt/arcane-engine)
[![GitHub forks](https://img.shields.io/github/forks/0xWelt/arcane-engine?style=social)](https://github.com/0xWelt/arcane-engine/fork)
[![License: MIT](https://img.shields.io/badge/License-MIT-lightgrey.svg)](https://github.com/0xWelt/arcane-engine/blob/main/LICENSE)
[![Website](https://img.shields.io/badge/website-arcane--engine-2ea44f)](https://0xwelt.github.io/arcane-engine/)

AI 驱动的模块化占卜引擎。一种占卜体系一个模块。用代码精确还原占卜过程，再由 AI 智能解读。

![Arcane Engine](docs/Arcane-Engine.png)

## 用自己的 AI 解读

打开[网页桌面](https://0xwelt.github.io/arcane-engine/)，一次问一件事。周易用三钱法，可自动连掷或手动逐爻投掷。旧两数局仍可导入和重播。塔罗可选单张或三张、立场和正逆位。桌面支持中英文、浅色和深色主题，历史保存在浏览器里。

点**复制给 AI**，粘贴到自己的 AI 即可，无需安装 Skill 或登录。复制会带上当前记录已有的原问题。打开**更多操作**可重温仪式，或选择导出含问题或不含问题的 JSON。剪贴板不可用时可手动复制。打开本机记录或**导入 JSON**，可再次查看同一卦或同一阵牌。

## 在同一网页看解读

在[官网](https://0xwelt.github.io/arcane-engine/)点**连接本地 Agent**，再点**复制指令**，粘贴给本机 Agent。Agent 阅读[连接说明](https://0xwelt.github.io/arcane-engine/connect/)，在首次提问前校验并启动原生 Bridge。支持 Windows、macOS 和 Linux 的 x64、arm64，无需 Node.js、WSL、编译器、源码或预装 Skill。

保持窗口打开，按意愿允许本机访问。看到**已连接 · Codex** 或其他工具名称后，可连续起卦、抽牌或切换房间，无需等上一局解读。启动指令不含问题。本页每局完成后自动发送原问题和结果，直到断开或到期。解读只在内存中保留。刷新并恢复原连接后，可从本机记录查看本次会话的解读。Agent 可能使用云端模型。历史、导入和重播不会自动发送。

Agent 需要能运行本机命令并持续等待。刷新同一标签页会尝试恢复连接。详见[首次连接与本机信任](docs/usage.md#新机--first-use)。远程 Agent 或无法授权时，仍可用**复制给 AI**。网页无需账户，也不内置模型。

## 命令行与开发

准备 Node.js 26 和 [Vite+](https://viteplus.dev/)，从可信源码根目录构建。只有在对话中需要新起一局时才运行 `cast`。

```bash
vp install --frozen-lockfile --ignore-scripts
vp run build
vp exec node bin/arcane-engine.js --help
vp exec node bin/arcane-engine.js cast -q "这件事可做吗"
```

[使用指引](docs/usage.md)涵盖连接、等待、解读回传、异常恢复和本地调试。用 `vp check`、`vp test` 检查，构建后用 `vp run verify:agent` 验收。Pages 仅使用 `vp build`，站点前缀为 `/arcane-engine/`。

## 仓库状态

![Alt](https://repobeats.axiom.co/api/embed/36049620c3de6f6ffc18ec79d81baea1c0040448.svg 'Repobeats analytics image')

## 贡献者

本项目的存在，得益于所有贡献者。

<a href="https://github.com/0xWelt/arcane-engine/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=0xWelt/arcane-engine" />
</a>

## 星标历史

<a href="https://star-history.com/#0xWelt/arcane-engine&amp;Date">
  <img src="docs/assets/star-history.png" alt="0xWelt/arcane-engine 的 GitHub 星标历史" width="880" />
</a>

## 许可

[MIT](LICENSE) © 2026 0xWelt
