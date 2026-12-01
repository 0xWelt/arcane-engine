import { createReadStream, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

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
  plugins: [react(), tailwindcss(), brandLogo()],
  server: { host: "0.0.0.0", port: 43123, strictPort: true },
  preview: { host: "0.0.0.0", port: 43123, strictPort: true },
});
