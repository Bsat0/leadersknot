// Leader accounts and the shared "My team" records for The Leaders Knot.
// Database: Neon Postgres, added in Vercel (Storage → Neon). Vercel sets DATABASE_URL for this project.
// Tables are created (and older versions migrated) automatically on first use.
//
// Access model:
// - Members, attendance and patrols belong to a UNIT (beavers, cubs, boyscouts, girlscouts, pioneers, rovers).
//   Every approved leader of a unit sees and edits that unit's records. Group-level leaders and the admin see all units.
// - A new account is approved straight away only with the group code (set by the admin) or by the admin;
//   otherwise it waits for the admin's approval. Leaders listed in the imported roster get their unit automatically.
//
// Security:
// - Passwords are stored only as scrypt hashes (random salt), never in readable form.
// - Logins use a random session token in an HttpOnly, Secure, SameSite=Lax cookie; only its SHA-256 hash is stored.
// - Every query is limited to the units the signed-in leader may see, on the server.
// - Writes must be JSON requests from this site (blocks cross-site form posts).
// - Repeated failed logins (and wrong group codes) for an email are blocked for 15 minutes.
const crypto = require("crypto");
const { neon } = require("@neondatabase/serverless");
let webpush = null; try { webpush = require("web-push"); } catch (e) { /* push notifications off until the package is installed */ }

const DB_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
const sql = DB_URL ? neon(DB_URL) : null;
const q = (text, params) => sql.query(text, params || []);

const COOKIE = "lk_session";
const SESSION_DAYS = 30;
const MAX_FAILS = 8;
const UNITS = ["beavers", "cubs", "boyscouts", "girlscouts", "pioneers", "rovers", "leaders"];
const LEADERS = "leaders"; // the group's leaders: only admins and group-level leaders see this list
const SCOUT_UNITS = UNITS.filter((u) => u !== LEADERS);
// leaders are split into these groups (stored in the record's "patrol" field)
const LEADER_GROUPS = { beavers: "القنادس", cubs: "الزهرات والجراميز", boyscouts: "الكشافة", girlscouts: "المرشدات", pioneers: "الرائدات", rovers: "الجوالة", group: "قيادة الفوج", admin: "الإدارة" };
const LEADER_ROLES = { UL: "قائد وحدة", AUL: "مساعد قائد وحدة", GL: "قائد الفوج", AGL: "مساعد قائد الفوج", AL: "قائد الإدارة", AAL: "مساعد قائد الإدارة" };
// From the Saida 1 Scouts website (public): [role code, name, group]
const LEADER_SEED = [
  ["UL", "Majed Bernaoui", "beavers"], ["AUL", "Abed Mbadder", "beavers"],
  ["UL", "Hala Azzam", "cubs"], ["AUL", "Yara Hasan", "cubs"], ["AUL", "Amir Ghassani", "cubs"], ["AUL", "Ahmad Abou Zeid", "cubs"], ["AUL", "Ahmad Wehbe", "cubs"],
  ["UL", "Raed Bsat", "boyscouts"], ["AUL", "Wassim Zein", "boyscouts"], ["AUL", "Jad Issa", "boyscouts"],
  ["UL", "Lana Hijazi", "girlscouts"], ["AUL", "Joelle Wazni", "girlscouts"], ["AUL", "Salma Merhi", "girlscouts"],
  ["UL", "Lynn Hijazi", "pioneers"], ["AUL", "Ghida Makki", "pioneers"],
  ["UL", "Ahmad Kayello", "rovers"], ["AUL", "Habib Sayyad", "rovers"], ["AUL", "Ahmad Antar", "rovers"],
  ["GL", "Haneen Hijazi", "group"], ["AGL", "Ibrahim Antar", "group"],
  ["AL", "Raseel Habash", "admin"], ["AAL", "Saad Bitar", "admin"], ["AAL", "Mohammad Aswad", "admin"],
];
const slug = (n) => String(n).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const GROUP = "group"; // group-level leaders: see every unit
const DEFAULT_PATROLS = { boyscouts: ["الأسد", "النمر", "الفهد", "الذئب"], leaders: Object.values(LEADER_GROUPS) };

