import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { defineConfig } from "vite";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(process.cwd());
const DIST_DIR = path.join(ROOT, "dist");
const SOURCE_DIR = path.join(ROOT, "source");

function villeuiApiViewerDevPlugin() {
  let rebuilding = false;
  let queued = false;

  async function runRebuild(server) {
    if (rebuilding) {
      queued = true;
      return;
    }
    rebuilding = true;
    try {
      const { buildApiViewer } = require("./tools/build-apiviewer.js");
      await buildApiViewer();
      if (server) {
        server.ws.send({ type: "full-reload", path: "*" });
      }
    } catch (err) {
      console.error("[villeui-apiviewer:dev] Rebuild failed:", err);
    } finally {
      rebuilding = false;
      if (queued) {
        queued = false;
        runRebuild(server);
      }
    }
  }

  return {
    name: "villeui-apiviewer-dev-watch",
    async configureServer(server) {
      if (!fs.existsSync(path.join(DIST_DIR, "index.html"))) {
        await runRebuild(null);
      }
      server.watcher.add(SOURCE_DIR);
      server.watcher.on("change", (file) => {
        if (file.startsWith(SOURCE_DIR + path.sep)) {
          runRebuild(server);
        }
      });
    }
  };
}

export default defineConfig({
  root: DIST_DIR,
  publicDir: false,
  plugins: [villeuiApiViewerDevPlugin()],
  server: {
    port: 8090,
    fs: {
      allow: [ROOT, path.resolve(ROOT, "../ville")]
    }
  }
});
