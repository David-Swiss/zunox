/* ZUNOX Chess Stockfish 19 loader. Lite WASM first, ASM-JS fallback. GPL-3.0. */
const params = new URL(self.location.href).searchParams;
const mode = params.get("mode") || "lite";
const isAsm = mode === "asm";
const file = isAsm ? "stockfish-19-asm.js" : mode === "full" ? "stockfish-19-single.js" : "stockfish-19-lite-single.js";
const bases = [
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.2/bin/",
  "https://unpkg.com/stockfish@19.0.2/bin/"
];
let loaded = false;
let lastError = "";
for (const base of bases) {
  try {
    self.Module = {
      locateFile: function (path) { return new URL(path, base).href; },
      print: function (message) { self.postMessage(String(message)); },
      printErr: function (message) { self.postMessage("zunox-engine-log " + String(message)); },
      onAbort: function (reason) { self.postMessage("zunox-engine-runtime-error " + mode + ": " + String(reason || "WASM initialization failed")); }
    };
    importScripts(base + file);
    loaded = true;
    break;
  } catch (error) {
    lastError = String(error && error.message || error);
  }
}
if (!loaded) self.postMessage("zunox-engine-load-error " + mode + ": " + (lastError || "Could not load " + file));
