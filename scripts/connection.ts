import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import type { Plugin } from 'vite-plus';

const sha = (text: string | Uint8Array, encoding: 'hex' | 'base64url' = 'hex') =>
  createHash('sha256').update(text).digest(encoding);
const read = (path: string) => readFileSync(path, 'utf8');

export function connection(): Plugin {
  const manifest: Record<string, string> = {};
  function pin(key: string, value: unknown) {
    manifest[key] = sha(JSON.stringify(value), 'base64url');
  }
  pin('general', read('.agents/skills/arcane-engine/references/interpretation.md'));
  for (const system of ['zhouyi', 'tarot'])
    pin(system, read('.agents/skills/' + system + '/SKILL.md'));
  const cards = JSON.parse(read('src/systems/tarot/data/cards.json')).cards.map(
    (card: { id: string }) => {
      pin('card:' + card.id, card);
      return { id: card.id };
    },
  );
  const hexagrams = JSON.parse(read('src/systems/zhouyi/data/hexagrams.json')).hexagrams.map(
    (hex: { bits: string }) => {
      pin('hex:' + hex.bits, hex);
      return { bits: hex.bits };
    },
  );
  const edition = JSON.stringify('materials-v1-' + sha(JSON.stringify(manifest)));
  const define = { __ARCANE_EDITION__: edition };
  const files = new Map<string, { body: string; type: string }>();
  async function compile() {
    // Resolve just these two data imports to the sparse indexes. The normal CLI and
    // the desk keep their complete catalogs and use the same reconstruction code.
    const built = await build({
      metafile: true,
      entryPoints: ['src/local/standalone.ts'],
      platform: 'node',
      target: 'node24',
      format: 'esm',
      write: false,
      bundle: true,
      minify: true,
      charset: 'utf8',
      legalComments: 'none',
      define: { ...define, __ARCANE_MANIFEST__: JSON.stringify(manifest) },
      plugins: [
        {
          name: 'sparse-catalogs',
          setup(builder) {
            builder.onLoad({ filter: /\/data\/(cards|hexagrams)\.json$/ }, ({ path }) => ({
              loader: 'json',
              contents: JSON.stringify(path.endsWith('cards.json') ? { cards } : { hexagrams }),
            }));
          },
        },
      ],
    });
    const bridge = built.outputFiles[0].text;
    const dependencies = Object.values(built.metafile.outputs).flatMap((o) => o.imports);
    if (
      built.outputFiles.length !== 1 ||
      dependencies.some((dep) => !dep.path.startsWith('node:')) ||
      Buffer.byteLength(bridge) > 100000
    )
      throw new Error('Expected one small, dependency-free bridge');
    files.set('bridge.js', { body: bridge, type: 'text/javascript' });
    const html = read('scripts/connect.html').replaceAll('BRIDGE_SHA256', sha(bridge));
    files.set('index.html', { body: html, type: 'text/html' });
  }
  return {
    name: 'arcane-connection',
    config() {
      return { define };
    },
    async buildStart() {
      await compile();
    },
    generateBundle() {
      for (const [name, { body }] of files)
        this.emitFile({ type: 'asset', fileName: 'connect/' + name, source: body });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url;
        if (path !== '/connect/' && path !== '/connect/bridge.js' && path !== '/connect/index.html')
          return next();
        const file = files.get(path.slice('/connect/'.length) || 'index.html');
        if (!file) return next();
        res.setHeader('Content-Type', file.type + '; charset=utf-8');
        res.end(file.body);
      });
    },
  };
}
