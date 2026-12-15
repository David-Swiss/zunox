/* ZUNOX Chess Stockfish 19 loader. Full build first; Lite single-thread fallback for constrained browsers. GPL-3.0. */
const ENGINE_BASE = "https://cdn.jsdelivr.net/npm/stockfish@19.0.2/bin/";
const mode = new URL(self.location.href).searchParams.get("mode") === "lite" ? "lite" : "full";
const engineFile = mode === "lite" ? "stockfish-19-lite-single.js" : "stockfish-19-single.js";
self.Module = {
  locateFile: function (path) {
    return new URL(path, ENGINE_BASE).href;
  }
};
try {
  importScripts(ENGINE_BASE + engineFile);
} catch (error) {
  self.postMessage("zunox-engine-load-error " + String(error && error.message || error));
  throw error;
}
