(() => {
  const accessScriptUrl = document.currentScript?.src || new URL("assets/zunox-access.js", location.href).href;
  const assetsUrl = new URL("./", accessScriptUrl);
  if (!document.querySelector('script[data-zunox-version-loader]')) {
    const versionLoader = document.createElement("script");
    versionLoader.src = new URL("zunox-version.js", assetsUrl).href;
    versionLoader.dataset.zunoxVersionLoader = "true";
    document.head.appendChild(versionLoader);
  }
  const uiStyle = document.createElement("style");
  uiStyle.id = "zunox-game-ui-polish";
  uiStyle.textContent = `
    :where(button,a,input,select,textarea,[role="button"],[tabindex]):focus-visible{outline:2px solid var(--lime,var(--cyan,var(--zunox-accent,#a8ff60)))!important;outline-offset:3px!important}
    :where(button,a){-webkit-tap-highlight-color:transparent}
    :where(button,[role="button"]){transition:filter .16s ease,border-color .16s ease,background-color .16s ease,transform .16s ease}
    :where(button,[role="button"]):not(:disabled):not([aria-disabled="true"]):hover{filter:brightness(1.08)}
    :where(button,[role="button"]):not(:disabled):not([aria-disabled="true"]):active{transform:translateY(1px) scale(.985)}
    :where(button,[role="button"]):disabled,:where(button,[role="button"])[aria-disabled="true"]{cursor:not-allowed;filter:saturate(.65);opacity:.58}
    :where(input,select,textarea){accent-color:var(--lime,var(--cyan,#a8ff60))}\n    .zunox-global-back{position:fixed!important;top:calc(env(safe-area-inset-top,0px) + 10px)!important;left:12px!important;z-index:2147483646!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;min-height:42px!important;padding:0 14px!important;border:1px solid #ffffff38!important;border-radius:12px!important;background:rgba(8,17,31,.9)!important;color:#fff!important;font:800 13px/1 system-ui!important;text-decoration:none!important;box-shadow:0 5px 20px #0005!important;backdrop-filter:blur(10px)!important;-webkit-backdrop-filter:blur(10px)!important;touch-action:manipulation!important}
    @media(max-width:700px){:where(.panel,.modal,.menu-panel,.dialog,.popup,.settings-panel){overscroll-behavior:contain}:where(.overlay,.modal-overlay,.screen-overlay) :where(.panel,.modal,.menu-panel,.dialog,.popup){max-height:calc(100dvh - max(24px,env(safe-area-inset-top) + env(safe-area-inset-bottom)));overflow:auto}}
    @media(prefers-reduced-motion:reduce){:where(button,[role="button"],a){transition:none!important;animation-duration:.01ms!important;animation-iteration-count:1!important}}
  `;
  document.head.appendChild(uiStyle);
  const ensureBackLink = () => {
    const portalRoot = new URL("../", assetsUrl);
    const normalizePath = path => path.replace(/index\.html$/i, "").replace(/\/?$/, "/");
    const portalLink = Array.from(document.querySelectorAll("a[href]")).find(a => {
      try {
        const target = new URL(a.href, location.href);
        return target.origin === portalRoot.origin && normalizePath(target.pathname) === normalizePath(portalRoot.pathname);
      } catch { return false; }
    });
    if (portalLink) {
      portalLink.classList.add("zunox-global-back");
      portalLink.setAttribute("aria-label", "Zurück zu ZUNOX");
      return;
    }
    if (document.querySelector(".zunox-global-back")) return;
    const link = document.createElement("a");
    link.className = "zunox-global-back";
    link.href = portalRoot.href;
    link.textContent = "← Zurück zu ZUNOX";
    link.setAttribute("aria-label", "Zurück zu ZUNOX");
    document.documentElement.appendChild(link);
  };
  const overlay = document.createElement("div");
  overlay.id = "zunox-access-lock";
  overlay.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:24px;background:#080d12;color:#eff8f2;font:15px/1.5 system-ui,sans-serif;text-align:center";
  overlay.innerHTML = '<div style="max-width:440px;padding:28px;border:1px solid #385044;border-radius:16px;background:#101a20"><div style="font-size:25px;font-weight:1000">ZUNO<span style="color:#b9ff68">X</span></div><h1 style="font-size:22px">Zugriff wird geprüft …</h1><p id="zunox-access-message" style="color:#91a7a1">Bitte warten.</p><a href="../#account" style="display:inline-block;margin-top:12px;color:#b9ff68">Zurück zu ZUNOX</a></div>';
  document.documentElement.appendChild(overlay);
  const backLink = overlay.querySelector("a");
  if (backLink) backLink.href = new URL("../index.html#account", assetsUrl).href;
  const msg = overlay.querySelector("#zunox-access-message");
  const cfg = document.createElement("script");
  cfg.src = new URL("supabase-config.js", assetsUrl).href;
  cfg.onload = async () => {
    try {
      const session = JSON.parse(localStorage.getItem("zunox-auth-session") || "null");
      if (!session?.access_token) throw new Error("Bitte zuerst auf der ZUNOX-Startseite anmelden.");
      const c = window.ZUNOX_SUPABASE || {};
      const r = await fetch(c.url.replace(/\/$/, "") + "/functions/v1/admin-api", {
        method: "POST",
        headers: { apikey: c.anonKey, Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "status" })
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "Zugriffsprüfung fehlgeschlagen.");
      if (data.banned) {
        msg.innerHTML = "<strong style='color:#ff9d8e'>Dein ZUNOX-Account ist gesperrt.</strong><br>Grund: " + String(data.restriction?.reason || "Nicht angegeben").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c])) + (data.restriction?.expires_at ? "<br>Endet: " + new Date(data.restriction.expires_at).toLocaleString() : "<br>Der Bann ist permanent.");
        return;
      }
      const heartbeat=()=>fetch(c.url.replace(/\/$/, "") + "/functions/v1/admin-api", {method:"POST",keepalive:true,headers:{apikey:c.anonKey,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({action:"rank-heartbeat"})}).catch(()=>{});
      heartbeat();
      const rankTimer=setInterval(()=>{if(document.visibilityState==="visible")heartbeat();},30000);
      document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")heartbeat();else fetch(c.url.replace(/\/$/, "") + "/functions/v1/admin-api", {method:"POST",keepalive:true,headers:{apikey:c.anonKey,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({action:"rank-resume"})}).catch(()=>{});});
      window.addEventListener("pagehide",()=>{heartbeat();clearInterval(rankTimer);},{once:true});
      overlay.remove();
      ensureBackLink();
      const versionScript = document.createElement("script");
      versionScript.src = new URL("zunox-version.js", assetsUrl).href;
      versionScript.defer = true;
      document.head.appendChild(versionScript);
      const rewardScript = document.createElement("script");
      rewardScript.src = new URL("zunox-rewards.js", assetsUrl).href;
      rewardScript.defer = true;
      document.head.appendChild(rewardScript);
    } catch (e) {
      msg.textContent = e.message || "Zugriff konnte nicht geprüft werden.";
    }
  };
  cfg.onerror = () => { msg.textContent = "Supabase-Konfiguration konnte nicht geladen werden."; };
  document.head.appendChild(cfg);
})();
