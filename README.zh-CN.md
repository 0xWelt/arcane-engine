[English](README.md) | [简体中文](README.zh-CN.md)

# 奥术引擎

[![GitHub stars](https://img.shields.io/github/stars/0xWelt/arcane-engine?style=social)](https://github.com/0xWelt/arcane-engine)
[![GitHub forks](https://img.shields.io/github/forks/0xWelt/arcane-engine?style=social)](https://github.com/0xWelt/arcane-engine/fork)
[![License: MIT](https://img.shields.io/badge/License-MIT-lightgrey.svg)](https://github.com/0xWelt/arcane-engine/blob/main/LICENSE)
[![Website](https://img.shields.io/badge/website-arcane--engine-2ea44f)](https://0xwelt.github.io/arcane-engine/)

AI 驱动的模块化占卜引擎。一种占卜体系一个模块。用代码精确还原占卜过程，再由 AI 智能解读。

![Arcane Engine](docs/Arcane-Engine.png)

## 用自己的 AI 解读

打开[网页桌面](https://0xwelt.github.io/arcane-engine/)，一次问一件事。周易可用三钱或两数，塔罗可选单张或三张、立场和正逆位。桌面支持中英文、浅色和深色主题，历史保存在浏览器里。

点**复制给 AI 解读**，粘贴到自己的 AI 即可，无需安装 Skill 或登录。默认省略问题，勾选**复制和导出时带上我的问题**可保留完整上下文。剪贴板不可用时可手动复制。打开本机记录或**导入 JSON**，可再次查看同一卦或同一阵牌。

## 在同一网页看解读

点[官网](https://0xwelt.github.io/arcane-engine/)的**连接本地 Agent**，把启动指令复制给 Mac 或 Linux 上能运行命令的 Agent。它可帮你安装[本仓 Skill](.agents/skills/arcane-engine/SKILL.md)。在原网页粘贴私密配对码，决定是否附带问题，亲手完成一局。原 Agent 会收到这一次的记录，解读后自动回到本局结果旁。Agent 可能使用云端模型，网页不会发送历史。

配对需要 Agent 能运行本机命令并持续等待。Windows、远程 Agent 或浏览器拒绝本机连接时，仍可使用**复制给 AI 解读**。网页无需账户，也不内置模型。

## 命令行与开发

准备 Node.js 26 和 [Vite+](https://viteplus.dev/)，从可信源码根目录构建。只有在对话中需要新起一局时才运行 `cast`。

```bash
vp install --frozen-lockfile --ignore-scripts
vp run build
vp exec node bin/arcane-engine.js --help
vp exec node bin/arcane-engine.js cast -q "这件事可做吗"
```

[使用指引](docs/usage.md)涵盖配对、等待、解读回传、异常恢复和本地调试。用 `vp check`、`vp test` 检查，构建后用 `vp run verify:agent` 验收。Pages 仅使用 `vp build`，站点前缀为 `/arcane-engine/`。

## 仓库状态

![Alt](https://repobeats.axiom.co/api/embed/36049620c3de6f6ffc18ec79d81baea1c0040448.svg 'Repobeats analytics image')

## 贡献者

本项目的存在，得益于所有贡献者。

<a href="https://github.com/0xWelt/arcane-engine/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=0xWelt/arcane-engine" />
</a>

## 星标历史

[![Star History Chart](https://api.star-history.com/svg?repos=0xWelt/arcane-engine&type=Date)](https://star-history.com/#0xWelt/arcane-engine&Date)

## 许可

[MIT](LICENSE) © 2026 0xWelt
