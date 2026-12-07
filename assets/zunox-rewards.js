(() => {
  "use strict";
  if (window.__ZUNOX_GAME_REWARDS__) return;
  window.__ZUNOX_GAME_REWARDS__ = true;

  const parts = location.pathname.split("/").filter(Boolean);
  const gamesIndex = parts.lastIndexOf("games");
  const lastPart = parts[parts.length - 1] || "";
  const gameSlug = String(gamesIndex >= 0 ? parts[gamesIndex + 1] : (lastPart === "index.html" ? parts[parts.length - 2] : lastPart) || "");
  const allowedGames = new Set([
    "chain-blast", "drift-arena", "farm", "abyss-diver", "aetherfall-rebuild",
    "ballstorm", "chess", "courtside-3pt", "crystal-duel", "flight-sim",
    "frontlines-1939", "lumen-realm", "neon-bastion", "neon-swing",
    "panic-pizza", "prism-relay", "void-survivors", "wobble-brawl",
    "neon-orbit", "shooter"
  ]);
  if (!allowedGames.has(gameSlug)) return;

  let lastInputAt = 0;
  let activeSeconds = 0;
  let pending = false;
  let capped = false;
  let toastTimer = 0;

  const markActive = () => { lastInputAt = Date.now(); };
  ["pointerdown", "pointermove", "keydown", "touchstart", "click"].forEach(type => {
    window.addEventListener(type, markActive, { passive: true });
  });

  function showReward(data) {
    let toast = document.getElementById("zunox-game-coin-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "zunox-game-coin-toast";
      toast.style.cssText = "position:fixed;top:calc(env(safe-area-inset-top,0px) + 14px);right:14px;z-index:2147483647;display:flex;flex-direction:column;gap:3px;padding:12px 16px;border:1px solid #a8ff6070;border-radius:13px;background:rgba(8,20,17,.96);color:#eaffd8;box-shadow:0 8px 30px #0008;font:800 13px/1.3 system-ui,sans-serif;opacity:0;transform:translateY(-8px);transition:opacity .2s,transform .2s;pointer-events:none";
      document.documentElement.appendChild(toast);
    }
    toast.innerHTML = "<strong style='color:#baff6a;font-size:15px'>+" + Number(data.earned || 10).toLocaleString("de-CH") + " ZUNOX COINS</strong><span style='font-size:11px;color:#b4c8b7'>Aktive Spielzeit · Kontostand: " + Number(data.coins || 0).toLocaleString("de-CH") + "</span>";
    toast.style.opacity = "1";
    toast.style.transform = "translateY(0)";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(-8px)";
    }, 3200);
  }

  async function claimReward() {
    if (pending || capped || activeSeconds < 60) return;
    let session, config;
    try {
      session = JSON.parse(localStorage.getItem("zunox-auth-session") || "null");
      config = window.ZUNOX_SUPABASE || {};
    } catch (_) { return; }
    if (!session?.access_token || !config.url || !config.anonKey) return;

    pending = true;
    try {
      const response = await fetch(config.url.replace(/\/$/, "") + "/functions/v1/admin-api",
        method: "POST",
        headers: {
          apikey: config.anonKey,
          Authorization: "Bearer " + session.access_token,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ action: "game-reward", gameSlug, activeSeconds: 60 })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Coin-Belohnung fehlgeschlagen.");
      if (data.awarded) showReward(data);
      if (data.capped) capped = true;
      activeSeconds = 0;
    } catch (error) {
      console.warn("ZUNOX coin reward:", error.message);
      activeSeconds = 55;
    } finally {
      pending = false;
    }
  }

  setInterval(() => {
    if (document.visibilityState !== "visible" || !lastInputAt || Date.now() - lastInputAt > 45000) {
      activeSeconds = 0;
      return;
    }
    activeSeconds = Math.min(60, activeSeconds + 5);
    if (activeSeconds >= 60) claimReward();
  }, 5000);
})();