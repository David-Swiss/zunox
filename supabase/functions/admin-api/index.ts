const cors = {
  "Access-Control-Allow-Origin": "https://david-swiss.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const env = (key: string) => Deno.env.get(key) || "";
const ADMIN_USER_ID = "b1ec2a0b-248c-44aa-9c11-af77e7d5ca51";
async function getUser(auth: string) {
  if (!auth.startsWith("Bearer ")) throw new Error("Bitte zuerst anmelden.");
  const r = await fetch(env("SUPABASE_URL") + "/auth/v1/user", {
    headers: { apikey: env("SUPABASE_ANON_KEY"), Authorization: auth },
  });
  if (!r.ok) throw new Error("Sitzung ungültig. Bitte neu anmelden.");
  return await r.json();
}
async function currentCode() {
  const rows = await adminFetch("/rest/v1/admin_code_state?id=eq.true&select=secret");
  const secret = rows[0]?.secret;
  if (!secret) throw new Error("Admin-Code-Speicher fehlt. Bitte admin-code-schema.sql ausführen.");
  const period = 10800, now = Math.floor(Date.now() / 1000), counter = Math.floor(now / period);
  const msg = new Uint8Array(8); new DataView(msg.buffer).setBigUint64(0, BigInt(counter), false);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg)), offset = mac[mac.length - 1] & 15;
  const n = ((mac[offset] & 127) << 24) | ((mac[offset + 1] & 255) << 16) | ((mac[offset + 2] & 255) << 8) | (mac[offset + 3] & 255);
  return { code: String(n % 1000000).padStart(6, "0"), expiresAt: (counter + 1) * period, serverTime: now };
}
async function adminFetch(path: string, init: RequestInit = {}) {
  const headers = { apikey: env("SUPABASE_SERVICE_ROLE_KEY"), Authorization: "Bearer " + env("SUPABASE_SERVICE_ROLE_KEY"), "Content-Type": "application/json", ...(init.headers || {}) };
  const r = await fetch(env("SUPABASE_URL") + path, { ...init, headers });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.message || body.msg || body.error || "Supabase-Anfrage fehlgeschlagen.");
  return body;
}
async function requireAdmin(user: any) {
  if (user.id !== ADMIN_USER_ID) throw new Error("Kein Admin-Zugriff.");
}
async function requireCode(input: string) {
  const c = await currentCode();
  if (input !== c.code) throw new Error("Admin-Code falsch oder abgelaufen. Bitte aktuellen Code neu laden.");
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (req.headers.get("origin") !== "https://david-swiss.github.io") return json({ error: "Origin nicht erlaubt." }, 403);
  for (const k of ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"]) {
    if (!env(k)) return json({ error: "Server-Setup fehlt: " + k }, 503);
  }
  try {
    const user = await getUser(req.headers.get("authorization") || "");
    const body = await req.json().catch(() => ({}));
    const action = body.action || "status";
    if (action === "status") {
      const rows = await adminFetch("/rest/v1/user_restrictions?user_id=eq." + encodeURIComponent(user.id) + "&select=restriction_type,reason,expires_at");
      const now = Date.now();
      const active = rows.filter((x: any) => !x.expires_at || new Date(x.expires_at).getTime() > now);
      const ban = active.find((x: any) => x.restriction_type === "ban");
      const mute = active.find((x: any) => x.restriction_type === "mute");
      return json({ allowed: !ban, banned: !!ban, muted: !!mute, restriction: ban || mute || null });
    }
    await requireAdmin(user);
    if (action === "code") return json(await currentCode());
    await requireCode(String(body.code || ""));
    if (action === "rotate-code") {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const secret = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
      await adminFetch("/rest/v1/admin_code_state?id=eq.true", {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ secret, rotated_at: new Date().toISOString() }),
      });
      return json({ ok: true, ...(await currentCode()) });
    }
    if (action === "admin-data") {
      const [users, reports, restrictions, audit] = await Promise.all([
        adminFetch("/auth/v1/admin/users?page=1&per_page=200"),
        adminFetch("/rest/v1/feedback_reports?select=*&order=created_at.desc&limit=200"),
        adminFetch("/rest/v1/user_restrictions?select=*&order=created_at.desc&limit=500"),
        adminFetch("/rest/v1/admin_audit_log?select=*&order=created_at.desc&limit=500"),
      ]);
      const profiles = await adminFetch("/rest/v1/profiles?select=id,username");
      const names = new Map(profiles.map((p: any) => [p.id, p.username]));
      return json({ users: (users.users || []).map((u: any) => ({ id: u.id, username: names.get(u.id) || u.user_metadata?.username || u.email || "Spieler", created_at: u.created_at, last_sign_in_at: u.last_sign_in_at })), reports, restrictions, audit });
    }
    if (action === "restrict") {
      const type = body.type;
      if (!["ban", "mute"].includes(type)) throw new Error("Ungültige Aktion.");
      const userId = String(body.userId || "");
      if (!/^[0-9a-f-]{36}$/i.test(userId) || userId === ADMIN_USER_ID) throw new Error("Ungültige Spieler-ID.");
      const reason = String(body.reason || "").trim().slice(0, 500);
      if (!reason) throw new Error("Bitte einen Grund angeben.");
      const hours = body.hours === "permanent" ? null : Number(body.hours);
      if (hours !== null && (!Number.isFinite(hours) || hours < 1 || hours > 8760)) throw new Error("Dauer muss zwischen 1 Stunde und 365 Tagen liegen.");
      const expires = hours === null ? null : new Date(Date.now() + hours * 3600000).toISOString();
      await adminFetch("/rest/v1/user_restrictions?on_conflict=user_id,restriction_type", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ user_id: userId, restriction_type: type, reason, expires_at: expires, created_by: user.id }) });
      await adminFetch("/rest/v1/admin_audit_log", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ admin_id: user.id, target_user_id: userId, action: type, reason, expires_at: expires }) });
      return json({ ok: true });
    }
    if (action === "remove-restriction") {
      const userId = String(body.userId || ""), type = String(body.type || "");
      if (!["ban", "mute"].includes(type)) throw new Error("Ungültige Aktion.");
      await adminFetch("/rest/v1/user_restrictions?user_id=eq." + encodeURIComponent(userId) + "&restriction_type=eq." + type, { method: "DELETE" });
      await adminFetch("/rest/v1/admin_audit_log", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ admin_id: user.id, target_user_id: userId, action: "remove-" + type, reason: String(body.reason || "Aufgehoben").slice(0, 500) }) });
      return json({ ok: true });
    }
    if (action === "report-status") {
      const id = Number(body.reportId), status = String(body.status);
      if (!Number.isInteger(id) || !["new", "reviewing", "done", "closed"].includes(status)) throw new Error("Ungültiger Report-Status.");
      await adminFetch("/rest/v1/feedback_reports?id=eq." + id, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status }) });
      await adminFetch("/rest/v1/admin_audit_log", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ admin_id: user.id, action: "report-status", reason: "Report #" + id + " → " + status }) });
      return json({ ok: true });
    }
    throw new Error("Unbekannte Aktion.");
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unbekannter Fehler.";
    const status = message.includes("Kein Admin") ? 403 : message.includes("Sitzung") || message.includes("anmelden") ? 401 : 400;
    return json({ error: message }, status);
  }
});
