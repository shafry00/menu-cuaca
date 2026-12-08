// Worker Kedai Kopi Senja: login/logout + proteksi /admin, sisanya file statis.
const SESSION_DAYS = 7;
const MAX_FAILS = 5;          // gagal login per username+IP
const LOCK_MINUTES = 15;
const PBKDF2_ITER = 100000;   // batas maksimum di Workers

const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function pbkdf2(password, saltBytes) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations: PBKDF2_ITER }, key, 256));
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
async function sha256Hex(text) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text)));
  return [...h].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", ...headers } });

function getCookie(request, name) {
  const m = (request.headers.get("cookie") || "").match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
  return m ? m[1] : null;
}
const cookie = (value, maxAge) =>
  `session=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;

async function currentUser(request, env) {
  const token = getCookie(request, "session");
  if (!token) return null;
  const row = await env.DB.prepare(
    `SELECT u.username FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`
  ).bind(await sha256Hex(token), Date.now()).first();
  return row ? row.username : null;
}

async function login(request, env) {
  // Cegah CSRF login sederhana: hanya terima dari origin yang sama.
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "Origin tidak valid" }, 403);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Permintaan tidak valid" }, 400); }
  const username = String(body.username || "").trim().slice(0, 64);
  const password = String(body.password || "").slice(0, 256);
  if (!username || !password) return json({ error: "Username dan password wajib diisi" }, 400);

  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const key = username.toLowerCase() + "|" + ip;
  const since = Date.now() - LOCK_MINUTES * 60 * 1000;
  const fails = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM login_attempts WHERE key = ? AND at > ?").bind(key, since).first();
  if (fails.n >= MAX_FAILS)
    return json({ error: `Terlalu banyak percobaan. Coba lagi dalam ${LOCK_MINUTES} menit.` }, 429);

  const user = await env.DB.prepare(
    "SELECT id, password_salt, password_hash FROM users WHERE username = ? COLLATE NOCASE").bind(username).first();
  // Tetap hitung hash walau user tidak ada, supaya waktu respons seragam.
  const salt = user ? unb64(user.password_salt) : new Uint8Array(16);
  const derived = await pbkdf2(password, salt);
  const ok = user && safeEqual(derived, unb64(user.password_hash));

  if (!ok) {
    await env.DB.prepare("INSERT INTO login_attempts (key, at) VALUES (?, ?)").bind(key, Date.now()).run();
    return json({ error: "Username atau password salah" }, 401);
  }

  await env.DB.prepare("DELETE FROM login_attempts WHERE key = ?").bind(key).run();
  await env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(Date.now()).run();
  const token = b64(crypto.getRandomValues(new Uint8Array(32))).replace(/[+/=]/g, (c) => ({ "+": "-", "/": "_", "=": "" }[c]));
  const maxAge = SESSION_DAYS * 86400;
  await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(await sha256Hex(token), user.id, Date.now() + maxAge * 1000).run();
  return json({ ok: true }, 200, { "set-cookie": cookie(token, maxAge) });
}

async function logout(request, env) {
  const token = getCookie(request, "session");
  if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
  return json({ ok: true }, 200, { "set-cookie": cookie("", 0) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === "/api/login" && request.method === "POST") return login(request, env);
    if (pathname === "/api/logout" && request.method === "POST") return logout(request, env);
    if (pathname === "/api/me") {
      const u = await currentUser(request, env);
      return u ? json({ username: u }) : json({ error: "Belum login" }, 401);
    }

    // Halaman admin hanya untuk yang sudah login.
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      if (!(await currentUser(request, env))) return Response.redirect(url.origin + "/login/", 302);
      const res = await env.ASSETS.fetch(request);
      const out = new Response(res.body, res);
      out.headers.set("cache-control", "no-store");
      return out;
    }
    return env.ASSETS.fetch(request);
  },
};
