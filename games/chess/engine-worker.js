/* Stockfish.js 19 Full Single-Thread WebAssembly loader. GPL-3.0. */
const ENGINE_BASE = "https://cdn.jsdelivr.net/npm/stockfish@19.0.2/bin/";
self.Module = {
  locateFile: function (path) {
    return new URL(path, ENGINE_BASE).href;
  }
};
importScripts(ENGINE_BASE + "stockfish-19-single.js");
