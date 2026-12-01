import { createReadStream, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins, type Plugin } from "vite-plus";

/** Serve docs/logo.png at /logo.png for the header mark and favicon. */
function brandLogo(): Plugin {
  const file = path.resolve("docs/logo.png");
  return {
    name: "brand-logo",
    configureServer(server) {
      server.middlewares.use("/logo.png", (_req, res, next) => {
        if (!existsSync(file)) {
          next();
          return;
        }
        res.setHeader("Content-Type", "image/png");
        createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      if (!existsSync(file)) return;
      this.emitFile({
        type: "asset",
        fileName: "logo.png",
        source: readFileSync(file),
      });
    },
  };
}

export default defineConfig({
  fmt: {
    ignorePatterns: [
      "dist/**",
      "node_modules/**",
      "package-lock.json",
      ".agents/skills/**/reference/**",
      ".agents/skills/zhouyi/**",
      ".agents/skills/tarot/**",
      "src/systems/**/data/**",
    ],
    semi: true,
    singleQuote: false,
    trailingComma: "all",
    printWidth: 100,
    tabWidth: 2,
    useTabs: false,
    sortTailwindcss: {
      stylesheet: "./src/index.css",
    },
  },
  lint: {
    ignorePatterns: [
      "dist/**",
      "node_modules/**",
      ".agents/skills/**/reference/**",
      "src/systems/**/data/**",
    ],
    plugins: ["react", "typescript", "oxc"],
    rules: {
      "react/rules-of-hooks": "error",
      "react/only-export-components": ["warn", { allowConstantExport: true }],
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    options: {
      typeAware: true,
      typeCheck: true,
    },
    jsPlugins: [
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
    ],
  },
  staged: {
    "*.{js,jsx,ts,tsx,mjs,cjs,json,md,mdx,css,yml,yaml}": "vp check --fix",
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  plugins: lazyPlugins(() => [react(), tailwindcss(), brandLogo()]),
  server: { host: "0.0.0.0", port: 43123, strictPort: true },
  preview: { host: "0.0.0.0", port: 43123, strictPort: true },
});
