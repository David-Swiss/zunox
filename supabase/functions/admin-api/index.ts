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
const ADMIN_USER_ID = "882282c8-df8a-4015-b901-f5ac3f3353b1";
async function getUser(auth: string) {
  if (!auth.startsWith("Bearer ")) throw new Error("Bitte zuerst anmelden.");
  const r = await fetch(env("SUPABASE_URL") + "/auth/v1/user", {
    headers: { apikey: env("SUPABASE_ANON_KEY"), Authorization: auth },
  });
  if (!r.ok) throw new Error("Sitzung ungültig. Bitte neu anmelden.");
  return await r.json();
}
async function adminFetch(path: string, init: RequestInit = {}) {
  const headers = { apikey: env("SUPABASE_SERVICE_ROLE_KEY"), Authorization: "Bearer " + env("SUPABASE_SERVICE_ROLE_KEY"), "Content-Type": "application/json", ...(init.headers || {}) };
  const r = await fetch(env("SUPABASE_URL") + path, { ...init, headers });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.message || body.msg || body.error || "Supabase-Anfrage fehlgeschlagen.");
  return body;
}
async function adminFetchAll(path: string, pageSize = 1000) {
  const rows: any[] = [];
  for (let offset = 0; offset < 100000; offset += pageSize) {
    const separator = path.includes("?") ? "&" : "?";
    const page = await adminFetch(path + separator + "limit=" + pageSize, { headers: { Range: offset + "-" + (offset + pageSize - 1) } });
    if (!Array.isArray(page)) throw new Error("Statistikdaten konnten nicht gelesen werden.");
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
  throw new Error("Zu viele Datensätze für die Statistikabfrage.");
}
async function sendInboxMessage(recipientId: string, title: string, body: string, type: string, senderId: string | null = null) {
  await adminFetch("/rest/v1/inbox_messages", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ recipient_user_id: recipientId, sender_user_id: senderId, message_type: type, title, body }),
  });
}

function questPeriod(quest: any) {
  const now = new Date();
  let from = new Date(quest.starts_at);
  let to: Date | null = quest.ends_at ? new Date(quest.ends_at) : null;
  let periodKey = "once";
  if (quest.period_type === "daily") {
    periodKey = now.toISOString().slice(0, 10);
    const start = new Date(periodKey + "T00:00:00.000Z");
    from = start > from ? start : from;
    const end = new Date(start.getTime() + 86400000);
    to = !to || end < to ? end : to;
  } else if (quest.period_type === "weekly") {
    const day = now.getUTCDay() || 7;
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - day + 1));
    periodKey = start.toISOString().slice(0, 10);
    from = start > from ? start : from;
    const end = new Date(start.getTime() + 7 * 86400000);
    to = !to || end < to ? end : to;
  }
  return { periodKey, from: from.toISOString(), to: to?.toISOString() || null };
}
async function questProgress(quest: any, userId: string, period: any) {
  const from = encodeURIComponent(period.from);
  const to = period.to ? "&created_at=lt." + encodeURIComponent(period.to) : "";
  if (quest.audience === "players") {
    const rows = await adminFetch("/rest/v1/zunox_game_reward_claims?user_id=eq." + encodeURIComponent(userId) +
      "&created_at=gte." + from + to + "&select=game_slug,created_at&limit=5000");
    return quest.quest_type === "unique_games" ? new Set(rows.map((x: any) => x.game_slug)).size : rows.length;
  }
  const actionFilter = quest.quest_type === "staff_tickets" ? "ticket-status" : "warning,ban,mute";
  const rows = await adminFetch("/rest/v1/admin_audit_log?admin_id=eq." + encodeURIComponent(userId) +
    "&created_at=gte." + from + to + "&action=in.(" + actionFilter + ")&select=id&limit=5000");
  return rows.length;
}
async function questCards(audience: string, userId: string) {
  const now = encodeURIComponent(new Date().toISOString());
  const quests = await adminFetch("/rest/v1/zunox_quests?audience=eq." + audience +
    "&active=eq.true&starts_at=lte." + now + "&or=(ends_at.is.null,ends_at.gt." + now + ")&select=*&order=sort_order.asc,created_at.desc&limit=50");
  const cards = [];
  for (const quest of quests) {
    const period = questPeriod(quest);
    const [progress, claims] = await Promise.all([
      questProgress(quest, userId, period),
      adminFetch("/rest/v1/zunox_quest_claims?quest_id=eq." + encodeURIComponent(quest.id) +
        "&user_id=eq." + encodeURIComponent(userId) + "&period_key=eq." + encodeURIComponent(period.periodKey) +
        "&select=id,claimed_at,awarded_coins&limit=1"),
    ]);
    const claimed = !!claims[0];
    cards.push({ ...quest, progress: Math.min(Number(quest.target) || 0, progress),
      rawProgress: progress, periodKey: period.periodKey, claimed, claim: claims[0] || null,
      canClaim: !claimed && progress >= Number(quest.target) });
  }
  return cards;
}

async function staffRoleFor(userId: string) {
  if (userId === ADMIN_USER_ID) return "owner";
  const rows = await adminFetch("/rest/v1/staff_roles?user_id=eq." + encodeURIComponent(userId) + "&select=role&limit=1");
  return rows[0]?.role === "mod" ? "mod" : rows[0]?.role === "owner" ? "owner" : "player";
}

