(() => {
  const accessScriptUrl = document.currentScript?.src || new URL("assets/zunox-access.js", location.href).href;
  const assetsUrl = new URL("./", accessScriptUrl);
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
      fetch(c.url.replace(/\/$/, "") + "/functions/v1/admin-api", {method:"POST",headers:{apikey:c.anonKey,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({action:"rank-heartbeat"})}).catch(()=>{});
      const rankTimer=setInterval(()=>{if(document.visibilityState==="visible")fetch(c.url.replace(/\/$/, "") + "/functions/v1/admin-api", {method:"POST",headers:{apikey:c.anonKey,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({action:"rank-heartbeat"})}).catch(()=>{});},60000);
      window.addEventListener("pagehide",()=>clearInterval(rankTimer),{once:true});
      overlay.remove();
    } catch (e) {
      msg.textContent = e.message || "Zugriff konnte nicht geprüft werden.";
    }
  };
  cfg.onerror = () => { msg.textContent = "Supabase-Konfiguration konnte nicht geladen werden."; };
  document.head.appendChild(cfg);
})();
