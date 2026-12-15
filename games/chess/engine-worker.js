/* ZUNOX Chess Stockfish 19 loader. Lite starts first for fast iPad/mobile startup. GPL-3.0. */
const params = new URL(self.location.href).searchParams;
const mode = params.get("mode") === "full" ? "full" : "lite";
const engineFile = mode === "full" ? "stockfish-19-single.js" : "stockfish-19-lite-single.js";
const bases = [
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.2/bin/",
  "https://unpkg.com/stockfish@19.0.2/bin/"
];
let loaded = false;
let lastError = "";
for (const base of bases) {
  self.Module = {
    locateFile: path => new URL(path, base).href
  };
  try {
    importScripts(base + engineFile);
    loaded = true;
    break;
  } catch (error) {
    lastError = String(error && error.message || error);
  }
}
if (!loaded) self.postMessage("zunox-engine-load-error " + mode + ": " + (lastError || "Script konnte nicht geladen werden"));
