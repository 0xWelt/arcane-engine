[English](README.md) | [简体中文](README.zh-CN.md)

# Arcane Engine

[![GitHub stars](https://img.shields.io/github/stars/0xWelt/arcane-engine?style=social)](https://github.com/0xWelt/arcane-engine)
[![GitHub forks](https://img.shields.io/github/forks/0xWelt/arcane-engine?style=social)](https://github.com/0xWelt/arcane-engine/fork)
[![License: MIT](https://img.shields.io/badge/License-MIT-lightgrey.svg)](https://github.com/0xWelt/arcane-engine/blob/main/LICENSE)
[![Website](https://img.shields.io/badge/website-arcane--engine-2ea44f)](https://0xwelt.github.io/arcane-engine/)

An AI-driven modular divination engine. Each divinatory system is a module. It precisely reproduces the divinatory process in code, then provides AI interpretation.

![Arcane Engine](docs/Arcane-Engine.png)

Cast one question and keep a structured record for a person or an agent to read. The texts to read are bundled. History stays in the browser. There is no account and no server.

The web desk opens on a foyer. Zhouyi and Tarot each have their own stage, with a light palette and a dark palette. The same desk can be read in Simplified Chinese or English; the choice is kept in the browser. Command-line records stay in Chinese unless you pass `--locale en`.

The same desk is published at <https://0xwelt.github.io/arcane-engine/>.

## Run

```bash
vp install
vp dev
```

The dev server listens on port **43123**.

```bash
vp test
vp run build
vp run preview
```

`vp run build` writes a static site to `dist/` and bundles the command-line tool. Any static file server can host the site. After the page loads, it does not need a network.

Agent and command-line usage is in [AGENTS.md](AGENTS.md).

## Repo Status

![Alt](https://repobeats.axiom.co/api/embed/36049620c3de6f6ffc18ec79d81baea1c0040448.svg "Repobeats analytics image")

## Contributors

This project exists thanks to all the people who contribute.

<a href="https://github.com/0xWelt/arcane-engine/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=0xWelt/arcane-engine" />
</a>

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=0xWelt/arcane-engine&type=Date)](https://star-history.com/#0xWelt/arcane-engine&Date)

## License

[MIT](LICENSE) © 2026 0xWelt
