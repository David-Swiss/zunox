// ZUNOX admin code endpoint — deploy as Supabase Edge Function "admin-code".
const cors = {
  "Access-Control-Allow-Origin": "https://david-swiss.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function base32ToBytes(input: string): Uint8Array {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = input.toUpperCase().replace(/=+$/g, "").replace(/\s/g, "");
  let bits = "";
  for (const char of clean) {
    const value = alphabet.indexOf(char);
    if (value < 0) throw new Error("ADMIN_CODE_SECRET muss Base32 sein.");
    bits += value.toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return new Uint8Array(bytes);
}

async function makeCode(secret: string): Promise<{ code: string; expiresAt: number }> {
  const periodSeconds = 3 * 60 * 60;
  const now = Math.floor(Date.now() / 1000);
  const counter = Math.floor(now / periodSeconds);
  const message = new Uint8Array(8);
  new DataView(message.buffer).setBigUint64(0, BigInt(counter), false);
  const keyBytes = base32ToBytes(secret).buffer as ArrayBuffer;
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  const offset = mac[mac.length - 1] & 0x0f;
  const binary = ((mac[offset] & 0x7f) << 24) | ((mac[offset + 1] & 0xff) << 16) | ((mac[offset + 2] & 0xff) << 8) | (mac[offset + 3] & 0xff);
  return { code: String(binary % 1_000_000).padStart(6, "0"), expiresAt: (counter + 1) * periodSeconds };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const origin = req.headers.get("origin") || "";
  if (origin !== "https://david-swiss.github.io") return reply({ error: "Origin nicht erlaubt." }, 403);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const adminUserId = Deno.env.get("ADMIN_USER_ID");
  const secret = Deno.env.get("ADMIN_CODE_SECRET");
  const auth = req.headers.get("authorization") || "";
  if (!url || !anonKey || !adminUserId || !secret) return reply({ error: "Admin-Code ist serverseitig noch nicht eingerichtet." }, 503);
  if (!auth.startsWith("Bearer ")) return reply({ error: "Bitte zuerst anmelden." }, 401);

  const userResponse = await fetch(`${url.replace(/\/$/, "")}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: auth },
  });
  if (!userResponse.ok) return reply({ error: "Sitzung ungültig. Bitte neu anmelden." }, 401);
  const user = await userResponse.json();
  if (user.id !== adminUserId) return reply({ error: "Kein Admin-Zugriff." }, 403);

  try {
    const result = await makeCode(secret);
    return reply({ code: result.code, expiresAt: result.expiresAt, serverTime: Math.floor(Date.now() / 1000) });
  } catch {
    return reply({ error: "Admin-Code konnte nicht erzeugt werden. Prüfe ADMIN_CODE_SECRET (Base32)." }, 500);
  }
});
