// Leader accounts and "My team" storage for The Leaders Knot.
// Database: Neon Postgres, added in Vercel (Storage → Neon). Vercel sets DATABASE_URL for this project.
// Tables are created automatically on first use.
//
// Security:
// - Passwords are stored only as scrypt hashes (random salt), never in readable form.
// - Logins use a random session token in an HttpOnly, Secure, SameSite=Lax cookie; only its SHA-256 hash is stored.
// - Every member/meeting query is scoped to the signed-in leader, so leaders can't read each other's scouts.
// - Writes must be JSON requests from this site (blocks cross-site form posts).
// - Repeated failed logins for an email are slowed down and then blocked for 15 minutes.
const crypto = require("crypto");
const { neon } = require("@neondatabase/serverless");

const DB_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
const sql = DB_URL ? neon(DB_URL) : null;
const q = (text, params) => sql.query(text, params || []);

const COOKIE = "lk_session";
const SESSION_DAYS = 30;
const MAX_FAILS = 8;

let ready = null;
function setup() {
  if (!ready) ready = (async () => {
    await q(`CREATE TABLE IF NOT EXISTS leaders (
      id BIGSERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      is_admin BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      last_login TIMESTAMPTZ)`);
    await q(`ALTER TABLE leaders ADD COLUMN IF NOT EXISTS patrols JSONB NOT NULL DEFAULT '["الأسد","النمر","الفهد","الذئب"]'`);
    await q(`CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      leader_id BIGINT NOT NULL REFERENCES leaders(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL)`);
    await q(`CREATE TABLE IF NOT EXISTS members (
      id TEXT NOT NULL,
      leader_id BIGINT NOT NULL REFERENCES leaders(id) ON DELETE CASCADE,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (leader_id, id))`);
    await q(`CREATE TABLE IF NOT EXISTS meetings (
      leader_id BIGINT NOT NULL REFERENCES leaders(id) ON DELETE CASCADE,
      date DATE NOT NULL,
      present JSONB NOT NULL DEFAULT '[]',
      PRIMARY KEY (leader_id, date))`);
    await q(`CREATE TABLE IF NOT EXISTS login_fails (
      email TEXT PRIMARY KEY,
      count INT NOT NULL DEFAULT 0,
      last_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

// ---------- helpers ----------
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? no(e) : ok(k))));
async function hashPassword(pw) { const salt = crypto.randomBytes(16); return `scrypt$${salt.toString("hex")}$${(await scrypt(pw, salt)).toString("hex")}`; }
async function checkPassword(pw, stored) {
  const [kind, salt, hash] = String(stored).split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const a = await scrypt(pw, Buffer.from(salt, "hex")), b = Buffer.from(hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const cleanEmail = (e) => String(e || "").trim().toLowerCase().slice(0, 200);
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const text = (v, n) => String(v == null ? "" : v).trim().slice(0, n || 200);
const isoDate = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : "");

function cookies(req) {
  const out = {};
  String(req.headers.cookie || "").split(";").forEach((p) => { const i = p.indexOf("="); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
function setSession(res, token, maxAge) {
  res.setHeader("Set-Cookie", `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`);
}
async function startSession(res, leaderId) {
  const token = crypto.randomBytes(32).toString("base64url");
  await q(`INSERT INTO sessions (token_hash, leader_id, expires_at) VALUES ($1, $2, now() + interval '${SESSION_DAYS} days')`, [sha(token), leaderId]);
  await q(`UPDATE leaders SET last_login = now() WHERE id = $1`, [leaderId]);
  setSession(res, token, SESSION_DAYS * 86400);
}
async function currentLeader(req) {
  const token = cookies(req)[COOKIE];
  if (!token) return null;
  const rows = await q(`SELECT l.id, l.email, l.name, l.unit, l.patrols, l.is_admin, l.created_at FROM sessions s JOIN leaders l ON l.id = s.leader_id WHERE s.token_hash = $1 AND s.expires_at > now()`, [sha(token)]);
  return rows[0] || null;
}
const pub = (l) => ({ name: l.name, email: l.email, unit: l.unit, patrols: Array.isArray(l.patrols) ? l.patrols : [], admin: !!l.is_admin, since: l.created_at });
const cleanPatrols = (p) => [...new Set((Array.isArray(p) ? p : []).map((x) => text(x, 40)).filter(Boolean))].slice(0, 20);

// Members are stored as JSON; only these fields are kept.
const MEMBER_FIELDS = { name: 120, dob: 10, unit: 20, level: 80, patrol: 80, joined: 10, parent: 120, phone: 40, badges: 600, health: 600, notes: 2000 };
function cleanMember(m) {
  const out = { id: text(m && m.id, 40) };
  for (const [k, n] of Object.entries(MEMBER_FIELDS)) out[k] = k === "dob" || k === "joined" ? isoDate(m[k]) : text(m[k], n);
  out.active = m.active !== false;
  return out;
}
const cleanPresent = (p) => (Array.isArray(p) ? p.map((x) => text(x, 40)).filter(Boolean).slice(0, 500) : []);

// ---------- handler ----------
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const send = (code, body) => res.status(code).json(body);
  if (!sql) return send(503, { error: "no_database", message: "قاعدة بيانات الحسابات غير متصلة بعد." });

  const action = String((req.query && req.query.action) || "");
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};
  if (req.method !== "GET" && !/application\/json/i.test(String(req.headers["content-type"] || ""))) return send(415, { error: "json_only" });

  try {
    await setup();

    // ----- public: sign up, log in, log out, who am I -----
    if (action === "signup" && req.method === "POST") {
      const email = cleanEmail(body.email), name = text(body.name, 80), unit = text(body.unit, 20), pw = String(body.password || "");
      if (!name) return send(400, { error: "الرجاء إدخال اسمك." });
      if (!validEmail(email)) return send(400, { error: "الرجاء إدخال بريد إلكتروني صحيح." });
      if (pw.length < 8) return send(400, { error: "كلمة المرور يجب أن تكون ٨ أحرف على الأقل." });
      if (pw.length > 200) return send(400, { error: "كلمة المرور طويلة جداً." });
      const exists = await q(`SELECT 1 FROM leaders WHERE email = $1`, [email]);
      if (exists.length) return send(409, { error: "يوجد حساب بهذا البريد الإلكتروني. سجّل الدخول بدلاً من ذلك." });
      const first = (await q(`SELECT count(*)::int AS n FROM leaders`))[0].n === 0; // the very first account becomes the admin
      const rows = await q(`INSERT INTO leaders (email, name, unit, password_hash, is_admin) VALUES ($1, $2, $3, $4, $5) RETURNING id, email, name, unit, patrols, is_admin, created_at`, [email, name, unit, await hashPassword(pw), first]);
      await startSession(res, rows[0].id);
      return send(200, { leader: pub(rows[0]) });
    }
    if (action === "login" && req.method === "POST") {
      const email = cleanEmail(body.email), pw = String(body.password || "");
      const f = (await q(`SELECT count, last_at FROM login_fails WHERE email = $1`, [email]))[0];
      if (f && f.count >= MAX_FAILS && Date.now() - new Date(f.last_at).getTime() < 15 * 60e3) return send(429, { error: "محاولات خاطئة كثيرة. انتظر ١٥ دقيقة وحاول مجدداً." });
      const l = (await q(`SELECT id, email, name, unit, patrols, is_admin, created_at, password_hash FROM leaders WHERE email = $1`, [email]))[0];
      const ok = l ? await checkPassword(pw, l.password_hash) : (await hashPassword(pw), false); // same work either way
      if (!ok) {
        await q(`INSERT INTO login_fails (email, count, last_at) VALUES ($1, 1, now()) ON CONFLICT (email) DO UPDATE SET count = CASE WHEN login_fails.last_at < now() - interval '15 minutes' THEN 1 ELSE login_fails.count + 1 END, last_at = now()`, [email]);
        return send(401, { error: "البريد الإلكتروني أو كلمة المرور غير صحيحة." });
      }
      await q(`DELETE FROM login_fails WHERE email = $1`, [email]);
      await q(`DELETE FROM sessions WHERE expires_at < now()`);
      await startSession(res, l.id);
      return send(200, { leader: pub(l) });
    }
    if (action === "logout" && req.method === "POST") {
      const token = cookies(req)[COOKIE];
      if (token) await q(`DELETE FROM sessions WHERE token_hash = $1`, [sha(token)]);
      setSession(res, "", 0);
      return send(200, { ok: true });
    }

    const me = await currentLeader(req);
    if (action === "me") return send(200, { leader: me ? pub(me) : null });
    if (!me) return send(401, { error: "not_signed_in" });

    // ----- signed in: the leader's own team -----
    if (action === "team" && req.method === "GET") {
      const members = await q(`SELECT data FROM members WHERE leader_id = $1 ORDER BY updated_at`, [me.id]);
      const meetings = await q(`SELECT to_char(date, 'YYYY-MM-DD') AS date, present FROM meetings WHERE leader_id = $1 ORDER BY date`, [me.id]);
      return send(200, { members: members.map((r) => r.data), meetings });
    }
    if (action === "member" && req.method === "POST") {
      const m = cleanMember(body.member || {});
      if (!m.id || !m.name) return send(400, { error: "يجب إدخال اسم الفرد." });
      const count = (await q(`SELECT count(*)::int AS n FROM members WHERE leader_id = $1`, [me.id]))[0].n;
      if (count >= 500) return send(400, { error: "وصلت إلى الحد الأقصى: ٥٠٠ فرد." });
      await q(`INSERT INTO members (id, leader_id, data, updated_at) VALUES ($1, $2, $3, now()) ON CONFLICT (leader_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`, [m.id, me.id, JSON.stringify(m)]);
      return send(200, { member: m });
    }
    if (action === "member" && req.method === "DELETE") {
      const id = text(body.id, 40);
      await q(`DELETE FROM members WHERE leader_id = $1 AND id = $2`, [me.id, id]);
      await q(`UPDATE meetings SET present = present - $2::text WHERE leader_id = $1`, [me.id, id]);
      return send(200, { ok: true });
    }
    if (action === "meeting" && req.method === "POST") {
      const date = isoDate(body.date);
      if (!date) return send(400, { error: "اختر تاريخ الاجتماع." });
      await q(`INSERT INTO meetings (leader_id, date, present) VALUES ($1, $2, $3) ON CONFLICT (leader_id, date) DO UPDATE SET present = EXCLUDED.present`, [me.id, date, JSON.stringify(cleanPresent(body.present))]);
      return send(200, { ok: true });
    }
    if (action === "meeting" && req.method === "DELETE") {
      await q(`DELETE FROM meetings WHERE leader_id = $1 AND date = $2`, [me.id, isoDate(body.date)]);
      return send(200, { ok: true });
    }
    if (action === "import" && req.method === "POST") {
      // Adds members/meetings saved on this device before accounts existed (or a backup file). Existing ids are updated.
      const members = (Array.isArray(body.members) ? body.members : []).slice(0, 500).map(cleanMember).filter((m) => m.id && m.name);
      const meetings = (Array.isArray(body.meetings) ? body.meetings : []).slice(0, 1000).map((x) => ({ date: isoDate(x && x.date), present: cleanPresent(x && x.present) })).filter((x) => x.date);
      for (const m of members) await q(`INSERT INTO members (id, leader_id, data, updated_at) VALUES ($1, $2, $3, now()) ON CONFLICT (leader_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`, [m.id, me.id, JSON.stringify(m)]);
      for (const x of meetings) await q(`INSERT INTO meetings (leader_id, date, present) VALUES ($1, $2, $3) ON CONFLICT (leader_id, date) DO UPDATE SET present = EXCLUDED.present`, [me.id, x.date, JSON.stringify(x.present)]);
      return send(200, { members: members.length, meetings: meetings.length });
    }
    if (action === "profile" && req.method === "POST") {
      const name = text(body.name, 80), unit = text(body.unit, 20), patrols = Array.isArray(body.patrols) ? cleanPatrols(body.patrols) : me.patrols;
      if (!name) return send(400, { error: "الرجاء إدخال اسمك." });
      await q(`UPDATE leaders SET name = $2, unit = $3, patrols = $4 WHERE id = $1`, [me.id, name, unit, JSON.stringify(patrols)]);
      return send(200, { leader: pub(Object.assign({}, me, { name, unit, patrols })) });
    }
    if (action === "password" && req.method === "POST") {
      const l = (await q(`SELECT password_hash FROM leaders WHERE id = $1`, [me.id]))[0];
      if (!(await checkPassword(String(body.current || ""), l.password_hash))) return send(400, { error: "كلمة المرور الحالية غير صحيحة." });
      const pw = String(body.password || "");
      if (pw.length < 8 || pw.length > 200) return send(400, { error: "كلمة المرور الجديدة يجب أن تكون ٨ أحرف على الأقل." });
      await q(`UPDATE leaders SET password_hash = $2 WHERE id = $1`, [me.id, await hashPassword(pw)]);
      await q(`DELETE FROM sessions WHERE leader_id = $1`, [me.id]); // sign out everywhere else
      await startSession(res, me.id);
      return send(200, { ok: true });
    }
    if (action === "delete-account" && req.method === "POST") {
      const l = (await q(`SELECT password_hash FROM leaders WHERE id = $1`, [me.id]))[0];
      if (!(await checkPassword(String(body.password || ""), l.password_hash))) return send(400, { error: "كلمة المرور غير صحيحة." });
      await q(`DELETE FROM leaders WHERE id = $1`, [me.id]); // members, meetings and sessions go with it
      setSession(res, "", 0);
      return send(200, { ok: true });
    }

    // ----- admin: which leaders have joined (no scout details) -----
    if (action === "admin" && req.method === "GET") {
      if (!me.is_admin) return send(403, { error: "للمدير فقط." });
      const rows = await q(`SELECT l.name, l.email, l.unit, l.created_at, l.last_login, l.is_admin, (SELECT count(*)::int FROM members m WHERE m.leader_id = l.id) AS members FROM leaders l ORDER BY l.created_at`);
      return send(200, { leaders: rows });
    }

    return send(404, { error: "unknown action" });
  } catch (e) {
    console.error(e);
    return send(500, { error: "حدث خطأ في الخادم. حاول مجدداً." });
  }
};

module.exports.config = { maxDuration: 20 };