async function requireAdmin(user: any) {
  if (user.id !== ADMIN_USER_ID) throw new Error("Kein Admin-Zugriff.");
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (req.headers.get("origin") !== "https://david-swiss.github.io") return json({ error: "Origin nicht erlaubt." }, 403);
  for (const k of ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"]) {
    if (!env(k)) return json({ error: "Server-Setup fehlt: " + k }, 503);
  }
  try {
    const body = await req.json().catch(() => ({}));
    const action = body.action || "status";
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    const validUsername = /^[a-zA-Z0-9_-]{3,18}$/.test(username);
    const validEmail = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(username);
    const playerEmail = (name: string) => name.toLowerCase() + "@players.zunox.invalid";
    async function passwordLogin(name: string, pass: string) {
      const profiles = await adminFetch("/rest/v1/profiles?select=id&username=eq." + encodeURIComponent(name) + "&limit=1");
      let loginEmail = playerEmail(name);
      if (profiles[0]?.id) {
        const account = await adminFetch("/auth/v1/admin/users/" + encodeURIComponent(profiles[0].id));
        const authUser = account.user || account;
        if (typeof authUser.email === "string" && authUser.email) loginEmail = authUser.email;
      }
      const r = await fetch(env("SUPABASE_URL") + "/auth/v1/token?grant_type=password", {
        method: "POST",
        headers: { apikey: env("SUPABASE_ANON_KEY"), "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: pass }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error("Benutzername oder Passwort falsch.");
      return data;
    }
    if (action === "username-login") {
      if ((!validUsername && !validEmail) || password.length < 8) throw new Error("Benutzername/E-Mail oder Passwort falsch.");
      if (validEmail) {
        const r = await fetch(env("SUPABASE_URL") + "/auth/v1/token?grant_type=password", {
          method: "POST",
          headers: { apikey: env("SUPABASE_ANON_KEY"), "Content-Type": "application/json" },
          body: JSON.stringify({ email: username.toLowerCase(), password }),
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error("Benutzername/E-Mail oder Passwort falsch.");
        return json(data);
      }
      return json(await passwordLogin(username, password));
    }
    if (action === "username-register") {
      if (username.toLowerCase() === "zunox_test") throw new Error("Dieser Benutzername ist für den ZUNOX-Testaccount reserviert.");
      if (!validUsername) throw new Error("Benutzername: 3–18 Zeichen, nur Buchstaben, Zahlen, _ oder -.");
      if (password.length < 8 || password.length > 72) throw new Error("Passwort muss 8–72 Zeichen haben.");
      const existing = await adminFetch("/rest/v1/profiles?select=id&username=eq." + encodeURIComponent(username) + "&limit=1");
      if (existing.length) throw new Error("Dieser Benutzername ist bereits vergeben.");
      const created = await adminFetch("/auth/v1/admin/users", {
        method: "POST",
        body: JSON.stringify({ email: playerEmail(username), password, email_confirm: true, user_metadata: { username } }),
      });
      return json(await passwordLogin(username, password));
    }
    if (action === "job-application-submit") {
      const user = await getUser(req.headers.get("authorization") || "");
      const motivation = String(body.motivation || "").trim();
      const experience = String(body.experience || "").trim();
      const scenario = String(body.scenario || "").trim();
      if (motivation.length < 30 || motivation.length > 1200) throw new Error("Die Motivation muss 30–1.200 Zeichen lang sein.");
      if (experience.length < 20 || experience.length > 1200) throw new Error("Die Erfahrung muss 20–1.200 Zeichen lang sein.");
      if (scenario.length < 20 || scenario.length > 1200) throw new Error("Die Situationsantwort muss 20–1.200 Zeichen lang sein.");
      const [existing, profile, roles, restrictions] = await Promise.all([
        adminFetch("/rest/v1/zunox_job_applications?user_id=eq." + encodeURIComponent(user.id) + "&status=in.(new,reviewing)&select=id&limit=1"),
        adminFetch("/rest/v1/profiles?id=eq." + encodeURIComponent(user.id) + "&select=id,username&limit=1"),
        adminFetch("/rest/v1/staff_roles?user_id=eq." + encodeURIComponent(user.id) + "&select=role"),
        adminFetch("/rest/v1/user_restrictions?user_id=eq." + encodeURIComponent(user.id) + "&select=restriction_type,expires_at"),
      ]);
      const activeRestrictions = restrictions.filter((r: any) => !r.expires_at || new Date(r.expires_at).getTime() > Date.now());
      if (activeRestrictions.some((r: any) => r.restriction_type === "ban" || r.restriction_type === "mute")) throw new Error("Dein Account hat eine aktive Einschränkung. Eine Bewerbung ist momentan nicht möglich.");
      if (!profile.length) throw new Error("Dein ZUNOX-Profil wurde nicht gefunden.");
      if (roles.some((r: any) => ["owner", "mod", "dev"].includes(r.role))) throw new Error("Team-Mitglieder können keine Mod-Bewerbung einreichen.");
      if (existing.length) throw new Error("Du hast bereits eine offene Bewerbung. Das Team prüft sie zuerst.");
      const recent = await adminFetch("/rest/v1/zunox_job_applications?user_id=eq." + encodeURIComponent(user.id) + "&created_at=gte." + encodeURIComponent(new Date(Date.now() - 7 * 86400000).toISOString()) + "&select=id&limit=1");
      if (recent.length) throw new Error("Nach einer Bewerbung kannst du nach 7 Tagen erneut eine einreichen.");
      const created = await adminFetch("/rest/v1/zunox_job_applications", {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({ user_id: user.id, motivation, experience, scenario }),
      });
      await adminFetch("/rest/v1/admin_audit_log", {
        method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ admin_id: user.id, action: "job-application-submit", reason: "Mod-Bewerbung eingereicht" }),
      });
      return json({ ok: true, applicationId: created[0]?.id });
    }
    if (action === "my-job-application") {
      const user = await getUser(req.headers.get("authorization") || "");
      const rows = await adminFetch("/rest/v1/zunox_job_applications?user_id=eq." + encodeURIComponent(user.id) + "&select=id,status,created_at,updated_at&order=created_at.desc&limit=1");
      return json({ application: rows[0] || null });
    }
    if (action === "set-username-password") {
      const user = await getUser(req.headers.get("authorization") || "");
      const name = String(user.user_metadata?.username || "").trim();
      if (!/^[a-zA-Z0-9_-]{3,18}$/.test(name)) throw new Error("Für diesen Account wurde kein gültiger Spielername gefunden.");
      if (password.length < 8 || password.length > 72) throw new Error("Passwort muss 8–72 Zeichen haben.");
      await adminFetch("/auth/v1/admin/users/" + encodeURIComponent(user.id), {
        method: "PUT",
        body: JSON.stringify({ ...(String(user.email || "").endsWith("@players.zunox.invalid") || !user.email ? { email: playerEmail(name), email_confirm: true } : {}), password, user_metadata: { ...user.user_metadata, username: name } }),
      });
      return json(await passwordLogin(name, password));
    }
    const user = await getUser(req.headers.get("authorization") || "");
    if (action === "start-player-test") {
      await requireAdmin(user);
      const testName = "zunox_test";
      const testEmail = playerEmail(testName);
      const existing = await adminFetch("/rest/v1/profiles?select=id&username=eq." + encodeURIComponent(testName) + "&limit=1");
      const temporaryPassword = crypto.randomUUID() + crypto.randomUUID();
      let testUserId = existing[0]?.id || "";
      if (testUserId) {
        const current = await adminFetch("/auth/v1/admin/users/" + encodeURIComponent(testUserId));
        const account = current.user || current;
        if (account.user_metadata?.zunox_test_account !== true) throw new Error("Der reservierte Test-Spielername ist bereits anderweitig vergeben.");
        await adminFetch("/auth/v1/admin/users/" + encodeURIComponent(testUserId), {
          method: "PUT",
          body: JSON.stringify({ email: testEmail, email_confirm: true, password: temporaryPassword, ban_duration: "none", user_metadata: { ...account.user_metadata, username: testName, zunox_test_account: true } }),
        });
      } else {
        const created = await adminFetch("/auth/v1/admin/users", {
          method: "POST",
          body: JSON.stringify({ email: testEmail, email_confirm: true, password: temporaryPassword, user_metadata: { username: testName, zunox_test_account: true } }),
        });
        const account = created.user || created;
        testUserId = account.id;
        if (!testUserId) throw new Error("Der Test-Account konnte nicht erstellt werden.");
      }
      const filter = encodeURIComponent(testUserId);
      await adminFetch("/rest/v1/player_rank_economy?on_conflict=user_id", {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ user_id: testUserId, coins: 0, playtime_seconds: 0, free_rank_code: "unranked", premium_rank_code: null, supporter_rank_code: null, last_heartbeat_at: null, last_daily_reward_at: null }),
      });
      for (const path of [
        "/rest/v1/rank_transactions?user_id=eq." + filter,
        "/rest/v1/game_scores?user_id=eq." + filter,
        "/rest/v1/zunox_game_reward_claims?user_id=eq." + filter,
        "/rest/v1/zunox_fishing_profiles?user_id=eq." + filter,
        "/rest/v1/zunox_market_inventory?user_id=eq." + filter,
        "/rest/v1/player_achievements?user_id=eq." + filter,
        "/rest/v1/player_favorites?user_id=eq." + filter,
        "/rest/v1/inbox_messages?recipient_user_id=eq." + filter,
        "/rest/v1/staff_roles?user_id=eq." + filter,
        "/rest/v1/user_restrictions?user_id=eq." + filter,
      ]) await adminFetch(path, { method: "DELETE" });
      await adminFetch("/rest/v1/admin_audit_log", {
        method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ admin_id: user.id, target_user_id: testUserId, action: "start-player-test", reason: "Separater normaler Spieler-Testaccount zurückgesetzt" }),
      });
      return json(await passwordLogin(testName, temporaryPassword));
    }
    if (action === "status") {
      const rows = await adminFetch("/rest/v1/user_restrictions?user_id=eq." + encodeURIComponent(user.id) + "&select=restriction_type,reason,expires_at");
      const now = Date.now();
      const active = rows.filter((x: any) => !x.expires_at || new Date(x.expires_at).getTime() > now);
      const ban = active.find((x: any) => x.restriction_type === "ban");
      const mute = active.find((x: any) => x.restriction_type === "mute");
      return json({ allowed: !ban, banned: !!ban, muted: !!mute, restriction: ban || mute || null });
    }
    if (action === "rank-resume") {
      await adminFetch("/rest/v1/player_rank_economy?on_conflict=user_id", {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ user_id: user.id, last_heartbeat_at: new Date().toISOString() }),
      });
      return json({ ok: true });
    }
    if (action === "rank-info" || action === "rank-heartbeat") {
      const [rank, staffRole] = await Promise.all([
        adminFetch("/rest/v1/rpc/zunox_rank_heartbeat", {
          method: "POST", body: JSON.stringify({ p_user_id: user.id }),
        }),
        staffRoleFor(user.id),
      ]);
      return json({ ...rank, staffRole, unlimitedCoins: user.id === ADMIN_USER_ID });
    }
    if (action === "game-reward") {
      const gameSlug = String(body.gameSlug || "").toLowerCase();
      const activeSeconds = Number(body.activeSeconds);
      if (!/^[a-z0-9-]{2,40}$/.test(gameSlug) || !Number.isInteger(activeSeconds) || activeSeconds < 50 || activeSeconds > 75) {
        throw new Error("Ungültige Spielbelohnung.");
      }
      const reward = await adminFetch("/rest/v1/rpc/zunox_game_play_reward", {
        method: "POST",
        body: JSON.stringify({ p_user_id: user.id, p_game_slug: gameSlug, p_active_seconds: activeSeconds }),
      });
      return json({ ...reward, unlimitedCoins: user.id === ADMIN_USER_ID });
    }
    if (action === "rank-buy-coins") {
      return json({ error: "Käufliche Ränge wurden bei ZUNOX deaktiviert." }, 410);
    }
    if (action === "void-shop-data") {
      const [walletRows, upgradeRows] = await Promise.all([
        adminFetch("/rest/v1/player_rank_economy?user_id=eq." + encodeURIComponent(user.id) + "&select=coins&limit=1"),
        adminFetch("/rest/v1/zunox_void_upgrades?user_id=eq." + encodeURIComponent(user.id) + "&select=hull_level,regen_level,xp_level,magnet_level&limit=1"),
      ]);
      const row = upgradeRows[0] || {};
      const unlimitedCoins = user.id === ADMIN_USER_ID;
      const levels = { hull: Number(row.hull_level || 0), regen: Number(row.regen_level || 0), xp: Number(row.xp_level || 0), magnet: Number(row.magnet_level || 0) };
      const catalog = [
        { id: "hull", name: "Verstärkte Hülle", description: "+8 Start-Lebenspunkte pro Stufe.", basePrice: 300, maxLevel: 10, level: levels.hull },
        { id: "regen", name: "Nano-Regeneration", description: "+0,12 Lebenspunkte pro Sekunde.", basePrice: 500, maxLevel: 5, level: levels.regen },
        { id: "xp", name: "XP-Verstärker", description: "+5 % Erfahrung pro Stufe.", basePrice: 350, maxLevel: 10, level: levels.xp },
        { id: "magnet", name: "Gravitations-Sammler", description: "+12 % Sammelradius pro Stufe.", basePrice: 250, maxLevel: 8, level: levels.magnet },
      ].map(item => ({ ...item, price: unlimitedCoins ? 0 : item.basePrice * (item.level + 1) }));
      return json({ coins: unlimitedCoins ? 9007199254740991 : Number(walletRows[0]?.coins || 0), unlimitedCoins, upgrades: levels, items: catalog, revivePrice: unlimitedCoins ? 0 : 600 });
    }
    if (action === "void-shop-buy" || action === "void-revive") {
      const itemId = action === "void-revive" ? "revive" : String(body.itemId || "");
      if (!["hull", "regen", "xp", "magnet", "revive"].includes(itemId)) throw new Error("Dieses Upgrade gibt es nicht.");
      const runId = action === "void-revive" ? String(body.runId || "") : null;
      if (action === "void-revive" && !/^[0-9a-f-]{36}$/i.test(runId || "")) throw new Error("Ungültige Run-ID.");
      const purchase = await adminFetch("/rest/v1/rpc/zunox_void_shop_purchase", {
        method: "POST", body: JSON.stringify({ p_user_id: user.id, p_item_id: itemId, p_run_id: runId }),
      });
      return json(purchase);
    }
    if (action === "prize-machine-data") {
      const [walletRows, claims, dailyClaims, bonusRows] = await Promise.all([
        adminFetch("/rest/v1/player_rank_economy?user_id=eq." + encodeURIComponent(user.id) + "&select=coins&limit=1"),
        adminFetch("/rest/v1/zunox_prize_machine_claims?user_id=eq." + encodeURIComponent(user.id) + "&select=claim_day,claimed_at,item_sku,rarity&order=claimed_at.desc&limit=1"),
        adminFetch("/rest/v1/zunox_prize_machine_claims?user_id=eq." + encodeURIComponent(user.id) + "&spin_number=eq.0&select=claim_day&order=claimed_at.desc&limit=1"),
        adminFetch("/rest/v1/zunox_prize_machine_bonus_spins?user_id=eq." + encodeURIComponent(user.id) + "&select=remaining_spins&limit=1"),
      ]);
      const lastClaim = claims[0] || null;
      let lastItem = null;
      if (lastClaim?.item_sku) {
        const items = await adminFetch("/rest/v1/zunox_market_items?sku=eq." + encodeURIComponent(lastClaim.item_sku) + "&select=name,category,rarity,exclusive_label&limit=1");
        lastItem = items[0] || null;
      }
      return json({ coins: Number(walletRows[0]?.coins || 0), lastClaim: lastClaim ? { ...lastClaim, ...(lastItem || {}) } : null, dailyUsed: !!dailyClaims[0] && dailyClaims[0].claim_day === new Date().toISOString().slice(0,10), bonusSpins: Number(bonusRows[0]?.remaining_spins || 0) });
    }
    if (action === "prize-machine-play") {
      const result = await adminFetch("/rest/v1/rpc/zunox_prize_machine_spin", {
        method: "POST", body: JSON.stringify({ p_user_id: user.id }),
      });
      return json(result);
    }
    if (action === "market-catalog") {
      const [walletRows, items, inventory] = await Promise.all([
        adminFetch("/rest/v1/player_rank_economy?user_id=eq." + encodeURIComponent(user.id) + "&select=coins"),
        adminFetch("/rest/v1/zunox_market_items?active=eq.true&select=sku,name,description,category,rarity,price,style_value,exclusive_label,available_until&order=sort_order.asc"),
        adminFetch("/rest/v1/zunox_market_inventory?user_id=eq." + encodeURIComponent(user.id) + "&select=item_sku,category,equipped,purchased_at&order=purchased_at.desc"),
      ]);
      const unlimitedCoins = user.id === ADMIN_USER_ID;
      return json({ coins: unlimitedCoins ? Number.MAX_SAFE_INTEGER : Number(walletRows[0]?.coins || 0), unlimitedCoins, items, inventory });
    }
    if (action === "market-buy") {
      const sku = String(body.sku || "");
      if (!/^[a-z0-9-]{2,64}$/.test(sku)) throw new Error("Ungültiges Item.");
      if (user.id === ADMIN_USER_ID) {
        const [items, owned] = await Promise.all([
          adminFetch("/rest/v1/zunox_market_items?sku=eq." + encodeURIComponent(sku) + "&active=eq.true&select=sku,name,category,price,available_until"),
          adminFetch("/rest/v1/zunox_market_inventory?user_id=eq." + encodeURIComponent(user.id) + "&item_sku=eq." + encodeURIComponent(sku) + "&select=item_sku"),
        ]);
        const item = items[0];
        if (!item) throw new Error("Dieses Item ist nicht verfügbar.");
        if (item.available_until && new Date(item.available_until).getTime() <= Date.now()) throw new Error("Dieses Limited-Edition-Item ist nicht mehr verfügbar.");
        if (owned.length) throw new Error("Du besitzt dieses Item bereits.");
        await adminFetch("/rest/v1/zunox_market_inventory", {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ user_id: user.id, item_sku: item.sku, category: item.category, equipped: false }),
        });
        await adminFetch("/rest/v1/rank_transactions", {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ user_id: user.id, transaction_type: "shop_purchase", coin_delta: 0, note: "ZUNOX MARKET: " + item.name + " (kostenlos für Admin)" }),
        });
        return json({ ok: true, sku, price: 0, coins: Number.MAX_SAFE_INTEGER, unlimitedCoins: true });
      }
      const purchase = await adminFetch("/rest/v1/rpc/zunox_market_buy", {
        method: "POST", body: JSON.stringify({ p_user_id: user.id, p_sku: sku }),
      });
      const walletRows = await adminFetch("/rest/v1/player_rank_economy?user_id=eq." + encodeURIComponent(user.id) + "&select=coins");
      return json({ ...purchase, coins: Number(walletRows[0]?.coins || 0), unlimitedCoins: false });
    }
    if (action === "market-equip") {
      const sku = String(body.sku || "");
      if (!/^[a-z0-9-]{2,64}$/.test(sku)) throw new Error("Ungültiges Item.");
      const equipped = await adminFetch("/rest/v1/rpc/zunox_market_equip", {
        method: "POST", body: JSON.stringify({ p_user_id: user.id, p_sku: sku }),
      });
      return json(equipped);
    }
    if (action === "inbox") {
      const rows = await adminFetch("/rest/v1/inbox_messages?recipient_user_id=eq." + encodeURIComponent(user.id) + "&select=id,message_type,title,body,created_at,read_at&order=created_at.desc&limit=100");
      return json({ messages: rows, unreadCount: rows.filter((x: any) => !x.read_at).length });
    }
    if (action === "mark-message-read") {
      const messageId = String(body.messageId || "");
      if (!/^[0-9a-f-]{36}$/i.test(messageId)) throw new Error("Ungültige Nachrichten-ID.");
      await adminFetch("/rest/v1/inbox_messages?id=eq." + encodeURIComponent(messageId) + "&recipient_user_id=eq." + encodeURIComponent(user.id) + "&read_at=is.null", {
        method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ read_at: new Date().toISOString() }),
      });
      return json({ ok: true });
    }

    if (action === "quest-list") {
      const role = await staffRoleFor(user.id);
      if (role !== "player") return json({ quests: [], staff: true, staffRole: role });
      return json({ quests: await questCards("players", user.id) });
    }
    if (action === "team-quest-list") {
      return json({ quests: [] });
    }
    if (action === "quest-claim") {
      const questId = String(body.questId || "");
      if (!/^[0-9a-f-]{36}$/i.test(questId)) throw new Error("Ungültige Quest.");
      const rows = await adminFetch("/rest/v1/zunox_quests?id=eq." + encodeURIComponent(questId) + "&select=*&limit=1");
      const quest = rows[0];
      if (!quest || !quest.active || new Date(quest.starts_at) > new Date() || (quest.ends_at && new Date(quest.ends_at) <= new Date())) throw new Error("Diese Quest ist nicht mehr aktiv.");
      if (quest.audience !== "players") throw new Error("Diese Quest ist nicht verfügbar.");
      if (await staffRoleFor(user.id) !== "player") throw new Error("Quests sind nur für normale Spieler verfügbar.");
      const period = questPeriod(quest);
      const progress = await questProgress(quest, user.id, period);
      if (progress < Number(quest.target)) throw new Error("Quest noch nicht abgeschlossen (" + progress + "/" + quest.target + ").");
      let awardedCoins = 0;
      if (quest.audience === "players" && Number(quest.reward_coins) > 0) {
        const multiplier = Number(await adminFetch("/rest/v1/rpc/zunox_coin_multiplier", {
          method: "POST", body: JSON.stringify({ p_user_id: user.id }),
        })) || 1;
        awardedCoins = Math.round(Number(quest.reward_coins) * multiplier);
      }
      const result = await adminFetch("/rest/v1/rpc/zunox_quest_claim_reward", {
        method: "POST", body: JSON.stringify({ p_quest_id: quest.id, p_user_id: user.id, p_period_key: period.periodKey, p_awarded_coins: awardedCoins }),
      });
      return json({ ...result, questTitle: quest.title, progress, target: quest.target });
    }
    if (action === "quest-admin-data" || action === "quest-admin-save" || action === "quest-admin-delete") {
      await requireAdmin(user);
      if (action === "quest-admin-data") {
        const [quests, claims] = await Promise.all([
          adminFetch("/rest/v1/zunox_quests?audience=eq.players&select=*&order=created_at.desc&limit=200"),
          adminFetch("/rest/v1/zunox_quest_claims?select=quest_id&limit=5000"),
        ]);
        const counts = new Map<string, number>();
        for (const claim of claims) counts.set(claim.quest_id, (counts.get(claim.quest_id) || 0) + 1);
        return json({ quests: quests.map((q: any) => ({ ...q, claimCount: counts.get(q.id) || 0 })) });
      }
      const questId = String(body.questId || "");
      if (action === "quest-admin-delete") {
        if (!/^[0-9a-f-]{36}$/i.test(questId)) throw new Error("Ungültige Quest.");
        await adminFetch("/rest/v1/zunox_quests?id=eq." + encodeURIComponent(questId), {
          method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ active: false }),
        });
        return json({ ok: true, archived: true });
      }
      const title = String(body.title || "").trim();
      const description = String(body.description || "").trim();
      const audience = "players";
      const questType = String(body.questType || "");
      const target = Number(body.target);
      const rewardCoins = Number(body.rewardCoins || 0);
      const periodType = String(body.periodType || "daily");
      const startsAt = body.startsAt ? new Date(body.startsAt) : new Date();
      const endsAt = body.endsAt ? new Date(body.endsAt) : null;
      const validTypes = ["play_sessions", "unique_games"];
      if (title.length < 3 || title.length > 80 || description.length < 3 || description.length > 240) throw new Error("Titel oder Beschreibung ist ungültig.");
      if (!validTypes.includes(questType)) throw new Error("Ungültiger Quest-Typ.");
      if (!["daily", "weekly", "once"].includes(periodType)) throw new Error("Ungültiger Quest-Rhythmus.");
      if (!Number.isInteger(target) || target < 1 || target > 100) throw new Error("Ziel muss zwischen 1 und 100 liegen.");
      if (!Number.isInteger(rewardCoins) || rewardCoins < 0 || rewardCoins > 100000) throw new Error("Ungültige Coin-Belohnung.");
      if (!Number.isFinite(startsAt.getTime()) || (endsAt && (!Number.isFinite(endsAt.getTime()) || endsAt <= startsAt))) throw new Error("Ungültiger Quest-Zeitraum.");
      const payload = { title, description, audience, quest_type: questType, period_type: periodType, target, reward_coins: rewardCoins,
        active: body.active !== false, starts_at: startsAt.toISOString(), ends_at: endsAt?.toISOString() || null,
        sort_order: Math.max(0, Math.min(999, Number(body.sortOrder) || 0)) };
      let saved;
      if (questId) {
        if (!/^[0-9a-f-]{36}$/i.test(questId)) throw new Error("Ungültige Quest-ID.");
        saved = await adminFetch("/rest/v1/zunox_quests?id=eq." + encodeURIComponent(questId) + "&select=*", {
          method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(payload),
        });
      } else {
        saved = await adminFetch("/rest/v1/zunox_quests?select=*", {
          method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ ...payload, created_by: user.id }),
        });
      }
      if (!Array.isArray(saved) || !saved.length) throw new Error("Quest konnte nicht gespeichert werden.");
      return json({ ok: true, quest: saved[0] });
    }
    if (action === "team-access") {
      const roles = user.id === ADMIN_USER_ID ? [{ role: "owner" }] :
        await adminFetch("/rest/v1/staff_roles?user_id=eq." + encodeURIComponent(user.id) + "&select=role");
      const role = roles[0]?.role === "mod" || roles[0]?.role === "owner" ? roles[0].role : "player";
      return json({ role, canManageTickets: role === "mod" || role === "owner" });
    }
    if (action === "dashboard-stats") {
      const isOwner = user.id === ADMIN_USER_ID;
      const actorRoles = isOwner ? [{ role: "owner" }] : await adminFetch("/rest/v1/staff_roles?user_id=eq." + encodeURIComponent(user.id) + "&select=role");
      const actorRole = actorRoles[0]?.role || "player";
      if (actorRole !== "owner" && actorRole !== "mod") throw new Error("Kein Mod- oder Owner-Zugriff.");
      const sinceWeek = new Date(Date.now() - 7 * 86400000).toISOString();
      const sinceMonth = new Date(Date.now() - 30 * 86400000).toISOString();
      const [profiles, economyRows, restrictions, reports, staffRoles, audit] = await Promise.all([
        adminFetchAll("/rest/v1/profiles?select=id,username,created_at"),
        adminFetchAll("/rest/v1/player_rank_economy?select=user_id,coins,playtime_seconds,last_heartbeat_at"),
        adminFetchAll("/rest/v1/user_restrictions?select=restriction_type,expires_at"),
        adminFetchAll("/rest/v1/feedback_reports?select=status"),
        adminFetchAll("/rest/v1/staff_roles?select=user_id,role"),
        adminFetchAll("/rest/v1/admin_audit_log?select=created_at&created_at=gte." + encodeURIComponent(sinceMonth)),
      ]);
      const players = profiles.filter((p: any) => p.username !== "zunox_test");
      const playerIds = new Set(players.map((p: any) => p.id));
      const economy = economyRows.filter((e: any) => playerIds.has(e.user_id));
      const now = Date.now();
      const activeRestrictions = restrictions.filter((r: any) => !r.expires_at || new Date(r.expires_at).getTime() > now);
      const totalPlaytimeSeconds = economy.reduce((sum: number, e: any) => sum + Math.max(0, Number(e.playtime_seconds) || 0), 0);
      const totalCoins = economy.reduce((sum: number, e: any) => sum + Math.max(0, Number(e.coins) || 0), 0);
      const activePlayers = economy.filter((e: any) => e.last_heartbeat_at && now - new Date(e.last_heartbeat_at).getTime() <= 5 * 60 * 1000).length;
      const teamIds = new Set(staffRoles.filter((r: any) => ["owner", "mod", "dev"].includes(r.role)).map((r: any) => r.user_id));
      teamIds.add(ADMIN_USER_ID);
      return json({ role: actorRole, generatedAt: new Date().toISOString(), players: players.length,
        newPlayers7d: players.filter((p: any) => p.created_at && p.created_at >= sinceWeek).length,
        totalPlaytimeSeconds, averagePlaytimeSeconds: players.length ? Math.round(totalPlaytimeSeconds / players.length) : 0,
        activePlayers5m: activePlayers, totalCoins, teamMembers: teamIds.size,
        openTickets: reports.filter((r: any) => !["done", "closed"].includes(r.status)).length,
        activeBans: activeRestrictions.filter((r: any) => r.restriction_type === "ban").length,
        activeMutes: activeRestrictions.filter((r: any) => r.restriction_type === "mute").length, auditEvents30d: audit.length });
    }
    if (["job-applications-data", "job-application-update"].includes(action)) {
      const actorRoles = user.id === ADMIN_USER_ID ? [{ role: "owner" }] :
        await adminFetch("/rest/v1/staff_roles?user_id=eq." + encodeURIComponent(user.id) + "&select=role");
      const actorRole = actorRoles[0]?.role || "player";
      if (actorRole !== "owner") throw new Error("Nur der Owner darf Mod-Bewerbungen ansehen oder verwalten.");
      if (action === "job-applications-data") {
        const [applications, profiles] = await Promise.all([
          adminFetch("/rest/v1/zunox_job_applications?select=*&order=created_at.desc&limit=300"),
          adminFetch("/rest/v1/profiles?select=id,username"),
        ]);
        const names = new Map(profiles.map((p: any) => [p.id, p.username]));
        return json({ applications: applications.map((a: any) => ({ ...a, username: names.get(a.user_id) || "Spieler" })) });
      }
      const id = Number(body.applicationId);
      const status = String(body.status || "");
      const staffNote = String(body.staffNote || "").trim();
      if (!Number.isSafeInteger(id) || id < 1) throw new Error("Ungültige Bewerbungs-ID.");
      if (!["new", "reviewing", "accepted", "rejected"].includes(status)) throw new Error("Ungültiger Bewerbungsstatus.");
      if (staffNote.length > 1000) throw new Error("Interne Notiz darf maximal 1.000 Zeichen lang sein.");
      const rows = await adminFetch("/rest/v1/zunox_job_applications?id=eq." + id + "&select=id,user_id,status");
      if (!rows.length) throw new Error("Bewerbung wurde nicht gefunden.");
      const application = rows[0];
      const updated = await adminFetch("/rest/v1/zunox_job_applications?id=eq." + id + "&select=id,status,staff_note", {
        method: "PATCH", headers: { Prefer: "return=representation" },
        body: JSON.stringify({ status, staff_note: staffNote || null, reviewed_by: user.id, reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString() }),
      });
      const statusLabels: Record<string, string> = { new: "wurde als neu markiert", reviewing: "wird geprüft", accepted: "angenommen", rejected: "abgelehnt" };
      await sendInboxMessage(application.user_id, "Update zu deiner Mod-Bewerbung",
        "Deine Bewerbung bei ZUNOX " + statusLabels[status] + ". " + (status === "reviewing" ? "Das Team meldet sich, sobald es Neuigkeiten gibt." : "Du findest den aktuellen Stand im Bereich Tickets → Mod-Bewerbung."),
        "system", user.id);
      await adminFetch("/rest/v1/admin_audit_log", {
        method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ admin_id: user.id, target_user_id: application.user_id, action: "job-application-" + status, reason: "Mod-Bewerbung #" + id + " bearbeitet" }),
      });
      return json({ ok: true, application: updated[0] });
    }
    if (action === "ticket-data" || action === "ticket-status" || action === "ticket-reward" || action === "ticket-assign" || action === "ticket-comment") {
      const isOwner = user.id === ADMIN_USER_ID;
      const roles = isOwner ? [{ role: "owner" }] :
        await adminFetch("/rest/v1/staff_roles?user_id=eq." + encodeURIComponent(user.id) + "&select=role");
      const role = roles[0]?.role || "player";
      if (!isOwner && role !== "mod") throw new Error("Kein Mod- oder Owner-Zugriff.");
      if (action === "ticket-data") {
        const [reports, profiles, staffRoles, comments] = await Promise.all([
          adminFetch("/rest/v1/feedback_reports?select=*&order=created_at.desc&limit=300"),
          adminFetch("/rest/v1/profiles?select=id,username"),
          adminFetch("/rest/v1/staff_roles?select=user_id,role"),
          adminFetch("/rest/v1/ticket_staff_comments?select=*&order=created_at.asc&limit=600"),
        ]);
        const names = new Map(profiles.map((p: any) => [p.id, p.username]));
        const staff = staffRoles.filter((x: any) => x.role === "mod" || x.role === "owner").map((x: any) => ({ user_id: x.user_id, role: x.role, username: names.get(x.user_id) || "Team" }));
        return json({ role, staff, comments: comments.map((x: any) => ({ ...x, username: names.get(x.author_id) || "Team" })), tickets: reports.map((r: any) => ({ ...r, username: names.get(r.user_id) || "Spieler" })) });
      }
      const reportId = Number(body.reportId);
      if (!Number.isSafeInteger(reportId) || reportId < 1) throw new Error("Ungültige Ticket-ID.");
      if (action === "ticket-assign") {
        const assignedTo = body.assignedTo ? String(body.assignedTo) : null;
        if (assignedTo && !/^[0-9a-f-]{36}$/i.test(assignedTo)) throw new Error("Ungültiger Team-Account.");
        if (assignedTo) {
          const target = assignedTo === ADMIN_USER_ID ? [{ role: "owner" }] : await adminFetch("/rest/v1/staff_roles?user_id=eq." + encodeURIComponent(assignedTo) + "&select=role");
          if (!target.length || !["mod", "owner"].includes(target[0].role)) throw new Error("Tickets können nur Mods oder Owner zugewiesen werden.");
        }
        const updated = await adminFetch("/rest/v1/feedback_reports?id=eq." + reportId + "&select=id,assigned_to", {
          method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ assigned_to: assignedTo }),
        });
        if (!Array.isArray(updated) || updated.length !== 1) throw new Error("Ticket wurde nicht gefunden.");
        await adminFetch("/rest/v1/admin_audit_log", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ admin_id: user.id, action: "ticket-assign", reason: "Ticket #" + reportId + " zugewiesen an " + (assignedTo || "niemand") }) });
        return json({ ok: true, assignedTo });
      }
      if (action === "ticket-comment") {
        const comment = String(body.comment || "").trim();
        if (comment.length < 1 || comment.length > 1200) throw new Error("Interne Notiz muss 1–1200 Zeichen lang sein.");
        await adminFetch("/rest/v1/ticket_staff_comments", {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ report_id: reportId, author_id: user.id, body: comment }),
        });
        await adminFetch("/rest/v1/admin_audit_log", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ admin_id: user.id, action: "ticket-comment", reason: "Interne Notiz zu Ticket #" + reportId }) });
        return json({ ok: true });
      }
      if (action === "ticket-reward") {
        const result = await adminFetch("/rest/v1/rpc/zunox_reward_feedback_report", {
          method: "POST",
          body: JSON.stringify({ p_report_id: reportId, p_reviewer_id: user.id }),
        });
        const warning: string[] = [];
        try {
          await sendInboxMessage(String(result.user_id), "Dein Ticket hat ZUNOX geholfen!",
            "Danke für deinen Beitrag! Dein Ticket #" + reportId + " wurde vom Team als hilfreich bestätigt. Dir wurden einmalig 50.000 Coins gutgeschrieben.",
            "system", user.id);
        } catch (error) { warning.push("Die Coin-Belohnung wurde vergeben, aber die Nachricht konnte nicht gesendet werden."); }
        return json({ ...result, warning });
      }
      const status = String(body.status || "");
      if (!["new", "reviewing", "done", "closed"].includes(status)) throw new Error("Ungültiger Ticket-Status.");
      const updated = await adminFetch("/rest/v1/feedback_reports?id=eq." + reportId + "&select=id,status,rewarded_at", {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ status }),
      });
      if (!Array.isArray(updated) || updated.length !== 1) throw new Error("Ticket wurde nicht gefunden.");
      await adminFetch("/rest/v1/admin_audit_log", {
        method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ admin_id: user.id, action: "ticket-status", reason: "Ticket #" + reportId + " → " + status }),
      });
      return json({ ok: true, ticket: updated[0] });
    }
    if (action === "mod-search" || action === "mod-player-detail" || action === "mod-action" || action === "mod-remove-restriction" || action === "mod-note-add") {
      const actorRoles = user.id === ADMIN_USER_ID ? [{ role: "owner" }] :
        await adminFetch("/rest/v1/staff_roles?user_id=eq." + encodeURIComponent(user.id) + "&select=role");
      const actorRole = actorRoles[0]?.role || "player";
      if (actorRole !== "owner" && actorRole !== "mod") throw new Error("Kein Mod- oder Owner-Zugriff.");
      if (action === "mod-search") {
        const query = String(body.query || "").trim();
        if (!/^[A-Za-z0-9_-]{3,18}$/.test(query)) throw new Error("Bitte mindestens 3 gültige Zeichen eingeben.");
        const profiles = await adminFetch("/rest/v1/profiles?username=ilike.*" + encodeURIComponent(query) + "*&select=id,username&order=username.asc&limit=20");
        return json({ players: profiles });
      }
      const userId = String(body.userId || "");
      if (!/^[0-9a-f-]{36}$/i.test(userId) || userId === user.id) throw new Error("Ungültiger Spieler.");
      const [profiles, targetRoles] = await Promise.all([
        adminFetch("/rest/v1/profiles?id=eq." + encodeURIComponent(userId) + "&select=id,username"),
        adminFetch("/rest/v1/staff_roles?user_id=eq." + encodeURIComponent(userId) + "&select=role"),
      ]);
      if (!profiles.length) throw new Error("Spielerprofil wurde nicht gefunden.");
      const targetRole = targetRoles[0]?.role || "player";
      if (targetRole !== "player") throw new Error("Team-Mitglieder können nur vom Owner verwaltet werden.");
      if (action === "mod-player-detail") {
        const [restrictions, warnings, notes] = await Promise.all([
          adminFetch("/rest/v1/user_restrictions?user_id=eq." + encodeURIComponent(userId) + "&select=id,restriction_type,reason,expires_at,created_by,created_at&order=created_at.desc"),
          adminFetch("/rest/v1/player_warnings?user_id=eq." + encodeURIComponent(userId) + "&select=id,reason,created_by,created_at&order=created_at.desc&limit=30"),
          adminFetch("/rest/v1/staff_player_notes?user_id=eq." + encodeURIComponent(userId) + "&select=id,note,author_id,created_at&order=created_at.desc&limit=50"),
        ]);
        const staffProfiles = await adminFetch("/rest/v1/profiles?select=id,username");
        const staffNames = new Map(staffProfiles.map((p: any) => [p.id, p.username]));
        return json({ player: profiles[0], restrictions, warnings, notes: notes.map((n: any) => ({ ...n, author_name: staffNames.get(n.author_id) || "Team" })) });
      }
      if (action === "mod-note-add") {
        const note = String(body.note || "").trim();
        if (note.length < 3 || note.length > 1200) throw new Error("Interne Notiz muss 3–1200 Zeichen lang sein.");
        await adminFetch("/rest/v1/staff_player_notes", {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ user_id: userId, author_id: user.id, note }),
        });
        await adminFetch("/rest/v1/admin_audit_log", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ admin_id: user.id, target_user_id: userId, action: "staff-player-note", reason: "Interne Spielernotiz hinzugefügt" }) });
        return json({ ok: true });
      }
      if (action === "mod-action") {
        const type = String(body.type || "");
        const reason = String(body.reason || "").trim().slice(0, 500);
        if (reason.length < 3) throw new Error("Bitte einen Grund mit mindestens 3 Zeichen angeben.");
        if (type === "warn") {
          await adminFetch("/rest/v1/player_warnings", {
            method: "POST", headers: { Prefer: "return=representation" },
            body: JSON.stringify({ user_id: userId, reason, created_by: user.id }),
          });
          await adminFetch("/rest/v1/admin_audit_log", {
            method: "POST", headers: { Prefer: "return=minimal" },
            body: JSON.stringify({ admin_id: user.id, target_user_id: userId, action: "warning", reason }),
          });
          await sendInboxMessage(userId, "Du hast eine Verwarnung erhalten", "Grund: " + reason + "\n\nBitte beachte die ZUNOX-Regeln.", "moderation", user.id);
          return json({ ok: true, type });
        }
        if (type !== "ban" && type !== "mute") throw new Error("Ungültige Moderationsaktion.");
        const hours = Number(body.hours);
        if (!Number.isInteger(hours) || hours < 1 || hours > 24) throw new Error("Mods dürfen nur zeitlich begrenzt bis maximal 24 Stunden bannen oder muten.");
        const oldRows = await adminFetch("/rest/v1/user_restrictions?user_id=eq." + encodeURIComponent(userId) + "&restriction_type=eq." + type + "&select=*");
        const previous = oldRows[0] || null;
        if (previous && (!previous.expires_at || new Date(previous.expires_at).getTime() > Date.now())) {
          throw new Error("Es besteht bereits eine aktive Einschränkung. Bitte zuerst den Owner kontaktieren.");
        }
        const expires = new Date(Date.now() + hours * 3600000).toISOString();
        await adminFetch("/rest/v1/user_restrictions?on_conflict=user_id,restriction_type", {
          method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({ user_id: userId, restriction_type: type, reason, expires_at: expires, created_by: user.id }),
        });
        if (type === "ban") {
          try {
            await adminFetch("/auth/v1/admin/users/" + encodeURIComponent(userId), {
              method: "PUT", body: JSON.stringify({ ban_duration: String(hours) + "h" }),
            });
          } catch (error) {
            if (previous) {
              await adminFetch("/rest/v1/user_restrictions?on_conflict=user_id,restriction_type", {
                method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
                body: JSON.stringify({ user_id: userId, restriction_type: type, reason: previous.reason, expires_at: previous.expires_at, created_by: previous.created_by }),
              }).catch(() => {});
            } else {
              await adminFetch("/rest/v1/user_restrictions?user_id=eq." + encodeURIComponent(userId) + "&restriction_type=eq." + type, { method: "DELETE" }).catch(() => {});
            }
            throw error;
          }
          await adminFetch("/rest/v1/rpc/zunox_clear_banned_roles", { method: "POST", body: JSON.stringify({ p_user_id: userId }) });
        }
        await adminFetch("/rest/v1/admin_audit_log", {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ admin_id: user.id, target_user_id: userId, action: type, reason, expires_at: expires }),
        });
        await sendInboxMessage(userId, type === "ban" ? "Dein Account wurde gebannt" : "Du wurdest stummgeschaltet",
          "Grund: " + reason + "\nDauer: " + hours + " Stunde(n).", "moderation", user.id);
        return json({ ok: true, type, expires_at: expires });
      }
      if (action === "mod-remove-restriction") {
        const type = String(body.type || "");
        if (type !== "ban" && type !== "mute") throw new Error("Ungültige Einschränkung.");
        const rows = await adminFetch("/rest/v1/user_restrictions?user_id=eq." + encodeURIComponent(userId) + "&restriction_type=eq." + type + "&select=*");
        const restriction = rows[0];
        if (!restriction || restriction.created_by !== user.id || !restriction.expires_at || new Date(restriction.expires_at).getTime() <= Date.now()) {
          throw new Error("Du kannst nur deine eigenen aktiven, zeitlich begrenzten Einschränkungen aufheben.");
        }
        if (type === "ban") {
          await adminFetch("/auth/v1/admin/users/" + encodeURIComponent(userId), {
            method: "PUT", body: JSON.stringify({ ban_duration: "none" }),
          });
        }
        await adminFetch("/rest/v1/user_restrictions?id=eq." + encodeURIComponent(restriction.id), { method: "DELETE" });
        await adminFetch("/rest/v1/admin_audit_log", {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ admin_id: user.id, target_user_id: userId, action: "remove-" + type, reason: "Durch Mod aufgehoben" }),
        });
        await sendInboxMessage(userId, type === "ban" ? "Dein Bann wurde aufgehoben" : "Deine Stummschaltung wurde aufgehoben",
          "Deine zeitlich begrenzte Einschränkung wurde durch einen Moderator aufgehoben.", "moderation", user.id);
        return json({ ok: true });
      }
    }
    if (action === "team-chat-data" || action === "team-chat-send" || action === "team-chat-delete" || action === "team-chat-pin") {
      const actorRoles = user.id === ADMIN_USER_ID ? [{ role: "owner" }] :
        await adminFetch("/rest/v1/staff_roles?user_id=eq." + encodeURIComponent(user.id) + "&select=role");
      const actorRole = actorRoles[0]?.role || "player";
      if (actorRole !== "owner" && actorRole !== "mod") throw new Error("Team-Chat ist nur für Mods und Owner.");
      if (action === "team-chat-data") {
        const [messages, profiles, roleRows] = await Promise.all([
          adminFetch("/rest/v1/staff_chat_messages?select=*&order=created_at.desc&limit=120"),
          adminFetch("/rest/v1/profiles?select=id,username"),
          adminFetch("/rest/v1/staff_roles?select=user_id,role"),
        ]);
        const names = new Map(profiles.map((p: any) => [p.id, p.username]));
        const roleMap = new Map(roleRows.map((x: any) => [x.user_id, x.role]));
        return json({ role: actorRole, messages: messages.reverse().map((m: any) => ({ ...m, username: names.get(m.sender_id) || "Team", sender_role: m.sender_id === ADMIN_USER_ID ? "owner" : (roleMap.get(m.sender_id) || "mod") })) });
      }
      if (action === "team-chat-send") {
        const channel = String(body.channel || "team");
        const message = String(body.message || "").trim();
        if (!["team", "announcements"].includes(channel)) throw new Error("Ungültiger Chat-Bereich.");
        if (channel === "announcements" && actorRole !== "owner") throw new Error("Ankündigungen können nur vom Owner gesendet werden.");
        if (message.length < 1 || message.length > 1200) throw new Error("Nachricht muss 1–1200 Zeichen lang sein.");
        const recent = await adminFetch("/rest/v1/staff_chat_messages?sender_id=eq." + encodeURIComponent(user.id) + "&created_at=gte." + encodeURIComponent(new Date(Date.now() - 5000).toISOString()) + "&select=id&limit=5");
        if (recent.length >= 3) throw new Error("Bitte warte kurz, bevor du weitere Nachrichten sendest.");
        await adminFetch("/rest/v1/staff_chat_messages", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ sender_id: user.id, channel, message }) });
        return json({ ok: true });
      }
      const messageId = Number(body.messageId);
      if (!Number.isSafeInteger(messageId) || messageId < 1) throw new Error("Ungültige Chat-Nachricht.");
      const rows = await adminFetch("/rest/v1/staff_chat_messages?id=eq." + messageId + "&select=id,sender_id,pinned");
      if (!rows.length) throw new Error("Nachricht nicht gefunden.");
      if (action === "team-chat-delete") {
        if (actorRole !== "owner" && rows[0].sender_id !== user.id) throw new Error("Mods können nur eigene Chat-Nachrichten löschen.");
        await adminFetch("/rest/v1/staff_chat_messages?id=eq." + messageId, { method: "DELETE" });
        return json({ ok: true });
      }
      if (actorRole !== "owner") throw new Error("Nur der Owner kann Nachrichten anheften.");
      await adminFetch("/rest/v1/staff_chat_messages?id=eq." + messageId, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ pinned: body.pinned === true }) });
      return json({ ok: true, pinned: body.pinned === true });
    }
    if (["fishing-state", "fishing-cast", "fishing-buy-bait", "fishing-buy-rod", "fishing-sell-fish", "fishing-activate-boost"].includes(action)) {
      const fishing = await adminFetch("/rest/v1/rpc/zunox_fishing_action", {
        method: "POST",
        body: JSON.stringify({
          p_user_id: user.id,
          p_action: action,
          p_payload: body,
        }),
      });
      return json(fishing);
    }
    await requireAdmin(user);
    if (action === "player-detail") {
      const userId = String(body.userId || "");
      if (!/^[0-9a-f-]{36}$/i.test(userId)) throw new Error("Ungültiger Spieler.");
      const [account, profiles, economyRows, scores, transactions, messages, restrictions, roles, notes, achievements, favorites, friendships, memberships, warnings, reports, fishingRows, marketInventory] = await Promise.all([
        adminFetch("/auth/v1/admin/users/" + encodeURIComponent(userId)),
        adminFetch("/rest/v1/profiles?id=eq." + encodeURIComponent(userId) + "&select=id,username,created_at"),
        adminFetch("/rest/v1/player_rank_economy?user_id=eq." + encodeURIComponent(userId) + "&select=*"),
        adminFetch("/rest/v1/game_scores?user_id=eq." + encodeURIComponent(userId) + "&select=id,game_slug,score,created_at&order=created_at.desc&limit=100"),
        adminFetch("/rest/v1/rank_transactions?user_id=eq." + encodeURIComponent(userId) + "&select=id,transaction_type,coin_delta,rank_code,note,created_at&order=created_at.desc&limit=100"),
        adminFetch("/rest/v1/inbox_messages?recipient_user_id=eq." + encodeURIComponent(userId) + "&select=id,message_type,title,body,created_at,read_at&order=created_at.desc&limit=100"),
        adminFetch("/rest/v1/user_restrictions?user_id=eq." + encodeURIComponent(userId) + "&select=*&order=created_at.desc"),
        adminFetch("/rest/v1/staff_roles?user_id=eq." + encodeURIComponent(userId) + "&select=role"),
        adminFetch("/rest/v1/staff_player_notes?user_id=eq." + encodeURIComponent(userId) + "&select=id,note,author_id,created_at&order=created_at.desc&limit=50"),
        adminFetch("/rest/v1/player_achievements?user_id=eq." + encodeURIComponent(userId) + "&select=achievement_code,unlocked_at,metadata&order=unlocked_at.desc&limit=100"),
        adminFetch("/rest/v1/player_favorites?user_id=eq." + encodeURIComponent(userId) + "&select=game_slug,created_at&order=created_at.desc&limit=100"),
        adminFetch("/rest/v1/player_friendships?or=(requester_id.eq." + encodeURIComponent(userId) + ",addressee_id.eq." + encodeURIComponent(userId) + ")&select=id,requester_id,addressee_id,status,created_at,updated_at&order=created_at.desc&limit=100"),
        adminFetch("/rest/v1/club_memberships?user_id=eq." + encodeURIComponent(userId) + "&select=club_id,role,joined_at&order=joined_at.desc&limit=100"),
        adminFetch("/rest/v1/player_warnings?user_id=eq." + encodeURIComponent(userId) + "&select=id,reason,created_by,created_at&order=created_at.desc&limit=100"),
        adminFetch("/rest/v1/feedback_reports?user_id=eq." + encodeURIComponent(userId) + "&select=id,report_type,game_name,title,description,status,created_at&order=created_at.desc&limit=100"),
        adminFetch("/rest/v1/zunox_fishing_profiles?user_id=eq." + encodeURIComponent(userId) + "&select=user_id,owned_rods,fish_inventory,boost_inventory,active_boost_multiplier,active_boost_expires_at,total_catches,updated_at,last_cast_at"),
        adminFetch("/rest/v1/zunox_market_inventory?user_id=eq." + encodeURIComponent(userId) + "&select=id,item_sku,category,equipped,purchased_at&order=purchased_at.desc&limit=200")
      ]);
      const profile = profiles[0];
      if (!profile) throw new Error("Spielerprofil nicht gefunden.");
      const friendIds = [...new Set((friendships || []).map((x: any) => x.requester_id === userId ? x.addressee_id : x.requester_id).filter(Boolean))];
      const clubIds = [...new Set((memberships || []).map((x: any) => x.club_id).filter(Boolean))];
      const marketSkus = [...new Set((marketInventory || []).map((x: any) => x.item_sku).filter(Boolean))];
      const [friendProfiles, clubRows, marketItems] = await Promise.all([
        friendIds.length ? adminFetch("/rest/v1/profiles?id=in.(" + friendIds.join(",") + ")&select=id,username") : Promise.resolve([]),
        clubIds.length ? adminFetch("/rest/v1/clubs?id=in.(" + clubIds.join(",") + ")&select=id,name,slug,visibility") : Promise.resolve([]),
        marketSkus.length ? adminFetch("/rest/v1/zunox_market_items?sku=in.(" + marketSkus.map((x: any) => encodeURIComponent(String(x))).join(",") + ")&select=sku,name,category,rarity,style_value") : Promise.resolve([])
      ]);
      const economy = economyRows[0] || { user_id: userId, coins: 0, playtime_seconds: 0, free_rank_code: "unranked", supporter_rank_code: null };
      return json({ account: account.user || account, profile, economy, scores, transactions, messages, restrictions, notes, staffRole: roles[0]?.role || "player", achievements, favorites, friendships, friendProfiles, memberships, clubs: clubRows, warnings, reports, fishing: fishingRows[0] || null, marketInventory, marketItems });
    }
    if (action === "update-player") {
      const userId = String(body.userId || ""), username = String(body.username || "").trim();
      const coins = Number(body.coins), playtimeSeconds = Number(body.playtimeSeconds);
      if (!/^[0-9a-f-]{36}$/i.test(userId)) throw new Error("Ungültiger Spieler.");
      if (!/^[A-Za-z0-9_-]{3,18}$/.test(username)) throw new Error("Benutzername: 3–18 Zeichen, nur Buchstaben, Zahlen, _ oder -.");
      if (!Number.isSafeInteger(coins) || coins < 0 || !Number.isSafeInteger(playtimeSeconds) || playtimeSeconds < 0) throw new Error("Coins und Spielzeit müssen gültige positive Ganzzahlen sein.");
      const existing = await adminFetch("/rest/v1/profiles?username=eq." + encodeURIComponent(username) + "&id=neq." + encodeURIComponent(userId) + "&select=id&limit=1");
      if (existing.length) throw new Error("Dieser Benutzername ist bereits vergeben.");
      const [oldRows, authAccount] = await Promise.all([
        adminFetch("/rest/v1/player_rank_economy?user_id=eq." + encodeURIComponent(userId) + "&select=coins"),
        adminFetch("/auth/v1/admin/users/" + encodeURIComponent(userId)),
      ]);
      const oldCoins = Number(oldRows[0]?.coins || 0);
      const authUser = authAccount.user || authAccount;
      const freeRank = playtimeSeconds >= 360000 ? "legend" : playtimeSeconds >= 144000 ? "elite" : playtimeSeconds >= 54000 ? "pro" : playtimeSeconds >= 18000 ? "member" : playtimeSeconds >= 3600 ? "rookie" : "unranked";
      await adminFetch("/auth/v1/admin/users/" + encodeURIComponent(userId), { method: "PUT", body: JSON.stringify({ email: username.toLowerCase() + "@players.zunox.invalid", email_confirm: true, user_metadata: { ...(authUser.user_metadata || {}), username } }) });
      await adminFetch("/rest/v1/profiles?id=eq." + encodeURIComponent(userId), { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ username }) });
      await adminFetch("/rest/v1/player_rank_economy?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ user_id: userId, coins, playtime_seconds: playtimeSeconds, free_rank_code: freeRank, premium_rank_code: null, last_heartbeat_at: new Date().toISOString() }) });
      if (coins !== oldCoins) await adminFetch("/rest/v1/rank_transactions", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ user_id: userId, transaction_type: "admin_adjustment", coin_delta: coins - oldCoins, rank_code: freeRank, note: "Coin-Stand durch ZUNOX-Admin angepasst" }) });
      await adminFetch("/rest/v1/admin_audit_log", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ admin_id: user.id, target_user_id: userId, action: "edit-player", reason: "Profil, Coins und Spielzeit aktualisiert" }) });
      return json({ ok: true, freeRank });
    }
    if (action === "set-staff-role") {
      const userId = String(body.userId || ""), role = String(body.role || "");
      if (!/^[0-9a-f-]{36}$/i.test(userId)) throw new Error("Ungültiger Spieler.");
      if (!["player","owner","mod","dev"].includes(role)) throw new Error("Ungültiger Team-Rang.");
      if (userId === ADMIN_USER_ID && role !== "owner") throw new Error("Der Owner-Account muss den Team-Rang Owner behalten.");
      if (role === "player") await adminFetch("/rest/v1/staff_roles?user_id=eq." + encodeURIComponent(userId), { method: "DELETE" });
      else await adminFetch("/rest/v1/staff_roles?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ user_id: userId, role, assigned_by: user.id }) });
      await adminFetch("/rest/v1/admin_audit_log", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ admin_id: user.id, target_user_id: userId, action: "staff-role", reason: role }) });
      return json({ ok: true });
    }
    if (action === "set-supporter-rank") {
      const userId = String(body.userId || ""), rankCode = body.rankCode == null || body.rankCode === "" ? null : String(body.rankCode);
      if (!/^[0-9a-f-]{36}$/i.test(userId)) throw new Error("Ungültiger Spieler.");
      if (rankCode !== null && !["helper","supporter","king","god","zunox_legend"].includes(rankCode)) throw new Error("Ungültiger Supporter-Rang.");
      await adminFetch("/rest/v1/player_rank_economy?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ user_id: userId, supporter_rank_code: rankCode }) });
      await adminFetch("/rest/v1/admin_audit_log", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ admin_id: user.id, target_user_id: userId, action: "supporter-rank", reason: rankCode || "Supporter-Rang entfernt" }) });
      return json({ ok: true });
    }
    if (action === "update-player-score" || action === "delete-player-score") {
      const userId = String(body.userId || ""), scoreId = Number(body.scoreId);
      if (!/^[0-9a-f-]{36}$/i.test(userId) || !Number.isSafeInteger(scoreId) || scoreId < 1) throw new Error("Ungültiger Score.");
      if (action === "delete-player-score") {
        await adminFetch("/rest/v1/game_scores?id=eq." + scoreId + "&user_id=eq." + encodeURIComponent(userId), { method: "DELETE" });
      } else {
        const score = Number(body.score);
        if (!Number.isSafeInteger(score) || score < 0) throw new Error("Ungültiger Score-Wert.");
        await adminFetch("/rest/v1/game_scores?id=eq." + scoreId + "&user_id=eq." + encodeURIComponent(userId), { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ score }) });
      }
      await adminFetch("/rest/v1/admin_audit_log", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ admin_id: user.id, target_user_id: userId, action: action, reason: "Highscore durch Admin bearbeitet" }) });
      return json({ ok: true });
    }
    if (action === "report-status") {
      const id = Number(body.reportId), status = String(body.status);
      if (!Number.isSafeInteger(id) || id < 1 || !["new", "reviewing", "done", "closed"].includes(status)) throw new Error("Ungültige Report-ID oder Status.");
      const updated = await adminFetch("/rest/v1/feedback_reports?id=eq." + id + "&select=id,status", {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ status }),
      });
      if (!Array.isArray(updated) || updated.length !== 1) throw new Error("Meldung wurde nicht gefunden oder konnte nicht aktualisiert werden.");
      await adminFetch("/rest/v1/admin_audit_log", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ admin_id: user.id, action: "report-status", reason: "Report #" + id + " → " + status }) });
      return json({ ok: true, reportId: id, status: updated[0].status });
    }
    if (action === "set-player-rank") {
      const rankCode = String(body.rankCode || "null");
      if (rankCode !== "null") throw new Error("Premium-Ränge sind deaktiviert. Spieler-Ränge werden erspielt.");
      const userId = String(body.userId || "");
      if (!/^[0-9a-f-]{36}$/i.test(userId)) throw new Error("Ungültiger Spieler.");
      await adminFetch("/rest/v1/rpc/zunox_admin_set_rank", {
        method: "POST", body: JSON.stringify({ p_user_id: userId, p_rank_code: null }),
      });
      return json({ ok: true, rankCode: null });
    }
    if (action === "prize-machine-admin-grant") {
      await requireAdmin(user);
      const userId = String(body.userId || "");
      const amount = Number(body.amount);
      if (!/^[0-9a-f-]{36}$/i.test(userId) || userId === ADMIN_USER_ID) throw new Error("Bitte einen gültigen Spieler auswählen.");
      if (!Number.isInteger(amount) || amount < 1 || amount > 100) throw new Error("Die Anzahl muss zwischen 1 und 100 liegen.");
      const profiles = await adminFetch("/rest/v1/profiles?id=eq." + encodeURIComponent(userId) + "&select=id,username&limit=1");
      if (!profiles.length) throw new Error("Spieler wurde nicht gefunden.");
      const rows = await adminFetch("/rest/v1/zunox_prize_machine_bonus_spins?user_id=eq." + encodeURIComponent(userId) + "&select=remaining_spins&limit=1");
      const next = Number(rows[0]?.remaining_spins || 0) + amount;
      if (rows.length) {
        await adminFetch("/rest/v1/zunox_prize_machine_bonus_spins?user_id=eq." + encodeURIComponent(userId), {
          method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ remaining_spins: next, updated_at: new Date().toISOString() }),
        });
      } else {
        await adminFetch("/rest/v1/zunox_prize_machine_bonus_spins", {
          method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ user_id: userId, remaining_spins: next }),
        });
      }
      await adminFetch("/rest/v1/admin_audit_log", {
        method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ admin_id: user.id, target_user_id: userId, action: "prize-machine-spins", reason: amount + " Bonus-Spins vergeben" }),
      });
      return json({ ok: true, recipient: profiles[0].username || "Spieler", granted: amount, total: next });
    }
    if (action === "send-player-message") {
      const title = String(body.title || "").trim();
      const message = String(body.message || "").trim();
      const userId = String(body.userId || "");
      if (!/^[0-9a-f-]{36}$/i.test(userId) || userId === ADMIN_USER_ID) throw new Error("Bitte einen gültigen Spieler auswählen.");
      if (title.length < 3 || title.length > 100) throw new Error("Titel muss 3–100 Zeichen lang sein.");
      if (!message || message.length > 3000) throw new Error("Nachricht muss 1–3000 Zeichen lang sein.");
      const profiles = await adminFetch("/rest/v1/profiles?id=eq." + encodeURIComponent(userId) + "&select=id,username");
      if (!profiles.length) throw new Error("Spieler wurde nicht gefunden.");
      await sendInboxMessage(userId, title, message, "system", user.id);
      await adminFetch("/rest/v1/admin_audit_log", {
        method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ admin_id: user.id, target_user_id: userId, action: "direct-message", reason: title }),
      });
      return json({ ok: true, recipient: profiles[0].username || "Spieler" });
    }
    if (action === "send-announcement") {
      const title = String(body.title || "").trim();
      const message = String(body.message || "").trim();
      if (title.length < 3 || title.length > 100) throw new Error("Titel muss 3–100 Zeichen lang sein.");
      if (!message || message.length > 3000) throw new Error("Nachricht muss 1–3000 Zeichen lang sein.");
      const profiles = await adminFetch("/rest/v1/profiles?select=id");
      if (!profiles.length) return json({ ok: true, recipients: 0 });
      const rows = profiles.map((p: any) => ({ recipient_user_id: p.id, sender_user_id: user.id, message_type: "announcement", title, body: message }));
      await adminFetch("/rest/v1/inbox_messages", {
        method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(rows),
      });
      await adminFetch("/rest/v1/admin_audit_log", {
        method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ admin_id: user.id, action: "announcement", reason: title + " · " + profiles.length + " Empfänger" }),
      });
      return json({ ok: true, recipients: profiles.length });
    }
    if (action === "admin-data") {
      const [users, reports, restrictions, audit, rankEconomy, roles, supporterRanks, profiles] = await Promise.all([
        adminFetch("/auth/v1/admin/users?page=1&per_page=200"),
        adminFetch("/rest/v1/feedback_reports?select=*&order=created_at.desc&limit=200"),
        adminFetch("/rest/v1/user_restrictions?select=*&order=created_at.desc&limit=500"),
        adminFetch("/rest/v1/admin_audit_log?select=*&order=created_at.desc&limit=500"),
        adminFetch("/rest/v1/rpc/zunox_admin_rank_data", { method: "POST", body: "{}" }),
        adminFetch("/rest/v1/staff_roles?select=user_id,role"),
        adminFetch("/rest/v1/player_rank_economy?supporter_rank_code=not.is.null&select=user_id,supporter_rank_code"),
        adminFetch("/rest/v1/profiles?select=id,username"),
      ]);
      const names = new Map(profiles.map((p: any) => [p.id, p.username]));
      return json({ users: (users.users || []).map((u: any) => ({ id: u.id, username: names.get(u.id) || u.user_metadata?.username || u.email || "Spieler", created_at: u.created_at, last_sign_in_at: u.last_sign_in_at })), reports, restrictions, audit, rankEconomy, roles, supporterRanks });
    }
    if (action === "restrict") {
      const type = String(body.type || "");
      if (!["ban", "mute"].includes(type)) throw new Error("Ungültige Aktion.");
      const userId = String(body.userId || "");
      if (!/^[0-9a-f-]{36}$/i.test(userId) || userId === ADMIN_USER_ID) throw new Error("Ungültige Spieler-ID.");
      const reason = String(body.reason || "").trim().slice(0, 500);
      if (reason.length < 3) throw new Error("Bitte einen aussagekräftigen Grund mit mindestens 3 Zeichen angeben.");
      const hours = body.hours === "permanent" ? null : Number(body.hours);
      if (hours !== null && (!Number.isFinite(hours) || hours < 1 || hours > 8760)) throw new Error("Dauer muss zwischen 1 Stunde und 365 Tagen liegen.");
      const profiles = await adminFetch("/rest/v1/profiles?id=eq." + encodeURIComponent(userId) + "&select=id,username");
      if (!profiles.length) throw new Error("Spielerprofil wurde nicht gefunden.");
      const oldRows = await adminFetch("/rest/v1/user_restrictions?user_id=eq." + encodeURIComponent(userId) + "&restriction_type=eq." + type + "&select=*");
      const previous = oldRows[0] || null;
      const expires = hours === null ? null : new Date(Date.now() + hours * 3600000).toISOString();
      await adminFetch("/rest/v1/user_restrictions?on_conflict=user_id,restriction_type", {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ user_id: userId, restriction_type: type, reason, expires_at: expires, created_by: user.id }),
      });
      if (type === "ban") {
        try {
          await adminFetch("/auth/v1/admin/users/" + encodeURIComponent(userId), {
            method: "PUT", body: JSON.stringify({ ban_duration: hours === null ? "876000h" : String(hours) + "h" }),
          });
        } catch (error) {
          if (previous) {
            await adminFetch("/rest/v1/user_restrictions?on_conflict=user_id,restriction_type", {
              method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
              body: JSON.stringify({ user_id: userId, restriction_type: type, reason: previous.reason, expires_at: previous.expires_at, created_by: previous.created_by }),
            }).catch(() => {});
          } else {
            await adminFetch("/rest/v1/user_restrictions?user_id=eq." + encodeURIComponent(userId) + "&restriction_type=eq." + type, { method: "DELETE" }).catch(() => {});
          }
          throw error;
        }
        await adminFetch("/rest/v1/rpc/zunox_clear_banned_roles", { method: "POST", body: JSON.stringify({ p_user_id: userId }) });
      }
      const targetName = profiles[0].username || "Spieler";
      const durationText = expires ? "Dauer: bis " + new Date(expires).toLocaleString("de-CH") + "." : "Dauer: permanent.";
      const warning: string[] = [];
      try {
        await adminFetch("/rest/v1/admin_audit_log", {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ admin_id: user.id, target_user_id: userId, action: type, reason, expires_at: expires }),
        });
      } catch (error) { warning.push("Audit-Protokoll konnte nicht aktualisiert werden."); }
      try {
        await sendInboxMessage(userId, type === "ban" ? "Dein Account wurde gebannt" : "Du wurdest stummgeschaltet",
          "Hallo " + targetName + ",\n\n" + (type === "ban" ? "dein Zugang zu ZUNOX wurde gesperrt." : "du kannst vorübergehend kein Feedback senden.") + "\n\nGrund: " + reason + "\n" + durationText + "\n\nBei Fragen kannst du dich an das ZUNOX-Team wenden.",
          "moderation", user.id);
      } catch (error) { warning.push("Die Benachrichtigung konnte nicht gesendet werden."); }
      return json({ ok: true, authBanned: type === "ban", warning });
    }
    if (action === "remove-restriction") {
      const userId = String(body.userId || ""), type = String(body.type || "");
      if (!/^[0-9a-f-]{36}$/i.test(userId) || userId === ADMIN_USER_ID || !["ban", "mute"].includes(type)) throw new Error("Ungültiger Spieler oder Aktion.");
      const oldRows = await adminFetch("/rest/v1/user_restrictions?user_id=eq." + encodeURIComponent(userId) + "&restriction_type=eq." + type + "&select=*");
      if (type === "ban") {
        await adminFetch("/auth/v1/admin/users/" + encodeURIComponent(userId), {
          method: "PUT", body: JSON.stringify({ ban_duration: "none" }),
        });
      }
      let removed: any[] = [];
      try {
        removed = await adminFetch("/rest/v1/user_restrictions?user_id=eq." + encodeURIComponent(userId) + "&restriction_type=eq." + type + "&select=id", {
          method: "DELETE", headers: { Prefer: "return=representation" },
        });
      } catch (error) {
        const previous = oldRows[0];
        if (type === "ban" && previous && (!previous.expires_at || new Date(previous.expires_at).getTime() > Date.now())) {
          const remainingHours = previous.expires_at ? Math.max(1, Math.ceil((new Date(previous.expires_at).getTime() - Date.now()) / 3600000)) : 876000;
          await adminFetch("/auth/v1/admin/users/" + encodeURIComponent(userId), {
            method: "PUT", body: JSON.stringify({ ban_duration: String(remainingHours) + "h" }),
          }).catch(() => {});
        }
        throw error;
      }
      const warning: string[] = [];
      try {
        await adminFetch("/rest/v1/admin_audit_log", {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ admin_id: user.id, target_user_id: userId, action: "remove-" + type, reason: String(body.reason || "Aufgehoben").slice(0, 500) }),
        });
      } catch (error) { warning.push("Audit-Protokoll konnte nicht aktualisiert werden."); }
      try {
        if (oldRows.length) await sendInboxMessage(userId, type === "ban" ? "Dein Bann wurde aufgehoben" : "Deine Stummschaltung wurde aufgehoben",
          type === "ban" ? "Dein Bann auf ZUNOX wurde durch das Team aufgehoben. Du kannst die Website wieder normal nutzen." : "Deine Stummschaltung auf ZUNOX wurde durch das Team aufgehoben. Du kannst wieder Feedback senden.",
          "moderation", user.id);
      } catch (error) { warning.push("Die Benachrichtigung konnte nicht gesendet werden."); }
      return json({ ok: true, removed: Array.isArray(removed) ? removed.length : oldRows.length, warning });
    }
    throw new Error("Unbekannte Aktion.");
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unbekannter Fehler.";
    const status = message.includes("Kein Admin") || message.includes("Kein Mod") || message.includes("Team-Mitglieder") ? 403 : message.includes("Sitzung") || message.includes("anmelden") ? 401 : 400;
    return json({ error: message }, status);
  }
});
