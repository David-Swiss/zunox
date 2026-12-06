(() => {
  const script = document.currentScript;
  if (!script) return;
  const root = new URL("../", script.src);
  const dataUrl = new URL("zunox-versions.json", root);
  const normalize = value => String(value || "").replace(/^\\/+|\\/+$/g, "");
  const currentPath = normalize(location.pathname.startsWith(root.pathname)
    ? location.pathname.slice(root.pathname.length)
    : location.pathname);
  const route = currentPath ? (currentPath.endsWith("/") ? currentPath : currentPath) : "index.html";
  fetch(dataUrl.href, {cache:"no-cache"})
    .then(response => { if (!response.ok) throw new Error("Versionen konnten nicht geladen werden"); return response.json(); })
    .then(data => {
      const app = (data.apps || []).find(item => normalize(item.path) === normalize(route));
      if (!app || document.querySelector(".zunox-version-badge")) return;
      const badge = document.createElement("div");
      badge.className = "zunox-version-badge";
      badge.setAttribute("aria-label", app.name + " Version " + app.version);
      badge.innerHTML = '<span>VERSION</span><strong></strong>';
      badge.querySelector("strong").textContent = app.version;
      badge.title = app.name;
      document.body.appendChild(badge);
    })
    .catch(() => {});
  const style = document.createElement("style");
  style.textContent = '.zunox-version-badge{position:fixed;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 10px);z-index:2147483000;display:flex;align-items:center;gap:7px;padding:6px 9px;border:1px solid #b9ff6844;border-radius:999px;background:rgba(8,16,25,.88);color:#dce9df;font:700 10px/1 system-ui,sans-serif;letter-spacing:.04em;box-shadow:0 4px 16px #0005;pointer-events:none;backdrop-filter:blur(8px)}.zunox-version-badge span{color:#a8bbad;font-size:8px;letter-spacing:.12em}.zunox-version-badge strong{color:#b9ff68;font-size:10px;font-variant-numeric:tabular-nums}@media(max-width:600px){.zunox-version-badge{right:8px;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);opacity:.88}}';
  document.head.appendChild(style);
})();