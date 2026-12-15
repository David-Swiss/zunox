/* ZUNOX Chess Stockfish 19 Lite single-threaded WASM loader. GPL-3.0. */
const params = new URL(self.location.href).searchParams;
const mode = params.get("mode") === "full" ? "full" : "lite";
const engineFile = mode === "full" ? "stockfish-19-single.js" : "stockfish-19-lite-single.js";
const bases = [
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.2/bin/",
  "https://unpkg.com/stockfish@19.0.2/bin/"
];
let activeBase = bases[0];
let scriptLoaded = false;
let lastError = "";
for (const base of bases) {
  activeBase = base;
  try {
    var Module = self.Module = {
      locateFile: function (path) {
        return new URL(path, activeBase).href;
      },
      onAbort: function (reason) {
        self.postMessage("zunox-engine-runtime-error " + mode + ": " + String(reason || "WASM konnte nicht initialisiert werden"));
      }
    };
    importScripts(base + engineFile);
    scriptLoaded = true;
    break;
  } catch (error) {
    lastError = String(error && error.message || error);
  }
}
if (!scriptLoaded) {
  self.postMessage("zunox-engine-load-error " + mode + ": " + (lastError || "Engine-JavaScript konnte nicht geladen werden"));
}