let ready = null;
function setup() {
  if (!ready) ready = (async () => {
    await q(`CREATE TABLE IF NOT EXISTS leaders (
      id BIGSERIAL PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, unit TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL, is_admin BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(), last_login TIMESTAMPTZ)`);
    await q(`ALTER TABLE leaders ADD COLUMN IF NOT EXISTS team_unit TEXT NOT NULL DEFAULT ''`);
    await q(`ALTER TABLE leaders ADD COLUMN IF NOT EXISTS approved BOOLEAN NOT NULL DEFAULT FALSE`);
    await q(`ALTER TABLE leaders ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT ''`);
    await q(`UPDATE leaders SET approved = TRUE WHERE is_admin AND NOT approved`);
    await q(`CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, leader_id BIGINT NOT NULL REFERENCES leaders(id) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL)`);
    await q(`CREATE TABLE IF NOT EXISTS login_fails (email TEXT PRIMARY KEY, count INT NOT NULL DEFAULT 0, last_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await q(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
    // shared, per-unit records
    await q(`CREATE TABLE IF NOT EXISTS unit_members (
      id TEXT PRIMARY KEY, unit TEXT NOT NULL, data JSONB NOT NULL, source TEXT NOT NULL DEFAULT 'site',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_by BIGINT)`);
    await q(`CREATE INDEX IF NOT EXISTS unit_members_unit ON unit_members (unit)`);
    await q(`CREATE TABLE IF NOT EXISTS unit_meetings (unit TEXT NOT NULL, date DATE NOT NULL, present JSONB NOT NULL DEFAULT '[]', PRIMARY KEY (unit, date))`);
    await q(`CREATE TABLE IF NOT EXISTS unit_patrols (unit TEXT PRIMARY KEY, patrols JSONB NOT NULL)`);
    // Meeting announcements by group-level leaders, and the phones/browsers that asked for notifications.
    await q(`CREATE TABLE IF NOT EXISTS announcements (
      id BIGSERIAL PRIMARY KEY, title TEXT NOT NULL, details TEXT NOT NULL DEFAULT '', date DATE NOT NULL, time TEXT NOT NULL DEFAULT '',
      place TEXT NOT NULL DEFAULT '', by_id BIGINT, by_name TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), reminded BOOLEAN NOT NULL DEFAULT FALSE)`);
    await q(`CREATE TABLE IF NOT EXISTS push_subs (
      endpoint TEXT PRIMARY KEY, leader_id BIGINT NOT NULL REFERENCES leaders(id) ON DELETE CASCADE, sub JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await q(`CREATE TABLE IF NOT EXISTS roster (email TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', role TEXT NOT NULL DEFAULT '', unit TEXT NOT NULL DEFAULT '')`);
    for (const [u, p] of Object.entries(DEFAULT_PATROLS)) await q(`INSERT INTO unit_patrols (unit, patrols) VALUES ($1, $2) ON CONFLICT (unit) DO NOTHING`, [u, JSON.stringify(p)]);
    if (!(await q(`SELECT 1 FROM settings WHERE key = 'leaders_seeded'`)).length) {
      for (const [r, name, g] of LEADER_SEED) {
        const id = "ld-" + slug(name);
        const data = { id, name, unit: LEADERS, level: LEADER_ROLES[r], patrol: LEADER_GROUPS[g], active: true };
        await q(`INSERT INTO unit_members (id, unit, data, source) VALUES ($1, $2, $3, 'website') ON CONFLICT (id) DO NOTHING`, [id, LEADERS, JSON.stringify(data)]);
      }
      await q(`INSERT INTO settings (key, value) VALUES ('leaders_seeded', '1') ON CONFLICT (key) DO NOTHING`);
    }
    // one-time move of members saved by the first (per-leader) version into the shared unit tables
    const done = await q(`SELECT 1 FROM settings WHERE key = 'migrated_v2'`);
    if (!done.length) {
      const old = await q(`SELECT to_regclass('public.members') AS t`);
      if (old[0] && old[0].t) {
        await q(`INSERT INTO unit_members (id, unit, data, source, updated_at, updated_by)
          SELECT m.leader_id || '-' || m.id, CASE WHEN m.data->>'unit' = 'scouts' OR coalesce(m.data->>'unit','') = '' THEN 'boyscouts' ELSE m.data->>'unit' END,
                 m.data || jsonb_build_object('id', m.leader_id || '-' || m.id), 'site', m.updated_at, m.leader_id
          FROM members m ON CONFLICT (id) DO NOTHING`);
      }
      await q(`INSERT INTO settings (key, value) VALUES ('migrated_v2', '1') ON CONFLICT (key) DO NOTHING`);
    }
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
const isoDate = (v) => { const s = String(v || "").slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ""; };
const isUnit = (u) => UNITS.includes(u);

function cookies(req) {
  const out = {};
  String(req.headers.cookie || "").split(";").forEach((p) => { const i = p.indexOf("="); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
function setSession(res, token, maxAge) { res.setHeader("Set-Cookie", `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`); }
async function startSession(res, leaderId) {
  const token = crypto.randomBytes(32).toString("base64url");
  await q(`INSERT INTO sessions (token_hash, leader_id, expires_at) VALUES ($1, $2, now() + interval '${SESSION_DAYS} days')`, [sha(token), leaderId]);
  await q(`UPDATE leaders SET last_login = now() WHERE id = $1`, [leaderId]);
  setSession(res, token, SESSION_DAYS * 86400);
}
const LEADER_COLS = `l.id, l.email, l.name, l.team_unit, l.role, l.approved, l.is_admin, l.created_at`;
async function currentLeader(req) {
  const token = cookies(req)[COOKIE];
  if (!token) return null;
  const rows = await q(`SELECT ${LEADER_COLS} FROM sessions s JOIN leaders l ON l.id = s.leader_id WHERE s.token_hash = $1 AND s.expires_at > now()`, [sha(token)]);
  return rows[0] || null;
}
const seesAll = (l) => !!l.is_admin || l.team_unit === GROUP;
const pub = (l) => ({ name: l.name, email: l.email, unit: l.team_unit || "", role: l.role || "", approved: !!l.approved, admin: !!l.is_admin, all: seesAll(l), since: l.created_at });
// Which units a request may touch: a unit leader only their own; group/admin any (or all with "all").
function scope(me, wanted) {
  if (seesAll(me)) return wanted === "all" || !wanted ? SCOUT_UNITS : isUnit(wanted) ? [wanted] : [];
  return SCOUT_UNITS.includes(me.team_unit) ? [me.team_unit] : [];
}
const editable = (me) => (seesAll(me) ? UNITS : scope(me, ""));
const cleanPatrols = (p) => [...new Set((Array.isArray(p) ? p : []).map((x) => text(x, 40)).filter(Boolean))].slice(0, 20);

// Members are stored as JSON; only these fields are kept.
const MEMBER_FIELDS = { name: 160, dob: 10, unit: 20, level: 80, patrol: 80, joined: 10, gender: 10, phone: 40, email: 160, parent: 120, parent_type: 20, parent_phone: 40, blood: 5, nationality: 60, badges: 1500, health: 600, notes: 2000 };
function cleanMember(m) {
  const out = { id: text(m && m.id, 60) };
  for (const [k, n] of Object.entries(MEMBER_FIELDS)) out[k] = k === "dob" || k === "joined" ? isoDate(m[k]) : text(m[k], n);
  out.active = m.active !== false;
  return out;
}
const cleanPresent = (p) => (Array.isArray(p) ? p.map((x) => text(x, 60)).filter(Boolean).slice(0, 500) : []);

// ----- meeting announcements and push notifications -----
// Dates are the group's local dates (Lebanon).
const localDate = (plusDays) => new Date(Date.now() + (plusDays || 0) * 864e5).toLocaleDateString("en-CA", { timeZone: "Asia/Beirut" });
const cleanTime = (v) => (/^\d{2}:\d{2}$/.test(String(v || "")) ? String(v) : "");
const ANN_COLS = `id, title, details, to_char(date, 'YYYY-MM-DD') AS date, time, place, by_name, by_id, updated_at`;
const AR_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const annWhen = (a) => { const d = new Date(a.date + "T12:00:00Z"); return `${AR_DAYS[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}${a.time ? " · " + a.time : ""}${a.place ? " · " + a.place : ""}`; };
// VAPID keys identify this site to the browsers' push services. Made once and kept in the database (never in the repo).
async function vapid() {
  if (!webpush) return null;
  const row = (await q(`SELECT value FROM settings WHERE key = 'vapid'`))[0];
  let keys = row ? JSON.parse(row.value) : null;
  if (!keys) {
    keys = webpush.generateVAPIDKeys();
    await q(`INSERT INTO settings (key, value) VALUES ('vapid', $1) ON CONFLICT (key) DO NOTHING`, [JSON.stringify(keys)]);
    keys = JSON.parse((await q(`SELECT value FROM settings WHERE key = 'vapid'`))[0].value);
  }
  return keys;
}
// Send one notification to every approved leader who turned notifications on. Dead subscriptions are removed.
async function pushAll(payload, exceptLeader) {
  const keys = await vapid(); if (!keys) return 0;
  const subs = await q(`SELECT p.endpoint, p.sub FROM push_subs p JOIN leaders l ON l.id = p.leader_id WHERE l.approved AND p.leader_id <> $1`, [exceptLeader || 0]);
  const opts = { vapidDetails: { subject: "https://knot.saidaone.space", publicKey: keys.publicKey, privateKey: keys.privateKey }, TTL: 86400, timeout: 8000 };
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try { await webpush.sendNotification(s.sub, JSON.stringify(payload), opts); sent++; }
    catch (e) { if (e && (e.statusCode === 404 || e.statusCode === 410)) await q(`DELETE FROM push_subs WHERE endpoint = $1`, [s.endpoint]); else console.error("push", e && e.statusCode); }
  }));
  return sent;
}
// Once a day (Vercel cron): remind everyone of tomorrow's announced meetings. Each meeting is reminded only once.
async function remindTomorrow() {
  const due = await q(`SELECT ${ANN_COLS} FROM announcements WHERE date = $1 AND NOT reminded`, [localDate(1)]);
  let sent = 0;
  for (const a of due) {
    await q(`UPDATE announcements SET reminded = TRUE WHERE id = $1`, [a.id]);
    sent += await pushAll({ title: "تذكير: غداً " + a.title, body: annWhen(a), url: "/#team/meetings", tag: "ann-" + a.id });
  }
  return { meetings: due.length, sent };
}

// Supabase import: map the group's existing records into the site's format.
const SB_UNIT = { boyscouts: "boyscouts", girlscouts: "girlscouts", cubs: "cubs", cubscouts: "cubs", pioneers: "pioneers", rovers: "rovers", beavers: "beavers" };
function unitFromText(s) {
  const t = String(s || "").toLowerCase();
  for (const [k, v] of Object.entries(SB_UNIT)) if (t.includes(k)) return v;
  if (/admin|group/.test(t)) return GROUP;
  return "";
}
async function sbFetch(url, key, table) {
  const r = await fetch(`${url}/rest/v1/${table}?select=*`, { headers: { apikey: key, Authorization: `Bearer ${key}`, Range: "0-9999" } });
  if (r.status === 404) return [];
  if (!r.ok) throw new Error(`Supabase refused "${table}" (${r.status}). Check the URL and key.`);
  return r.json();
}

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
      const email = cleanEmail(body.email), name = text(body.name, 80), pw = String(body.password || ""), code = text(body.code, 100);
      let unit = text(body.unit, 20);
      if (!name) return send(400, { error: "الرجاء إدخال اسمك." });
      if (!validEmail(email)) return send(400, { error: "الرجاء إدخال بريد إلكتروني صحيح." });
      if (pw.length < 8) return send(400, { error: "كلمة المرور يجب أن تكون ٨ أحرف على الأقل." });
      if (pw.length > 200) return send(400, { error: "كلمة المرور طويلة جداً." });
      if (!SCOUT_UNITS.includes(unit)) unit = "";
      const firstAccount = (await q(`SELECT count(*)::int AS n FROM leaders`))[0].n === 0;
      if (!unit && !firstAccount) return send(400, { error: "الرجاء اختيار وحدتك." });
      const f = (await q(`SELECT count, last_at FROM login_fails WHERE email = $1`, ["signup:" + email]))[0];
      if (f && f.count >= MAX_FAILS && Date.now() - new Date(f.last_at).getTime() < 15 * 60e3) return send(429, { error: "محاولات خاطئة كثيرة. انتظر ١٥ دقيقة وحاول مجدداً." });
      if ((await q(`SELECT 1 FROM leaders WHERE email = $1`, [email])).length) return send(409, { error: "يوجد حساب بهذا البريد الإلكتروني. سجّل الدخول بدلاً من ذلك." });
      const first = (await q(`SELECT count(*)::int AS n FROM leaders`))[0].n === 0; // the very first account becomes the admin
      const setting = (await q(`SELECT value FROM settings WHERE key = 'join_code'`))[0];
      let approved = first;
      if (code) {
        if (setting && crypto.timingSafeEqual(Buffer.from(sha(code.toLowerCase())), Buffer.from(setting.value))) approved = true;
        else {
          await q(`INSERT INTO login_fails (email, count, last_at) VALUES ($1, 1, now()) ON CONFLICT (email) DO UPDATE SET count = login_fails.count + 1, last_at = now()`, ["signup:" + email]);
          return send(400, { error: "رمز الفوج غير صحيح. اتركه فارغاً لتنتظر موافقة المدير." });
        }
      }
      const r = (await q(`SELECT role, unit FROM roster WHERE email = $1`, [email]))[0];
      const teamUnit = r && r.unit ? r.unit : unit;
      const rows = await q(`INSERT INTO leaders (email, name, team_unit, role, password_hash, is_admin, approved) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, email, name, team_unit, role, approved, is_admin, created_at`,
        [email, name, first ? (teamUnit || GROUP) : teamUnit, r ? r.role : "", await hashPassword(pw), first, approved]);
      await startSession(res, rows[0].id);
      return send(200, { leader: pub(rows[0]) });
    }
    if (action === "login" && req.method === "POST") {
      const email = cleanEmail(body.email), pw = String(body.password || "");
      const f = (await q(`SELECT count, last_at FROM login_fails WHERE email = $1`, [email]))[0];
      if (f && f.count >= MAX_FAILS && Date.now() - new Date(f.last_at).getTime() < 15 * 60e3) return send(429, { error: "محاولات خاطئة كثيرة. انتظر ١٥ دقيقة وحاول مجدداً." });
      const l = (await q(`SELECT ${LEADER_COLS}, l.password_hash FROM leaders l WHERE l.email = $1`, [email]))[0];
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

    if (action === "cron" && req.method === "GET") {
      const secret = process.env.CRON_SECRET;
      if (secret && String(req.headers.authorization || "") !== "Bearer " + secret) return send(401, { error: "not_allowed" });
      return send(200, await remindTomorrow());
    }

    const me = await currentLeader(req);
    if (action === "me") return send(200, { leader: me ? pub(me) : null });
    if (!me) return send(401, { error: "not_signed_in" });

    // ----- any signed-in leader: own profile, password, account -----
    if (action === "profile" && req.method === "POST") {
      const name = text(body.name, 80);
      if (!name) return send(400, { error: "الرجاء إدخال اسمك." });
      await q(`UPDATE leaders SET name = $2 WHERE id = $1`, [me.id, name]);
      return send(200, { leader: pub(Object.assign({}, me, { name })) });
    }
    if (action === "password" && req.method === "POST") {
      const l = (await q(`SELECT password_hash FROM leaders WHERE id = $1`, [me.id]))[0];
      if (!(await checkPassword(String(body.current || ""), l.password_hash))) return send(400, { error: "كلمة المرور الحالية غير صحيحة." });
      const pw = String(body.password || "");
      if (pw.length < 8 || pw.length > 200) return send(400, { error: "كلمة المرور الجديدة يجب أن تكون ٨ أحرف على الأقل." });
      await q(`UPDATE leaders SET password_hash = $2 WHERE id = $1`, [me.id, await hashPassword(pw)]);
      await q(`DELETE FROM sessions WHERE leader_id = $1`, [me.id]);
      await startSession(res, me.id);
      return send(200, { ok: true });
    }
    if (action === "delete-account" && req.method === "POST") {
      if (me.is_admin && (await q(`SELECT count(*)::int AS n FROM leaders WHERE is_admin`))[0].n === 1) return send(400, { error: "أنت المدير الوحيد. عيّن مديراً آخر قبل حذف حسابك." });
      const l = (await q(`SELECT password_hash FROM leaders WHERE id = $1`, [me.id]))[0];
      if (!(await checkPassword(String(body.password || ""), l.password_hash))) return send(400, { error: "كلمة المرور غير صحيحة." });
      await q(`DELETE FROM leaders WHERE id = $1`, [me.id]); // the unit's members stay: they belong to the unit
      setSession(res, "", 0);
      return send(200, { ok: true });
    }

    // ----- admin -----
    if (action.startsWith("admin")) {
      if (!me.is_admin) return send(403, { error: "للمدير فقط." });
      if (action === "admin" && req.method === "GET") {
        const leaders = await q(`SELECT l.email, l.name, l.team_unit AS unit, l.role, l.approved, l.is_admin, l.created_at, l.last_login FROM leaders l ORDER BY l.approved, l.created_at`);
        const counts = await q(`SELECT unit, count(*)::int AS n FROM unit_members GROUP BY unit`);
        const code = (await q(`SELECT 1 FROM settings WHERE key = 'join_code'`)).length > 0;
        const roster = (await q(`SELECT count(*)::int AS n FROM roster`))[0].n;
        return send(200, { leaders, counts, code, roster });
      }
      if (action === "admin-leader" && req.method === "POST") {
        const email = cleanEmail(body.email), unit = text(body.unit, 20);
        if (unit && !SCOUT_UNITS.includes(unit) && unit !== GROUP) return send(400, { error: "وحدة غير معروفة." });
        const target = (await q(`SELECT id, is_admin FROM leaders WHERE email = $1`, [email]))[0];
        if (!target) return send(404, { error: "لا يوجد قائد بهذا البريد." });
        if (target.id === me.id && body.approved === false) return send(400, { error: "لا يمكنك إيقاف حسابك." });
        await q(`UPDATE leaders SET approved = $2, team_unit = $3, is_admin = $4 WHERE id = $1`, [target.id, body.approved !== false, unit, target.id === me.id ? true : !!body.admin]);
        if (body.approved === false) await q(`DELETE FROM sessions WHERE leader_id = $1`, [target.id]);
        return send(200, { ok: true });
      }
      if (action === "admin-code" && req.method === "POST") {
        const code = text(body.code, 100).toLowerCase();
        if (!code) { await q(`DELETE FROM settings WHERE key = 'join_code'`); return send(200, { ok: true, code: false }); }
        if (code.length < 6) return send(400, { error: "اجعل الرمز ٦ أحرف على الأقل." });
        await q(`INSERT INTO settings (key, value) VALUES ('join_code', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [sha(code)]);
        return send(200, { ok: true, code: true });
      }
      if (action === "admin-supabase" && req.method === "POST") {
        const url = text(body.url, 200).replace(/\/+$/, ""), key = text(body.key, 300);
        if (!/^https:\/\/[a-z0-9]{10,40}\.supabase\.co$/.test(url)) return send(400, { error: "رابط Supabase غير صحيح. مثال: https://xxxx.supabase.co" });
        if (!key) return send(400, { error: "أدخل مفتاح Supabase." });
        const [members, leaders, badges] = await Promise.all([sbFetch(url, key, "members"), sbFetch(url, key, "leaders"), sbFetch(url, key, "badges")]);
        const byMember = {};
        (Array.isArray(badges) ? badges : []).forEach((b) => { if (b && b.member_id && b.badge_name) (byMember[b.member_id] = byMember[b.member_id] || []).push(b.badge_name + (b.awarded_date ? ` (${String(b.awarded_date).slice(0, 10)})` : "")); });
        const PT = { mother: "الأم", father: "الأب" };
        let imported = 0, skipped = 0, linked = 0;
        for (const s of Array.isArray(members) ? members : []) {
          const unit = unitFromText(s.unit);
          if (!s.id || !isUnit(unit)) { skipped++; continue; }
          const id = "sb-" + String(s.id).slice(0, 50);
          const name = [s.first_name, s.middle_name, s.last_name].filter(Boolean).join(" ").trim() || s.full_name || "";
          const fresh = cleanMember({ id, name, unit, dob: s.dob, gender: s.gender === "Male" ? "ذكر" : s.gender === "Female" ? "أنثى" : "", phone: s.phone, email: s.email,
            parent_type: PT[String(s.parent_type || "").toLowerCase()] || s.parent_type || "", parent_phone: s.parent_phone, blood: s.blood_type, nationality: s.nationality,
            badges: (byMember[s.id] || []).join("، "), notes: s.notes });
          const old = (await q(`SELECT data FROM unit_members WHERE id = $1`, [id]))[0];
          // keep what leaders added on the site (level, patrol, health, notes) when re-importing
          const data = old ? Object.assign({}, fresh, { level: old.data.level || "", patrol: old.data.patrol || "", health: old.data.health || "", notes: old.data.notes || fresh.notes, active: old.data.active !== false }) : fresh;
          await q(`INSERT INTO unit_members (id, unit, data, source, updated_at, updated_by) VALUES ($1, $2, $3, 'supabase', now(), $4)
            ON CONFLICT (id) DO UPDATE SET unit = EXCLUDED.unit, data = EXCLUDED.data, updated_at = now(), updated_by = EXCLUDED.updated_by`, [id, unit, JSON.stringify(data), me.id]);
          imported++; linked += (byMember[s.id] || []).length;
        }
        const norm = (x) => String(x || "").toLowerCase().replace(/\s+/g, " ").trim();
        const ROLE_OF = (role) => { const t = norm(role), a = /assistant/.test(t);
          if (/group/.test(t)) return a ? LEADER_ROLES.AGL : LEADER_ROLES.GL;
          if (/admin/.test(t)) return a ? LEADER_ROLES.AAL : LEADER_ROLES.AL;
          return a ? LEADER_ROLES.AUL : LEADER_ROLES.UL; };
        const GROUP_OF = (role) => { const t = norm(role); if (/admin/.test(t)) return LEADER_GROUPS.admin; const u = unitFromText(t); return LEADER_GROUPS[u === GROUP ? "group" : u] || ""; };
        // spelling-tolerant name key: Sayyad = Sayad, Bernaoui = Bernawi, Mhmd = Mohammad
        const skel = (w) => norm(w).replace(/^(mhmd|mohamad|muhammad|mohammed|mohamed)$/, "mohammad").replace(/[aeiouwy\s-]/g, "").replace(/(.)\1+/g, "$1");
        const current = (await q(`SELECT id, data FROM unit_members WHERE unit = $1`, [LEADERS])).map((r) => r.data);
        let leadersAdded = 0, leadersUpdated = 0;
        for (const l of Array.isArray(leaders) ? leaders : []) {
          const first = norm(l.first_name), last = norm(l.last_name), full = norm(l.full_name);
          const match = current.find((c) => { const n = norm(c.name).split(" "); if (first && last && skel(n[0]) === skel(first) && skel(n[n.length - 1]) === skel(last)) return true; return (first && last && n[0] === first && n[n.length - 1] === last) || norm(c.name) === full || (full && n[0] === full.split(" ")[0] && n[n.length - 1] === full.split(" ").slice(-1)[0]); });
          const info = { dob: isoDate(l.dob), phone: text(l.phone, 40), email: text(l.email, 160), gender: l.gender === "Male" ? "ذكر" : l.gender === "Female" ? "أنثى" : "", blood: text(l.blood_type, 5), nationality: text(l.nationality, 60), joined: isoDate(l.join_date), parent_phone: text(l.parent_phone, 40) };
          let rec;
          if (match) { rec = Object.assign({}, match); for (const [k, v] of Object.entries(info)) if (v && !rec[k]) rec[k] = v; leadersUpdated++; }
          else { const name = [l.first_name, l.middle_name, l.last_name].filter(Boolean).join(" ").trim() || text(l.full_name, 160); if (!name) continue;
            rec = Object.assign({ id: "ld-sb-" + String(l.id).slice(0, 40), name, unit: LEADERS, level: ROLE_OF(l.role), patrol: GROUP_OF(l.role), active: true }, info); current.push(rec); leadersAdded++; }
          const m = cleanMember(rec);
          await q(`INSERT INTO unit_members (id, unit, data, source, updated_at, updated_by) VALUES ($1, $2, $3, 'supabase', now(), $4) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`, [m.id, LEADERS, JSON.stringify(m), me.id]);
        }
        let rostered = 0;
        for (const l of Array.isArray(leaders) ? leaders : []) {
          const unit = unitFromText(l.role) || unitFromText(l.unit_arabic) || "";
          for (const e of [l.email, l.unit_email].map(cleanEmail).filter(validEmail)) {
            await q(`INSERT INTO roster (email, name, role, unit) VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role, unit = EXCLUDED.unit`, [e, text(l.full_name, 120), text(l.role, 80), unit]);
            rostered++;
          }
        }
        // leaders who already have an account but no unit yet get their roster unit
        await q(`UPDATE leaders l SET team_unit = r.unit, role = r.role FROM roster r WHERE r.email = l.email AND l.team_unit = '' AND r.unit <> ''`);
        return send(200, { imported, skipped, badges: linked, roster: rostered, leadersUpdated, leadersAdded });
      }
      return send(404, { error: "unknown action" });
    }

    // ----- approved leaders: their unit's shared records -----
    if (!me.approved) return send(403, { error: "pending", message: "حسابك بانتظار موافقة المدير." });

    // ----- meeting announcements: every approved leader reads; group-level leaders and admins post -----
    if (action === "announcements" && req.method === "GET") {
      const rows = await q(`(SELECT ${ANN_COLS} FROM announcements WHERE date >= $1 ORDER BY date, time) UNION ALL (SELECT * FROM (SELECT ${ANN_COLS} FROM announcements WHERE date < $1 ORDER BY date DESC LIMIT 5) p)`, [localDate(0)]);
      const subs = (await q(`SELECT count(*)::int AS n FROM push_subs WHERE leader_id = $1`, [me.id]))[0].n;
      return send(200, { announcements: rows, today: localDate(0), canPost: seesAll(me), push: !!webpush, subscribed: subs > 0 });
    }
    if (action === "announce" && (req.method === "POST" || req.method === "DELETE")) {
      if (!seesAll(me)) return send(403, { error: "لقائد الفوج ومساعده فقط." });
      const id = parseInt(body.id, 10) || 0;
      if (req.method === "DELETE") { await q(`DELETE FROM announcements WHERE id = $1`, [id]); return send(200, { ok: true }); }
      const a = { title: text(body.title, 120), details: text(body.details, 1500), date: isoDate(body.date), time: cleanTime(body.time), place: text(body.place, 160) };
      if (!a.title) return send(400, { error: "الرجاء كتابة عنوان الاجتماع." });
      if (!a.date) return send(400, { error: "الرجاء اختيار تاريخ الاجتماع." });
      if (!id && a.date < localDate(0)) return send(400, { error: "التاريخ في الماضي." });
      const row = id
        ? (await q(`UPDATE announcements SET title = $2, details = $3, date = $4::date, time = $5, place = $6, updated_at = now(), reminded = reminded AND date = $4::date WHERE id = $1 RETURNING ${ANN_COLS}`, [id, a.title, a.details, a.date, a.time, a.place]))[0]
        : (await q(`INSERT INTO announcements (title, details, date, time, place, by_id, by_name) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${ANN_COLS}`, [a.title, a.details, a.date, a.time, a.place, me.id, me.name]))[0];
      if (!row) return send(404, { error: "الإعلان غير موجود." });
      let sent = 0;
      if (!id || body.notify) sent = await pushAll({ title: (id ? "تعديل: " : "اجتماع مهم: ") + row.title, body: annWhen(row), url: "/#team/meetings", tag: "ann-" + row.id }, me.id);
      return send(200, { announcement: row, sent });
    }
    if (action === "push-key" && req.method === "GET") {
      const keys = await vapid();
      return keys ? send(200, { key: keys.publicKey }) : send(503, { error: "الإشعارات غير متاحة بعد على الخادم." });
    }
    if (action === "push-sub" && (req.method === "POST" || req.method === "DELETE")) {
      const sub = body.sub || {}, endpoint = text(sub.endpoint, 1000);
      if (!/^https:\/\//.test(endpoint)) return send(400, { error: "اشتراك غير صالح." });
      if (req.method === "DELETE") { await q(`DELETE FROM push_subs WHERE endpoint = $1 AND leader_id = $2`, [endpoint, me.id]); return send(200, { ok: true }); }
      const keys = sub.keys || {};
      if (!keys.p256dh || !keys.auth) return send(400, { error: "اشتراك غير صالح." });
      const clean = { endpoint, keys: { p256dh: text(keys.p256dh, 200), auth: text(keys.auth, 100) } };
      await q(`INSERT INTO push_subs (endpoint, leader_id, sub) VALUES ($1, $2, $3) ON CONFLICT (endpoint) DO UPDATE SET leader_id = EXCLUDED.leader_id, sub = EXCLUDED.sub`, [endpoint, me.id, JSON.stringify(clean)]);
      return send(200, { ok: true });
    }

    const wanted = text((req.query && req.query.unit) || body.unit, 20);
    const units = scope(me, wanted);
    if (!units.length) return send(403, { error: "no_unit", message: "لم تُحدَّد وحدتك بعد. اطلب من المدير تعيينها." });

    if (action === "team" && req.method === "GET") {
      const members = await q(`SELECT data FROM unit_members WHERE unit = ANY($1) ORDER BY data->>'name'`, [units]);
      const meetings = await q(`SELECT unit, to_char(date, 'YYYY-MM-DD') AS date, present FROM unit_meetings WHERE unit = ANY($1) ORDER BY date`, [units]);
      const patrols = await q(`SELECT unit, patrols FROM unit_patrols WHERE unit = ANY($1)`, [units]);
      return send(200, { units, members: members.map((r) => r.data), meetings, patrols: Object.fromEntries(patrols.map((p) => [p.unit, p.patrols])) });
    }
    if (action === "member" && req.method === "POST") {
      const m = cleanMember(body.member || {});
      if (!m.id || !m.name) return send(400, { error: "يجب إدخال اسم الفرد." });
      if (!editable(me).includes(m.unit)) m.unit = units.length === 1 ? units[0] : "";
      if (!isUnit(m.unit)) return send(400, { error: "اختر وحدة الفرد." });
      const old = (await q(`SELECT unit FROM unit_members WHERE id = $1`, [m.id]))[0];
      if (old && !editable(me).includes(old.unit)) return send(403, { error: "هذا الفرد ليس في وحدتك." });
      if (!old && (await q(`SELECT count(*)::int AS n FROM unit_members WHERE unit = $1`, [m.unit]))[0].n >= 1000) return send(400, { error: "وصلت الوحدة إلى الحد الأقصى." });
      await q(`INSERT INTO unit_members (id, unit, data, updated_at, updated_by) VALUES ($1, $2, $3, now(), $4) ON CONFLICT (id) DO UPDATE SET unit = EXCLUDED.unit, data = EXCLUDED.data, updated_at = now(), updated_by = EXCLUDED.updated_by`, [m.id, m.unit, JSON.stringify(m), me.id]);
      return send(200, { member: m });
    }
    if (action === "member" && req.method === "DELETE") {
      const id = text(body.id, 60);
      const old = (await q(`SELECT unit FROM unit_members WHERE id = $1`, [id]))[0];
      if (!old) return send(200, { ok: true });
      if (!editable(me).includes(old.unit)) return send(403, { error: "هذا الفرد ليس في وحدتك." });
      await q(`DELETE FROM unit_members WHERE id = $1`, [id]);
      await q(`UPDATE unit_meetings SET present = present - $2::text WHERE unit = $1`, [old.unit, id]);
      return send(200, { ok: true });
    }
    // attendance and patrols need one unit
    const one = units.length === 1 ? units[0] : (isUnit(wanted) ? wanted : "");
    if ((action === "meeting" || action === "patrols") && !one) return send(400, { error: "اختر وحدة أولاً." });
    if (action === "meeting" && req.method === "POST") {
      const date = isoDate(body.date);
      if (!date) return send(400, { error: "اختر تاريخ الاجتماع." });
      await q(`INSERT INTO unit_meetings (unit, date, present) VALUES ($1, $2, $3) ON CONFLICT (unit, date) DO UPDATE SET present = EXCLUDED.present`, [one, date, JSON.stringify(cleanPresent(body.present))]);
      return send(200, { ok: true });
    }
    if (action === "meeting" && req.method === "DELETE") {
      await q(`DELETE FROM unit_meetings WHERE unit = $1 AND date = $2`, [one, isoDate(body.date)]);
      return send(200, { ok: true });
    }
    if (action === "patrols" && req.method === "POST") {
      const p = cleanPatrols(body.patrols);
      await q(`INSERT INTO unit_patrols (unit, patrols) VALUES ($1, $2) ON CONFLICT (unit) DO UPDATE SET patrols = EXCLUDED.patrols`, [one, JSON.stringify(p)]);
      return send(200, { patrols: p });
    }
    if (action === "import" && req.method === "POST") {
      // restore from a backup file / device: members go to their unit if the leader may edit it
      const allowed = scope(me, "all");
      const members = (Array.isArray(body.members) ? body.members : []).slice(0, 1000).map(cleanMember).filter((m) => m.id && m.name);
      let n = 0;
      for (const m of members) {
        if (!allowed.includes(m.unit)) m.unit = m.unit === "scouts" && allowed.includes("boyscouts") ? "boyscouts" : allowed.length === 1 ? allowed[0] : "";
        if (!isUnit(m.unit)) continue;
        const old = (await q(`SELECT unit FROM unit_members WHERE id = $1`, [m.id]))[0];
        if (old && !allowed.includes(old.unit)) continue;
        await q(`INSERT INTO unit_members (id, unit, data, updated_at, updated_by) VALUES ($1, $2, $3, now(), $4) ON CONFLICT (id) DO UPDATE SET unit = EXCLUDED.unit, data = EXCLUDED.data, updated_at = now()`, [m.id, m.unit, JSON.stringify(m), me.id]);
        n++;
      }
      let k = 0;
      if (one) for (const x of (Array.isArray(body.meetings) ? body.meetings : []).slice(0, 1000)) {
        const date = isoDate(x && x.date); if (!date) continue;
        await q(`INSERT INTO unit_meetings (unit, date, present) VALUES ($1, $2, $3) ON CONFLICT (unit, date) DO UPDATE SET present = EXCLUDED.present`, [one, date, JSON.stringify(cleanPresent(x.present))]);
        k++;
      }
      return send(200, { members: n, meetings: k });
    }

    return send(404, { error: "unknown action" });
  } catch (e) {
    console.error(e);
    return send(500, { error: e && /Supabase/.test(e.message) ? e.message : "حدث خطأ في الخادم. حاول مجدداً." });
  }
};

module.exports.config = { maxDuration: 60 };
