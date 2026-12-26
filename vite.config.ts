import { execFileSync } from 'node:child_process';
import { copyFileSync, createReadStream, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, lazyPlugins, type Plugin } from 'vite-plus';

/** Project-site prefix. Dev stays at `/` so `vp dev` on port 43123 is unchanged. */
const pagesBase = '/arcane-engine/';

/** Serve docs/logo.png at /logo.png for the header mark and favicon. */
function brandLogo(): Plugin {
  const file = path.resolve('docs/logo.png');
  return {
    name: 'brand-logo',
    configureServer(server) {
      server.middlewares.use('/logo.png', (_req, res, next) => {
        if (!existsSync(file)) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'image/png');
        createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      if (!existsSync(file)) return;
      this.emitFile({
        type: 'asset',
        fileName: 'logo.png',
        source: readFileSync(file),
      });
    },
  };
}

/** GitHub Pages serves 404.html when a client route is refreshed. */
function pagesSpaFallback(): Plugin {
  let outDir = path.resolve('dist');
  return {
    name: 'pages-spa-fallback',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const index = path.join(outDir, 'index.html');
      if (!existsSync(index)) return;
      copyFileSync(index, path.join(outDir, '404.html'));
    },
  };
}

/** Preview uses the Pages base. Opening the port root still reaches the desk. */
function rootRedirect(base: string): Plugin {
  const destination = base.endsWith('/') ? base : `${base}/`;
  return {
    name: 'root-redirect',
    configurePreviewServer(server) {
      if (destination === '/') return;
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? '/';
        if (url !== '/') {
          next();
          return;
        }
        res.statusCode = 302;
        res.setHeader('Location', destination);
        res.end();
      });
    },
  };
}

// Pages provides the deployed commit. Source archives may not have Git metadata.
function revision() {
  const sha = process.env.GITHUB_SHA;
  if (sha && /^[a-f0-9]{40}$/.test(sha)) return sha;
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

export default defineConfig(({ command, isPreview }) => {
  const base = command === 'build' || isPreview ? pagesBase : '/';
  return {
    define: { __ARCANE_REVISION__: JSON.stringify(revision()) },
    fmt: {
      ignorePatterns: [
        'dist/**',
        'node_modules/**',
        'package-lock.json',
        '.agents/skills/**/reference/**',
        '.agents/skills/zhouyi/**',
        '.agents/skills/tarot/**',
        'src/systems/**/data/**',
      ],
      semi: true,
      singleQuote: true,
      trailingComma: 'all',
      printWidth: 100,
      tabWidth: 2,
      useTabs: false,
      sortTailwindcss: {
        stylesheet: './src/index.css',
      },
    },
    lint: {
      ignorePatterns: [
        'dist/**',
        'node_modules/**',
        '.agents/skills/**/reference/**',
        'src/systems/**/data/**',
      ],
      plugins: ['react', 'typescript', 'oxc'],
      rules: {
        'react/rules-of-hooks': 'error',
        'react/only-export-components': ['warn', { allowConstantExport: true }],
        'vite-plus/prefer-vite-plus-imports': 'error',
      },
      options: {
        typeAware: true,
        typeCheck: true,
      },
      jsPlugins: [
        {
          name: 'vite-plus',
          specifier: 'vite-plus/oxlint-plugin',
        },
      ],
    },
    staged: {
      '*.{js,jsx,ts,tsx,mjs,cjs,json,md,mdx,css,yml,yaml}': 'vp check --fix',
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
    base,
    plugins: lazyPlugins(() => [
      react(),
      tailwindcss(),
      brandLogo(),
      pagesSpaFallback(),
      rootRedirect(base),
    ]),
    server: { host: '0.0.0.0', port: 43123, strictPort: true },
    preview: { host: '0.0.0.0', port: 43123, strictPort: true },
  };
});
