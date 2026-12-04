[English](README.md) | [简体中文](README.zh-CN.md)

# 奥术引擎

[![GitHub stars](https://img.shields.io/github/stars/0xWelt/arcane-engine?style=social)](https://github.com/0xWelt/arcane-engine)
[![GitHub forks](https://img.shields.io/github/forks/0xWelt/arcane-engine?style=social)](https://github.com/0xWelt/arcane-engine/fork)
[![License: MIT](https://img.shields.io/badge/License-MIT-lightgrey.svg)](https://github.com/0xWelt/arcane-engine/blob/main/LICENSE)
[![Website](https://img.shields.io/badge/website-arcane--engine-2ea44f)](https://0xwelt.github.io/arcane-engine/)

AI 驱动的模块化占卜引擎。一种占卜体系一个模块。用代码精确还原占卜过程，再由 AI 智能解读。

![Arcane Engine](docs/Arcane-Engine.png)

一次只问一件事，留下一份结构化记录，供人或 agent 阅读。当读的文本随仓库附带。历史只留在浏览器里。没有账户，也没有服务器。

网页桌面先是门厅。周易与塔罗各有一间自己的房间，各有浅色和深色。同一张桌面可以用简体中文或英文阅读，选择记在这台浏览器里。命令行记录默认用中文，加上 `--locale en` 则用英文。

同一张桌面发布在 <https://0xwelt.github.io/arcane-engine/>。

## 运行

```bash
vp install
vp dev
```

开发服务器监听端口 **43123**。

```bash
vp test
vp run build
vp run preview
```

`vp run build` 把静态站点写到 `dist/`，并打包命令行工具。任意静态文件服务器都可以托管这个站点。页面加载之后不再需要网络。

Agent 与命令行的用法见 [AGENTS.md](AGENTS.md)。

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
