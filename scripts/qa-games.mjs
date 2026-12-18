import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const gameRoots = ["assets", "games", "chain-blast", "drift-arena", "farm", "neon-orbit", "shooter", "hub", "ai", "cloud-ai", "scripts"];
const errors = [];
const htmlFiles = [];
const jsFiles = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile()) {
      if (entry.name.toLowerCase().endsWith(".html")) htmlFiles.push(full);
      if (/\.(?:js|mjs|cjs)$/i.test(entry.name)) jsFiles.push(full);
    }
  }
}
for (const dir of gameRoots) walk(path.join(root, dir));
for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) htmlFiles.push(path.join(root, entry.name));
}

function rel(file) {
  return path.relative(root, file).split(path.sep).join("/");
}
function localTarget(fromFile, raw) {
  if (!raw || /^(?:[a-z]+:|\/\/|#|data:)/i.test(raw)) return null;
  const clean = decodeURIComponent(raw.split(/[?#]/, 1)[0]);
  if (!clean) return null;
  return path.resolve(path.dirname(fromFile), clean);
}
function existsWebPath(target) {
  if (fs.existsSync(target) && fs.statSync(target).isFile()) return true;
  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    return ["index.html", "index.js", "index.mjs"].some(name => fs.existsSync(path.join(target, name)));
  }
  return false;
}
function checkSyntax(file, source, moduleMode) {
  const args = ["--check"];
  if (moduleMode) args.push("--input-type=module");
  const result = spawnSync(process.execPath, args, { input: source, encoding: "utf8" });
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || "unknown syntax error").trim();
    errors.push(`Syntax error in ${rel(file)}: ${detail.replace(/\s+/g, " ").slice(0, 1800)}`);
  }
}
function checkImports(file, source) {
  const importPattern = /(?:\bimport\s+(?:[^'";]*?\s+from\s*)?|\bexport\s+[^'";]*?\s+from\s*|\bimport\s*\()(['"])(\.\.?\/[^'"]+)\1/g;
  for (const match of source.matchAll(importPattern)) {
    const target = localTarget(file, match[2]);
    if (target && !existsWebPath(target)) {
      errors.push(`Missing relative import in ${rel(file)}: ${match[2]}`);
    }
  }
}

for (const file of htmlFiles) {
  const source = fs.readFileSync(file, "utf8");
  for (const match of source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    const attrs = match[1];
    const body = match[2];
    const type = attrs.match(/\btype\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase() || "";
    const src = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
    if (src) {
      const target = localTarget(file, src);
      if (target && !existsWebPath(target)) errors.push(`Missing script in ${rel(file)}: ${src}`);
    } else if (body.trim() && !["application/json", "importmap", "speculationrules"].includes(type)) {
      checkSyntax(file, body, type === "module");
    }
  }
  for (const match of source.matchAll(/<link\b([^>]*?)\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi)) {
    if (/\brel\s*=\s*["'][^"']*stylesheet/i.test(match[1])) {
      const target = localTarget(file, match[2]);
      if (target && !existsWebPath(target)) errors.push(`Missing stylesheet in ${rel(file)}: ${match[2]}`);
    }
  }
}

for (const file of jsFiles) {
  const source = fs.readFileSync(file, "utf8");
  checkSyntax(file, source, true);
  checkImports(file, source);
}

const portalFile = path.join(root, "index.html");
if (fs.existsSync(portalFile)) {
  const portal = fs.readFileSync(portalFile, "utf8");

  const gameRegistry = portal.match(/const GAMES=\[([\s\S]*?)\n\];/);
  if (!gameRegistry) {
    errors.push("Could not locate the ZUNOX game registry.");
  } else {
    const entries = [...gameRegistry[1].matchAll(/\{[^{}]*?title:'([^']+)'[^{}]*?path:'([^']+)'[^{}]*?thumbnail:'([^']+)'[^{}]*?\}/g)];
    if (!entries.length) errors.push("No game entries found in the ZUNOX game registry.");
    for (const entry of entries) {
      const [, title, gamePath, thumbnail] = entry;
      const target = localTarget(portalFile, gamePath);
      if (!target || !existsWebPath(target)) errors.push("Missing game page for " + title + ": " + gamePath);
      const imageTarget = localTarget(portalFile, thumbnail);
      if (!imageTarget || !fs.existsSync(imageTarget) || !fs.statSync(imageTarget).isFile()) {
        errors.push("Missing game thumbnail for " + title + ": " + thumbnail);
      }
    }
  }

  const requiredFishingHooks = [
    'data-page="fishing"',
    'data-zunox-page="fishing"',
    "if(name==='fishing')loadFishing()",
    "inboxRequest('fishing-state')",
    "inboxRequest(action,payload)",
    "fishing-activate-boost",
    "function clearFishingView(message)",
    "function updateFishingBoostClock()",
    "fishing-buy-bait",
    "fishing-buy-bait',{baitId,quantity}",
    "ANGEL AUSWERFEN · 1.000 COINS",
    "Korallenriff · Kristall-Angel",
    "Urzeitköder"
  ];
  for (const hook of requiredFishingHooks) {
    if (!portal.includes(hook)) errors.push("Missing fishing portal hook: " + hook);
  }
  if (portal.includes("const action=has?")) {
    errors.push("Fishing rod renderer reassigns a const action variable.");
  }
  const idCounts = new Map();
  for (const match of portal.matchAll(/id="([^"]+)"/g)) {
    idCounts.set(match[1], (idCounts.get(match[1]) || 0) + 1);
  }
  for (const [id, count] of idCounts) {
    if (count > 1) errors.push("Duplicate id in index.html: " + id);
  }
}


const neonSwingFile = path.join(root, "games/neon-swing/index.html");
if (fs.existsSync(neonSwingFile)) {
  const neonSwing = fs.readFileSync(neonSwingFile, "utf8");
  if (!neonSwing.includes("function resetInput()")) {
    errors.push("Neon Swing must reset held pointer/keyboard input safely.");
  }
  if (!/function pause\(\)\{if\(state!=='play'\)return;resetInput\(\);/.test(neonSwing)) {
    errors.push("Neon Swing pause must clear held input before pausing.");
  }
  if (!neonSwing.includes("addEventListener('blur',()=>{if(state==='play')pause();else resetInput();});")) {
    errors.push("Neon Swing must handle browser focus loss without stuck input.");
  }
  if (!neonSwing.includes("distance>=260") || !neonSwing.includes("Die ersten 260 m")) {
    errors.push("Neon Swing intro guidance must match the 260 m assisted section.");
  }
}

const wobbleFile = path.join(root, "games/wobble-brawl/index.html");
if (fs.existsSync(wobbleFile)) {
  const wobble = fs.readFileSync(wobbleFile, "utf8");
  if (!wobble.includes("function clearControls()")) {
    errors.push("Wobble Brawl must reset all input state through clearControls().");
  }
  if (!/function pause\(\)\{if\(screen==='game'\)\{clearControls\(\);/.test(wobble)) {
    errors.push("Wobble Brawl pause must clear held input before pausing.");
  }
  if (!wobble.includes("addEventListener('blur',()=>{clearControls();if(screen==='game')pause();});")) {
    errors.push("Wobble Brawl must pause and clear controls when browser focus is lost.");
  }
  if (!wobble.includes("stick.releasePointerCapture(sid)")) {
    errors.push("Wobble Brawl must release an active touch-stick pointer capture on reset.");
  }
}

const gameFocusChecks = [
  ["games/lumen-realm/js/main.js", 'addEventListener("blur",pauseOnFocusLoss);', "Lumen Realm must pause and clear keys on focus loss."],
  ["chain-blast/index.html", "addEventListener('blur',pauseOnFocusLoss);", "Chain Blast must pause on focus loss."],
  ["games/neon-bastion/js/main.js", 'addEventListener("blur",()=>{if(state==="playing")togglePause();});', "Neon Bastion must pause on focus loss."],
  ["games/void-survivors/js/main.js", 'keys.clear();touch.id=null;touch.dx=0;touch.dy=0;input.x=0;input.y=0;', "Void Survivors must clear keyboard and touch input on pause."],
  ["neon-orbit/index.html", 'addEventListener("blur",()=>{if(state==="playing")pause()})', "Neon Orbit must pause on focus loss."],
  ["drift-arena/index.html", "addEventListener('blur',clearDriveInput);", "Drift Arena must clear held driving controls on focus loss."],
  ["shooter/index.html", "addEventListener('blur',()=>{if(playing)pauseMatch()});", "Rival Strike must pause and clear controls on focus loss."],
  ["farm/index.html", "addEventListener('blur',pauseFarm);", "Chicken Valley must pause and clear controls on focus loss."],
  ["games/ballstorm/index.html", "aiming=false;state='paused';", "Ballstorm must cancel aiming when paused."],
  ["games/crystal-duel/js/main.js", 'addEventListener("blur",()=>{p.keys.clear();if(active)pauseGame()})', "Crystal Duel must clear input and pause on focus loss."],
  ["games/frontlines-1939/js/main.js", 'addEventListener("blur",pauseCampaignOnFocusLoss);', "Frontlines must save and pause the campaign on focus loss."],
  ["games/ballstorm/index.html", "addEventListener('blur',()=>{if(state==='playing')togglePause()});", "Ballstorm must pause and cancel aiming when browser focus is lost."],
  ["games/lost-kingdom/index.html", "addEventListener('blur',clearLostKingdomInput);", "Lost Kingdom must clear keyboard, joystick and camera input on focus loss."],
  ["games/big-baba/index.html", "this._pauseOnFocusLoss=()=>this.pauseForTab();", "Big Baba must pause when browser focus is lost."],
];
for (const [relative, required, message] of gameFocusChecks) {
  const file = path.join(root, relative);
  if (!fs.existsSync(file)) {
    errors.push("Missing game safety file: " + relative);
    continue;
  }
  const source = fs.readFileSync(file, "utf8");
  if (!source.includes(required)) errors.push(message);
}

const gameLifecycleChecks = [
  ["shooter/index.html", "playing=false;cancelReload();gun.rotation.x=0;clearMatchInputs();", "Rival Strike must stop reload timers and reset weapon state when paused."],
  ["farm/index.html", "stick.releasePointerCapture(stickId)", "Chicken Valley must release its touch-stick pointer capture on reset."],
  ["games/crystal-duel/js/main.js", "pad.releasePointerCapture(moveId)", "Crystal Duel must release its mobile movement pointer capture on reset."],
  ["games/big-baba/index.html", "document.removeEventListener('visibilitychange',this._pauseOnHidden);", "Big Baba must remove focus listeners when its scene shuts down."],
  ["games/lost-kingdom/index.html", "document.addEventListener('visibilitychange',()=>{if(document.hidden)clearLostKingdomInput()});", "Lost Kingdom must clear held input when its tab is hidden."]
];
for (const [relative, required, message] of gameLifecycleChecks) {
  const file = path.join(root, relative);
  if (!fs.existsSync(file) || !fs.readFileSync(file, "utf8").includes(required)) errors.push(message);
}

const adminApiFile = path.join(root, "supabase/functions/admin-api/index.ts");
if (fs.existsSync(adminApiFile)) {
  const api = fs.readFileSync(adminApiFile, "utf8");
  const submit = api.indexOf('if (action === "job-application-submit")');
  const mine = api.indexOf('if (action === "my-job-application")');
  const password = api.indexOf('if (action === "set-username-password")');
  if (submit < 0 || mine <= submit || password <= mine) {
    errors.push("Admin API job-application handlers must be separate from set-username-password.");
  } else {
    if (!api.slice(submit, mine).includes('const user = await getUser')) {
      errors.push("Job application submission is missing its own authenticated user lookup.");
    }
    if (!api.slice(mine, password).includes('const user = await getUser')) {
      errors.push("My-job-application lookup is missing its own authenticated user lookup.");
    }
  }
}

const portalRoot = path.join(root, "index.html");
const portalSource = fs.existsSync(portalRoot) ? fs.readFileSync(portalRoot, "utf8") : "";
const siteChecks = [
  ["robots.txt", "ZUNOX robots.txt is missing."],
  ["sitemap.xml", "ZUNOX sitemap.xml is missing."],
  ["404.html", "ZUNOX branded 404 page is missing."]
];
for (const [relative, message] of siteChecks) {
  if (!fs.existsSync(path.join(root, relative))) errors.push(message);
}
if (portalSource) {
  if (!/rel=["']canonical["']/i.test(portalSource)) errors.push("ZUNOX homepage is missing its canonical URL.");
  if (!/<meta\s+name=["']description["']/i.test(portalSource)) errors.push("ZUNOX homepage is missing its meta description.");
  if (!/class=["']skip-link["'][^>]*href=["']#top["']/i.test(portalSource)) errors.push("ZUNOX homepage is missing its keyboard skip link.");
  const sitemap = fs.existsSync(path.join(root, "sitemap.xml")) ? fs.readFileSync(path.join(root, "sitemap.xml"), "utf8") : "";
  const registry = portalSource.match(/const GAMES=\[([\s\S]*?)\n\];/);
  if (registry) {
    const entries = [...registry[1].matchAll(/\{[^{}]*?title:'([^']+)'[^{}]*?path:'([^']+)'[^{}]*?thumbnail:'([^']+)'[^{}]*?\}/g)];
    for (const entry of entries) {
      const gamePath = entry[2];
      const gameFile = path.join(root, gamePath, "index.html");
      if (!fs.existsSync(gameFile)) continue;
      const page = fs.readFileSync(gameFile, "utf8");
      if (!/rel=["']canonical["']/i.test(page)) errors.push("Missing canonical URL in game page: " + gamePath);
      if (!/<meta\s+name=["']description["']/i.test(page)) errors.push("Missing meta description in game page: " + gamePath);
      const canonicalUrl = "https://david-swiss.github.io/zunox/" + gamePath;
      if (sitemap && !sitemap.includes("<loc>" + canonicalUrl + "</loc>")) errors.push("Game page is missing from sitemap: " + gamePath);
    }
  }
}
for (const relative of ["admin.html", "mod.html", "tickets.html", "recover.html"]) {
  const file = path.join(root, relative);
  if (fs.existsSync(file) && !/name=["']robots["'][^>]*noindex/i.test(fs.readFileSync(file, "utf8"))) {
    errors.push("Private page must be marked noindex: " + relative);
  }
}


const publicIndexFile = path.join(root, "index.html");
if (fs.existsSync(publicIndexFile)) {
  const homepage = fs.readFileSync(publicIndexFile, "utf8");
  const rankStart = homepage.indexOf('<section class="page" data-zunox-page="ranks"');
  const rankEnd = homepage.indexOf('<section class="page" data-zunox-page="market"', rankStart);
  const publicRanks = rankStart >= 0 && rankEnd > rankStart ? homepage.slice(rankStart, rankEnd) : "";
  if (!publicRanks) errors.push("Public rank section could not be isolated for staff-reward visibility check.");
  if (/TEAM BONUS|Multiplikatoren für das Team|Coin-Multiplikator ×500|STAFF/i.test(publicRanks)) {
    errors.push("Moderator/Owner coin rewards must not be visible in the public rank section.");
  }
}
const modFile = path.join(root, "mod.html");
if (fs.existsSync(modFile)) {
  const mod = fs.readFileSync(modFile, "utf8");
  const modChecks = [
    ['aria-label="Mod-Center-Bereiche"', "Mod Center navigation must have an accessible label."],
    ['id="toggle-mod-panels"', "Mod Center must provide a global section-collapse control."],
    ["function initModPanels()", "Mod Center must initialize collapsible work areas."],
    ['id="ticket-summary"', "Mod Center must show a ticket summary."],
    ['id="chat-summary"', "Mod Center must show a team-chat summary."],
    ["Promise.allSettled([loadStats(),loadTickets(),loadChat()])", "Mod Center must tolerate an individual data-panel failure."],
    ["Admin-Funktionen bleiben gesperrt.", "Mod Center must explicitly retain the admin permission boundary."]
  ];
  for (const [needle, message] of modChecks) {
    if (!mod.includes(needle)) errors.push(message);
  }
  for (const id of ["players", "tickets", "team-chat"]) {
    if (!new RegExp('<section[^>]*id="' + id + '"').test(mod)) {
      errors.push("Mod Center is missing work area: " + id);
    }
  }
}
const adminFile = path.join(root, "admin.html");
if (fs.existsSync(adminFile)) {
  const admin = fs.readFileSync(adminFile, "utf8");
  const adminChecks = [
    ['class="admin-nav-more"', "Admin Center must group secondary navigation links."],
    ['id="toggle-admin-panels"', "Admin Center must provide a global section-collapse control."],
    ["function initAdminPanels()", "Admin Center must initialize accessible collapsible sections."],
    ['aria-label="Admin-Bereiche"', "Admin Center navigation must have an accessible label."],
    ['class="admin-nav-submenu"', "Admin Center secondary navigation submenu is missing."]
  ];
  for (const [needle, message] of adminChecks) {
    if (!admin.includes(needle)) errors.push(message);
  }
  const collapsible = ["messages", "rank-data", "staff", "quests", "player-list", "tickets", "audit"];
  for (const id of collapsible) {
    if (!new RegExp('<section[^>]*id="' + id + '"').test(admin)) {
      errors.push("Admin Center is missing collapsible section: " + id);
    }
  }
}
if (portalSource) {
  const registry = portalSource.match(/const GAMES=\[([\s\S]*?)\n\];/);
  const entries = registry ? [...registry[1].matchAll(/\{[^{}]*?title:'([^']+)'[^{}]*?path:'([^']+)'[^{}]*?\}/g)] : [];
  for (const entry of entries) {
    const [, title, gamePath] = entry;
    const gameFile = path.join(root, gamePath, "index.html");
    if (!fs.existsSync(gameFile)) continue;
    const page = fs.readFileSync(gameFile, "utf8");
    if (!/<meta[^>]+name=["']viewport["']/i.test(page)) {
      errors.push("Game page is missing a mobile viewport declaration: " + title);
    }
    if (!/@media\s*\(/i.test(page)) {
      errors.push("Game page is missing responsive CSS breakpoints: " + title);
    }
    if (!/touch-action\s*:/i.test(page)) {
      errors.push("Game page is missing an explicit touch-action rule: " + title);
    }
  }
}
const mobilePlanFile = path.join(root, "QA", "IPAD-TESTPLAN.md");
if (!fs.existsSync(mobilePlanFile)) {
  errors.push("Manual iPad test plan is missing: QA/IPAD-TESTPLAN.md");
} else {
  const plan = fs.readFileSync(mobilePlanFile, "utf8");
  const registry = portalSource.match(/const GAMES=\[([\s\S]*?)\n\];/);
  const entries = registry ? [...registry[1].matchAll(/\{[^{}]*?title:'([^']+)'[^{}]*?path:'([^']+)'[^{}]*?\}/g)] : [];
  for (const entry of entries) {
    if (!plan.includes(entry[1])) errors.push("iPad test plan is missing game: " + entry[1]);
  }
}


const gameCatalogMigrationPath = "supabase/migrations/20261210085257_zunox_game_reward_caps_and_catalog.sql";
const gameCatalogMigration = fs.existsSync(path.join(root, gameCatalogMigrationPath))
  ? fs.readFileSync(path.join(root, gameCatalogMigrationPath), "utf8")
  : "";
const rewardsScriptPath = path.join(root, "assets", "zunox-rewards.js");
const rewardsScript = fs.existsSync(rewardsScriptPath) ? fs.readFileSync(rewardsScriptPath, "utf8") : "";
const gameRegistryForRewards = portalSource.match(/const GAMES=\[([\s\S]*?)\n\];/);
const registeredGames = gameRegistryForRewards
  ? [...gameRegistryForRewards[1].matchAll(/\{[^{}]*?title:'([^']+)'[^{}]*?path:'([^']+)'[^{}]*?\}/g)]
  : [];
const expectedGameSlugs = registeredGames.map(entry => {
  const normalized = entry[2].replace(/\/+$/, "");
  return normalized.startsWith("games/") ? normalized.slice("games/".length) : normalized;
}).sort();
for (const entry of registeredGames) {
  const gamePath = entry[2];
  const gameFile = path.join(root, gamePath, "index.html");
  if (!fs.existsSync(gameFile)) continue;
  const page = fs.readFileSync(gameFile, "utf8");
  const accessPath = gamePath.startsWith("games/") ? "../../assets/zunox-access.js" : "../assets/zunox-access.js";
  if (!page.includes('src="' + accessPath + '"') && !page.includes("src='" + accessPath + "'")) {
    errors.push("Game is missing the shared ZUNOX access/coin layer: " + entry[1]);
  }
}
const rewardsAllowlist = rewardsScript.match(/const allowedGames = new Set\(\[([\s\S]*?)\]\);/);
const rewardsSlugs = rewardsAllowlist ? [...rewardsAllowlist[1].matchAll(/["']([a-z0-9-]+)["']/g)].map(x => x[1]).sort() : [];
if (!rewardsAllowlist || JSON.stringify(rewardsSlugs) !== JSON.stringify(expectedGameSlugs)) {
  errors.push("Shared coin reward allowlist must match all current portal games exactly.");
}
const migrationAllowlist = gameCatalogMigration.match(/v_allowed constant text\[\] := array\[([\s\S]*?)\];/);
const migrationSlugs = migrationAllowlist ? [...migrationAllowlist[1].matchAll(/'([a-z0-9-]+)'/g)].map(x => x[1]).sort() : [];
if (!migrationAllowlist || JSON.stringify(migrationSlugs) !== JSON.stringify(expectedGameSlugs)) {
  errors.push("Database coin reward allowlist must match all current portal games exactly.");
}
if (!gameCatalogMigration.includes("sum(coin_delta)") ||
    !/coins_awarded\s*\)\s*values\s*\([^;]*v_reward/is.test(gameCatalogMigration) ||
    !gameCatalogMigration.includes("rank_transactions_game_reward_user_created_idx") ||
    !gameCatalogMigration.includes("to service_role")) {
  errors.push("Game reward migration must cap actual payouts, record the credited amount and retain service-role-only execution.");
}


const fishingLootMigrationPath = "supabase/migrations/20261210133500_fishing_secure_random_loot_and_variable_fish_values.sql";
const fishingLootMigration = fs.existsSync(path.join(root, fishingLootMigrationPath))
  ? fs.readFileSync(path.join(root, fishingLootMigrationPath), "utf8")
  : "";
if (!fishingLootMigration.includes("extensions.gen_random_bytes(4)") ||
    !fishingLootMigration.includes("v_legendary_chance") ||
    !fishingLootMigration.includes("v_value_factor") ||
    !fishingLootMigration.includes("'valueMultiplier'") ||
    /\brandom\s*\(\s*\)/i.test(fishingLootMigration)) {
  errors.push("Fishing loot must use secure independent random rolls for booster tiers, fish rarity, fish selection and variable catch values.");
}
if (!portalSource.includes("item.size?' · '+fishingSafe(item.size)") ||
    !portalSource.includes("result.fish.size?' · '+fishingSafe(result.fish.size)")) {
  errors.push("Fishing UI must display the random fish size/value variation.");
}

const fishingBoosterFixPath = "supabase/migrations/20261210145000_fishing_random_booster_durations_and_expiry_cleanup.sql";
const fishingBoosterFix = fs.existsSync(path.join(root, fishingBoosterFixPath))
  ? fs.readFileSync(path.join(root, fishingBoosterFixPath), "utf8")
  : "";
if (!fishingBoosterFix.includes("floor(v_roll * 30)::integer + 1") ||
    !fishingBoosterFix.includes("greatest(1, least(30") ||
    !fishingBoosterFix.includes("active_boost_expires_at <= v_now") ||
    !fishingBoosterFix.includes("extensions.gen_random_bytes(4)")) {
  errors.push("Fishing boosters must receive a secure random 1–30 minute duration, validate activation duration, and clear expired boosts.");
}
if (!portalSource.includes("zufällig zwischen 1 und 30 Minuten")) {
  errors.push("Fishing UI must explain the random 1–30 minute booster duration.");
}

console.log("ZUNOX game QA: " + htmlFiles.length + " HTML pages, " + jsFiles.length + " JavaScript files checked.");
if (errors.length) {
  console.error("Found " + errors.length + " issue(s):");
  for (const error of errors) console.error("- " + error);
  process.exitCode = 1;
} else {
  console.log("No syntax errors or missing local script/style/import targets found.");
}
