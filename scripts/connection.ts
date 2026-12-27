import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite-plus';
import { PORT } from '../src/lib/channel.ts';
import release from './release.json';

const sha = (text: string | Uint8Array, encoding: 'hex' | 'base64url' = 'hex') =>
  createHash('sha256').update(text).digest(encoding);
const read = (path: string) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const version = read('native/Cargo.toml').match(/^version = "([0-9.]+)"$/m)![1];
const edition =
  'native-v1-' +
  sha(
    [
      '.agents/skills/arcane-engine/references/interpretation.md',
      '.agents/skills/zhouyi/SKILL.md',
      '.agents/skills/tarot/SKILL.md',
      'src/systems/zhouyi/data/hexagrams.json',
      'src/systems/tarot/data/cards.json',
    ]
      .map((path) => sha(read(path), 'base64url'))
      .join(''),
    'base64url',
  );

export function connection(): Plugin {
  const preview = process.env.ARCANE_PREVIEW_PORT;
  const port = preview ? Number(preview) : PORT;
  if (preview && (!Number.isInteger(port) || port < 1024 || port > 65535 || port === PORT))
    throw Error('Invalid isolated port');
  const files = new Map<string, Uint8Array | string>();
  const assets: Record<string, string> = {};
  const platforms = ['linux', 'macos', 'windows'].flatMap((os) =>
    ['x86_64', 'aarch64'].map((arch) => os + '-' + arch + (os === 'windows' ? '.exe' : '')),
  );
  if (preview) {
    const os = { win32: 'windows', darwin: 'macos', linux: 'linux' }[String(process.platform)];
    const arch = { arm64: 'aarch64', x64: 'x86_64' }[String(process.arch)];
    const ext = os === 'windows' ? '.exe' : '';
    const name = os + '-' + arch + ext;
    if (!platforms.includes(name)) throw Error('Unsupported preview host');
    const binary = readFileSync('native/target/release/arcane-bridge' + ext);
    assets[name] = sha(binary);
    files.set('arcane-bridge-' + name, binary);
  } else if (release.version) {
    if (release.version !== version || release.edition !== edition)
      throw Error('Update the native release pins');
    Object.assign(assets, release.assets);
    if (
      Object.keys(assets).length !== 6 ||
      platforms.some((p) => !/^[a-f0-9]{64}$/.test(assets[p]))
    )
      throw Error('Missing release digest');
  }
  const prefix = preview
    ? './'
    : 'https://github.com/0xWelt/arcane-engine/releases/download/bridge-v' + version + '/';
  const table = Object.entries(assets)
    .map(([name, hash]) => hash + '  ' + prefix + 'arcane-bridge-' + name)
    .join('\n');
  const options = preview ? ' --preview WEB_PORT ' + port + ' 900' : '';
  files.set(
    'index.html',
    table
      ? read('scripts/connect.html')
          .replaceAll('BRIDGE_VERSION', version)
          .replaceAll('BRIDGE_EDITION', edition)
          .replaceAll('BRIDGE_TABLE', table)
          .replaceAll('BRIDGE_OPTIONS', options)
          .replaceAll(
            'BRIDGE_SITE',
            preview
              ? 'Explicit test only. Use the supplied http://127.0.0.1:WEB_PORT/arcane-engine/connect/ directory for ./ assets, no redirects. Replace WEB_PORT with the decimal port from that URL.'
              : 'Only https://0xwelt.github.io/arcane-engine/connect/ exactly. No query, fragment, credentials or redirect.',
          )
      : 'Bridge release pending verification. Do not download or execute anything. Use Copy for AI.',
  );
  return {
    name: 'arcane-connection',
    config() {
      return {
        define: { __ARCANE_EDITION__: JSON.stringify(edition), __ARCANE_PORT__: String(port) },
      };
    },
    generateBundle() {
      for (const [name, source] of files)
        this.emitFile({ type: 'asset', fileName: 'connect/' + name, source });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/connect/')) return next();
        const file = files.get(req.url.slice('/connect/'.length) || 'index.html');
        if (!file) return next();
        res.setHeader(
          'Content-Type',
          typeof file === 'string' ? 'text/html; charset=utf-8' : 'application/octet-stream',
        );
        res.end(file);
      });
    },
  };
}
