[English](README.md) | [简体中文](README.zh-CN.md)

# Arcane Engine

[![GitHub stars](https://img.shields.io/github/stars/0xWelt/arcane-engine?style=social)](https://github.com/0xWelt/arcane-engine)
[![GitHub forks](https://img.shields.io/github/forks/0xWelt/arcane-engine?style=social)](https://github.com/0xWelt/arcane-engine/fork)
[![License: MIT](https://img.shields.io/badge/License-MIT-lightgrey.svg)](https://github.com/0xWelt/arcane-engine/blob/main/LICENSE)
[![Website](https://img.shields.io/badge/website-arcane--engine-2ea44f)](https://0xwelt.github.io/arcane-engine/)

An AI-driven modular divination engine. Each divinatory system is a module. It precisely reproduces the divinatory process in code, then provides AI interpretation.

![Arcane Engine](docs/Arcane-Engine.png)

## Read a result with your AI

Open the [web desk](https://0xwelt.github.io/arcane-engine/) and ask one question. For Zhouyi, throw three coins automatically or one line at a time. You can still import and replay earlier two-number readings. For Tarot, choose one or three cards, positions and reversals. The desk supports English and Simplified Chinese, light and dark themes, and local history.

Choose **Copy for AI** and paste into your own AI. No skill or account is required. The copy includes the question saved with this reading. Under **More actions**, you can replay the reading or export JSON with or without the question. If clipboard access fails, select the text shown. Open a history entry or use **Import JSON** to see the same cast again.

## Read the interpretation on the same page

On the [official desk](https://0xwelt.github.io/arcane-engine/), choose **Connect local agent**. Choose **Copy instructions** and paste them into your local agent. The agent reads the [connection guide](https://0xwelt.github.io/arcane-engine/connect/) and verifies and starts the native Bridge before your first question. On Windows, macOS and Linux (x64 and arm64), this requires no Node.js, WSL, compiler, checkout or preinstalled skills.

Keep the dialog open, allow local access if you choose and wait for **Connected · Codex** or your agent’s own label. Until disconnect or expiry, this tab sends each new question and result on completion. Switch between Zhouyi and Tarot or start another reading while the agent is working. Open History to see earlier replies in this tab. Replies stay in memory and can be retrieved when a reload resumes the same session. The instructions contain no question. The agent may use a cloud model. History, imports and replays are never sent automatically.

The agent needs permission to run commands locally and stay active. Reloading the same tab tries to resume the connection. See [first use and local trust](docs/usage.md#新机--first-use). For remote agents or blocked access, use **Copy for AI**. The desk has no built-in model or account.

## CLI and development

From a trusted checkout with Node.js 26 and [Vite+](https://viteplus.dev/), build once. Use `cast` only for a new reading in chat.

```bash
vp install --frozen-lockfile --ignore-scripts
vp run build
vp exec node bin/arcane-engine.js --help --locale en
vp exec node bin/arcane-engine.js cast -q "How can I prepare?" --locale en
```

The [usage guide](docs/usage.md) covers connecting, waiting, replies, recovery and local development. Run `vp check`, `vp test` and, after building, `vp run verify:agent`. Pages uses only `vp build` with the `/arcane-engine/` base.

## Repo Status

![Alt](https://repobeats.axiom.co/api/embed/36049620c3de6f6ffc18ec79d81baea1c0040448.svg 'Repobeats analytics image')

## Contributors

This project exists thanks to all the people who contribute.

<a href="https://github.com/0xWelt/arcane-engine/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=0xWelt/arcane-engine" />
</a>

## Star History

<a href="https://star-history.com/#0xWelt/arcane-engine&amp;Date">
  <img src="docs/assets/star-history.png" alt="GitHub star history for 0xWelt/arcane-engine" width="880" />
</a>

## License

[MIT](LICENSE) © 2026 0xWelt
