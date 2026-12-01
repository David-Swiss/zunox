const KEY = "zunox-crystal-duel-save";
const VERSION = 2;
const DEFAULTS = {version: VERSION, coins: 0, selected: 0, bot: "rookie", wins: 0, losses: 0, streak: 0};
const checksum = value => {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16);
};

function normalize(data) {
  const allowedBots = ["rookie", "scout", "fighter", "tactician", "champion"];
  return {
    version: VERSION,
    coins: Math.max(0, Math.floor(Number(data.coins) || 0)),
    selected: Math.max(0, Math.min(8, Math.floor(Number(data.selected) || 0))),
    bot: allowedBots.includes(data.bot) ? data.bot : "rookie",
    wins: Math.max(0, Math.floor(Number(data.wins) || 0)),
    losses: Math.max(0, Math.floor(Number(data.losses) || 0)),
    streak: Math.max(0, Math.floor(Number(data.streak) || 0))
  };
}

function decode(raw) {
  const box = JSON.parse(raw);
  if (!box || typeof box.payload !== "string" || checksum(box.payload) !== box.checksum) {
    throw new Error("Save-Prüfsumme ungültig");
  }
  const data = JSON.parse(box.payload);
  if (!data || ![1, VERSION].includes(data.version)) throw new Error("Save-Version nicht unterstützt");
  return normalize(data);
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {...DEFAULTS};
    return decode(raw);
  } catch (error) {
    try {
      const backup = localStorage.getItem(KEY + "-backup");
      if (backup) return decode(backup);
    } catch {}
    console.warn("Spielstand zurückgesetzt:", error);
    return {...DEFAULTS};
  }
}

export function saveGame(data) {
  try {
    const payload = JSON.stringify(normalize(data));
    const box = JSON.stringify({payload, checksum: checksum(payload)});
    const old = localStorage.getItem(KEY);
    if (old) localStorage.setItem(KEY + "-backup", old);
    localStorage.setItem(KEY, box);
    return true;
  } catch (error) {
    console.warn("Speichern nicht möglich", error);
    return false;
  }
}
