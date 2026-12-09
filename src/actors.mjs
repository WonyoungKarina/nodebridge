// NodeBridge actors: a durable "directory" (users, invites, rooms, files, audit) and one "room" actor per room.
import { actor, setup, UserError } from "rivetkit";
import { createHmac, createHash, randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(_scrypt);
export const SECRET = process.env.APP_SECRET || process.env.RIVET_TOKEN || "dev-only-secret-change-me";
export const INTERNAL = createHmac("sha256", SECRET).update("internal-conn").digest("hex");
const now = () => Date.now();
const rid = (n = 10) => randomBytes(n).toString("base64url").replace(/[-_]/g, "x").slice(0, n).toLowerCase();
const fail = (code, msg) => { throw new UserError(msg || code, { code }); };

const DEFAULTS = {
  registrationOpen: false,
  maxFileMB: 1024,
  userQuotaMB: 2048,
  totalQuotaMB: 4500,
  retentionDays: 7,
  maxMessages: 500,
  historyDefault: true,
  instanceName: "NodeBridge",
  defaultLang: "zh",
  sessionHours: 12,
  linkLogin: "admins", // off | admins | all: who may create one-time login links
  linkTotpBypass: false, // may a link skip the 2FA code (only if the creator also opts in)
  linkSessionHours: 4, // max lifetime of a session created by a link
  roomLinks: "all", // off | admins | owners | all: who may create room share links
  guestEntry: true, // may people without an account enter a room through a share link
  guestSessionHoursMax: 168, // cap for guest session lifetime
};

// Per-user preferences (validated whitelist).
const PREF_SPEC = {
  lang: ["default", "zh", "en", "auto"], theme: ["system", "light", "dark"], accent: ["signal", "teal", "blue", "green", "rose"],
  density: ["comfortable", "compact"], mySide: ["left", "right"], fontSize: ["s", "m", "l"], timeFormat: ["12", "24"],
};
const PREF_BOOL = ["reduceMotion", "historyDefault", "enterToSend", "sound", "notify", "notifyPreview", "autoPreviewImages", "askSavePath", "showPresence", "sidebarCollapsed"];
const PREF_NUM = { defaultTtl: [0, 604800], fileRetentionDays: [0, 3650], autoPreviewMaxMB: [1, 100], uploadConcurrency: [1, 6], chunkMB: [4, 32] };
export const PREF_DEFAULTS = { lang: "default", theme: "system", accent: "signal", density: "comfortable", mySide: "right", fontSize: "m", timeFormat: "24", reduceMotion: false, historyDefault: true, enterToSend: true, sound: false, notify: false, notifyPreview: false, autoPreviewImages: true, askSavePath: true, showPresence: true, sidebarCollapsed: false, defaultTtl: 0, fileRetentionDays: 0, autoPreviewMaxMB: 25, uploadConcurrency: 3, chunkMB: 8 };
function cleanPrefs(inp, base) {
  const o = { ...base };
  for (const [k, vals] of Object.entries(PREF_SPEC)) if (vals.includes(inp?.[k])) o[k] = inp[k];
  for (const k of PREF_BOOL) if (typeof inp?.[k] === "boolean") o[k] = inp[k];
  for (const [k, [lo, hi]] of Object.entries(PREF_NUM)) if (Number.isFinite(inp?.[k])) o[k] = Math.max(lo, Math.min(hi, Math.round(inp[k])));
  return o;
}
const prefsOf = (u) => ({ ...PREF_DEFAULTS, ...(u.prefs || {}) });
const SESSION_MAX = 20;
function newSession(c, u, a) {
  const s = settings(c), id = rid(16), t = now();
  const sess = (u.sessions ||= {});
  const hours = a.hours || s.sessionHours;
  sess[id] = { id, created: t, last: t, ip: a.ip || "", lastIp: a.ip || "", ua: String(a.ua || "").slice(0, 300), exp: t + Math.max(0.05, hours) * 3600e3, via: a.via || "password", ...(a.linkId ? { linkId: a.linkId } : {}) };
  const all = Object.values(sess).sort((x, y) => y.last - x.last);
  for (const x of all.slice(SESSION_MAX)) delete sess[x.id];
  return { sid: id, hours };
}

// ---- one-time login links ----
const LINK_TTLS = [10, 60, 1440]; // minutes
const LINK_SESSION_HOURS = [1, 4, 12];
const linkHash = (tok) => createHash("sha256").update("nb-link:" + tok).digest("hex");
function linkAllowedFor(c, u) {
  const m = settings(c).linkLogin;
  return !u.disabled && !u.linkOff && (m === "all" || (m === "admins" && u.role === "admin"));
}
function linkStatus(l) { return l.revoked ? "revoked" : l.used ? "used" : l.exp < now() ? "expired" : "unused"; }
function sweepLinks(c) {
  const t = now();
  for (const u of Object.values(c.state.users)) {
    for (const [id, l] of Object.entries(u.links || {})) {
      if (!l.used && !l.revoked && l.exp < t && !l.expLogged) { l.expLogged = true; audit(c, u.username, "link_expired", id.slice(0, 6)); }
      if ((l.used || l.revoked || l.exp < t) && Math.max(l.used || 0, l.exp, l.revokedAt || 0) < t - 3 * 86400e3) delete u.links[id];
    }
  }
}
function revokeLinks(c, u, why, ip) {
  let n = 0;
  for (const l of Object.values(u.links || {})) if (!l.used && !l.revoked && l.exp >= now()) { l.revoked = true; l.revokedAt = now(); n++; }
  if (n) audit(c, u.username, "link_revoked", `${n} pending link(s) (${why})`, ip);
}
const linkPub = (l) => ({ id: l.id, created: l.created, exp: l.exp, status: linkStatus(l), totp: l.skipTotp ? "skip" : "required", sessionHours: l.sessionHours, used: l.used || 0, usedIp: l.usedIp || "" });


// ---- room share links (guests enter one room, no account) ----
const SHARE_TTLS = [10, 60, 1440, 10080]; // minutes
const AGENT_TTLS = [10080, 43200, 129600, 525600]; // agent tokens: 7d, 30d, 90d, 365d
const GUEST_HOURS = [1, 4, 12, 24, 168];
const GUEST_PERMS = ["rw", "ro", "nofile"];
const shareHash = (tok) => createHash("sha256").update("nb-share:" + tok).digest("hex");
const shares = (c) => (c.state.shares ||= {});
const shareStatus = (l) => (l.revoked ? "revoked" : l.exp < now() ? "expired" : l.uses >= l.max ? "used" : "active");
const isOwner = (r, u) => r.createdBy === u.id;
const canManageRoom = (r, u) => !u.guest && (u.role === "admin" || isOwner(r, u));
function canShareRoom(c, r, u) {
  if (!r || r.kind !== "room" || u.guest || u.disabled || !r.members[u.id]) return false;
  const m = settings(c).roomLinks;
  return m === "all" || (m === "owners" && (u.role === "admin" || isOwner(r, u))) || (m === "admins" && u.role === "admin");
}
function sharePub(c, l) {
  const r = c.state.rooms[l.roomId];
  return { id: l.id, roomId: l.roomId, roomName: r?.name || "?", by: l.by, byId: l.uid, created: l.created, exp: l.exp, max: l.max, uses: l.uses, perm: l.perm, guest: !!l.guest, ...(l.agent ? { agent: true, nick: l.nick } : {}), sessionHours: l.sessionHours, status: shareStatus(l), lastUsed: l.lastUsed || 0 };
}
function removeGuest(c, g, why, who, ip) {
  if (!g?.guest) return;
  const r = c.state.rooms[g.guest.roomId];
  if (r) delete r.members[g.id];
  delete c.state.users[g.id];
}
function findShare(c, tok) {
  const tk = String(tok || "").slice(0, 200);
  if (!/^[A-Za-z0-9_-]{43}$/.test(tk)) return null;
  const hh = shareHash(tk);
  return Object.values(shares(c)).find((x) => x.hash === hh) || null;
}
function sweepGuests(c) {
  const t = now();
  for (const g of Object.values(c.state.users)) {
    if (!g.guest) continue;
    for (const [k, v] of Object.entries(g.sessions || {})) if (v.exp < t) delete g.sessions[k];
    if (!Object.keys(g.sessions || {}).length || !c.state.rooms[g.guest.roomId]?.members[g.id]) removeGuest(c, g);
  }
  const sh = shares(c);
  for (const [id, l] of Object.entries(sh)) if (shareStatus(l) !== "active" && Math.max(l.exp, l.revokedAt || 0, l.lastUsed || 0) < t - 3 * 86400e3) delete sh[id];
  for (const [id, l] of Object.entries(sh)) if (!c.state.rooms[l.roomId]) delete sh[id];
}
const noGuest = (ctx) => { if (ctx?.guest) fail("forbidden", "Not available for guests"); };
const validNick = (n) => typeof n === "string" && n.trim().length >= 1 && n.trim().length <= 24 && !/[\u0000-\u001f\u007f<>]/.test(n);

async function hashPw(pw, salt = randomBytes(16).toString("hex")) {
  const h = await scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return { salt, hash: h.toString("hex") };
}
async function checkPw(pw, u) {
  const h = await scrypt(pw, u.salt, 64, { N: 16384, r: 8, p: 1 });
  const a = Buffer.from(u.hash, "hex");
  return a.length === h.length && timingSafeEqual(a, h);
}
const DUMMY = { salt: "00".repeat(16), hash: "00".repeat(64) };

// ---- TOTP (RFC 6238) ----
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function b32enc(buf) {
  let bits = 0, v = 0, out = "";
  for (const b of buf) { v = (v << 8) | b; bits += 8; while (bits >= 5) { out += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(v << (5 - bits)) & 31];
  return out;
}
function b32dec(s) {
  let bits = 0, v = 0; const out = [];
  for (const ch of s.replace(/=+$/, "").toUpperCase()) { const i = B32.indexOf(ch); if (i < 0) continue; v = (v << 5) | i; bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}
function totp(secret, t = now()) {
  const ctr = Buffer.alloc(8); ctr.writeBigUInt64BE(BigInt(Math.floor(t / 30000)));
  const h = createHmac("sha1", b32dec(secret)).update(ctr).digest();
  const o = h[19] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1000000).padStart(6, "0");
}
const totpOk = (secret, code) => [-1, 0, 1].some((d) => totp(secret, now() + d * 30000) === String(code).trim());

const pub = (u) => ({ id: u.id, username: u.username, name: u.name, role: u.role, disabled: !!u.disabled, createdAt: u.createdAt, lastLogin: u.lastLogin || 0, totp: !!u.totp, ...(u.guest ? { guest: { roomId: u.guest.roomId, perm: u.guest.perm, ...(u.guest.agent ? { agent: true } : {}) } } : {}) });
const pubP = (u) => ({ ...pub(u), prefs: prefsOf(u) });
const validUser = (s) => /^[a-zA-Z0-9._-]{3,32}$/.test(s || "");
const validPw = (s) => typeof s === "string" && s.length >= 10 && s.length <= 200;

function audit(c, who, action, detail = "", ip = "") {
  c.state.audit.push({ ts: now(), who: who || "-", action, detail: String(detail).slice(0, 300), ip });
  if (c.state.audit.length > 1000) c.state.audit.splice(0, c.state.audit.length - 1000);
}
const settings = (c) => ({ ...DEFAULTS, ...c.state.settings });
const usageOf = (c) => {
  const files = Object.values(c.state.files);
  const total = files.reduce((a, f) => a + f.size, 0);
  return { files: files.length, bytes: total };
};
const needAdmin = (ctx) => { if (!ctx || ctx.role !== "admin") fail("forbidden", "Admin only"); };
const user = (c, id) => c.state.users[id];

function throttleCheck(c, key) {
  const a = c.state.attempts[key];
  if (a && a.until > now()) fail("locked", `Too many attempts. Try again in ${Math.ceil((a.until - now()) / 1000)}s`);
}
function throttleFail(c, key, base) {
  const a = (c.state.attempts[key] ||= { fails: 0, until: 0, last: 0 });
  if (now() - a.last > 3600e3) a.fails = 0;
  a.fails++; a.last = now();
  if (a.fails >= base) a.until = now() + Math.min(30e3 * 2 ** (a.fails - base), 3600e3);
}
function prune(c) {
  const t = now();
  for (const k of Object.keys(c.state.attempts)) if (c.state.attempts[k].last < t - 86400e3) delete c.state.attempts[k];
  for (const k of Object.keys(c.state.invites)) if (c.state.invites[k].expires < t - 86400e3) delete c.state.invites[k];
}

const guard = (_c, params) => { if (!params || params.k !== INTERNAL) throw new UserError("forbidden", { code: "forbidden" }); };

export const directory = actor({
  // eslint-disable-next-line
  state: { users: {}, invites: {}, rooms: {}, files: {}, audit: [], attempts: {}, settings: {}, created: 0 },
  onBeforeConnect: (_c, params) => guard(_c, params),
  actions: {
    status: (c) => ({ setup: Object.keys(c.state.users).length > 0, registrationOpen: settings(c).registrationOpen, instanceName: settings(c).instanceName, defaultLang: settings(c).defaultLang, limits: { maxFileMB: settings(c).maxFileMB, userQuotaMB: settings(c).userQuotaMB, retentionDays: settings(c).retentionDays } }),
    getSettings: (c) => settings(c),

    setup: async (c, a) => {
      if (Object.keys(c.state.users).length) fail("already_setup", "Already set up");
      if (!validUser(a.username) || !validPw(a.password)) fail("invalid", "Username 3-32 chars, password 10+ chars");
      const id = rid(12);
      c.state.users[id] = { id, username: a.username.toLowerCase(), name: (a.name || a.username).slice(0, 60), role: "admin", ...(await hashPw(a.password)), createdAt: now(), ver: 1 };
      c.state.created = now();
      audit(c, a.username, "setup", "admin created", a.ip);
      return { ...pubP(c.state.users[id]), ...newSession(c, c.state.users[id], a) };
    },

    login: async (c, a) => {
      const uname = String(a.username || "").toLowerCase().slice(0, 64);
      const ipKey = "ip:" + (a.ip || "?"), uKey = "u:" + uname;
      throttleCheck(c, ipKey); throttleCheck(c, uKey);
      const u = Object.values(c.state.users).find((x) => x.username === uname && !x.guest);
      const ok = await checkPw(String(a.password || "").slice(0, 200), u || DUMMY);
      if (!u || !ok || u.disabled) {
        throttleFail(c, uKey, 5); throttleFail(c, ipKey, 12);
        audit(c, uname, "login_failed", u?.disabled ? "disabled" : "bad credentials", a.ip);
        fail("bad_credentials", "Wrong username or password");
      }
      if (u.totp) {
        if (!a.code) return { needTotp: true };
        if (!totpOk(u.totp, a.code)) {
          throttleFail(c, uKey, 5); throttleFail(c, ipKey, 12);
          audit(c, uname, "login_failed", "bad 2FA code", a.ip);
          fail("bad_code", "Wrong 2FA code");
        }
      }
      delete c.state.attempts[uKey];
      u.lastLogin = now();
      audit(c, u.username, "login", "", a.ip);
      prune(c);
      return { user: pubP(u), ...newSession(c, u, { ...a, via: "password" }) };
    },

    session: (c, a) => {
      const u = user(c, a.uid);
      const s = u?.sessions?.[a.sid];
      if (!u || u.disabled || !s || s.exp < now()) { if (s) delete u.sessions[a.sid]; return null; }
      if (now() - s.last > 60000) { s.last = now(); if (a.ip) s.lastIp = a.ip; }
      return { ...pubP(u), sid: a.sid, via: s.via || "password", linkAllowed: u.guest ? false : linkAllowedFor(c, u), linkOptOut: !!u.linkOff, linkTotpBypass: !!settings(c).linkTotpBypass };
    },

    // ---- one-time login links ----
    linkCreate: async (c, a) => {
      const u = user(c, a.ctx.uid); noGuest(a.ctx);
      if (a.ctx.via === "link") fail("forbidden", "A link-login session cannot create more links");
      if (!linkAllowedFor(c, u)) fail("link_disabled", "Link login is not enabled for this account");
      if (a.allow !== true) fail("invalid", "You must tick the opt-in checkbox");
      throttleCheck(c, "u:" + u.username);
      if (!(await checkPw(String(a.password || "").slice(0, 200), u))) { throttleFail(c, "u:" + u.username, 5); fail("bad_credentials", "Current password is wrong"); }
      sweepLinks(c);
      const pending = Object.values(u.links || {}).filter((l) => linkStatus(l) === "unused");
      if (pending.length >= 10) fail("too_many_links", "Too many unused links. Revoke some first.");
      const s = settings(c);
      const ttl = LINK_TTLS.includes(+a.ttl) ? +a.ttl : 10;
      const sh = Math.min(LINK_SESSION_HOURS.includes(+a.sessionHours) ? +a.sessionHours : 1, s.linkSessionHours, s.sessionHours);
      const skipTotp = !!(u.totp && a.skipTotp === true && s.linkTotpBypass);
      const token = randomBytes(32).toString("base64url"); // 256 bits; never stored, only its hash
      const id = rid(12), t = now();
      (u.links ||= {})[id] = { id, hash: linkHash(token), created: t, exp: t + ttl * 60e3, skipTotp, sessionHours: sh, bad: 0 };
      audit(c, u.username, "link_create", `${id.slice(0, 6)} ttl ${ttl}m, session ${sh}h, 2FA ${u.totp ? (skipTotp ? "skipped" : "required") : "n/a"}`, a.ctx.ip);
      return { token, link: linkPub(u.links[id]) };
    },
    linkList: (c, a) => {
      sweepLinks(c);
      const u = user(c, a.ctx.uid);
      return { links: Object.values(u.links || {}).sort((x, y) => y.created - x.created).map(linkPub), allowed: linkAllowedFor(c, u), optOut: !!u.linkOff };
    },
    linkRevoke: (c, a) => {
      const u = user(c, a.ctx.uid), l = u.links?.[a.id];
      if (l && !l.used && !l.revoked) { l.revoked = true; l.revokedAt = now(); audit(c, u.username, "link_revoked", String(a.id).slice(0, 6), a.ctx.ip); }
      return { ok: true };
    },
    linkPref: (c, a) => {
      const u = user(c, a.ctx.uid);
      u.linkOff = !a.enabled;
      if (u.linkOff) revokeLinks(c, u, "feature disabled", a.ctx.ip);
      audit(c, u.username, "link_pref", a.enabled ? "enabled" : "disabled", a.ctx.ip);
      return { optOut: !!u.linkOff };
    },
    linkRedeem: (c, a) => {
      const tk = String(a.token || "").slice(0, 200), ip = a.ip || "?";
      const ipKey = "link:" + ip;
      throttleCheck(c, ipKey); throttleCheck(c, "link:*");
      const hh = linkHash(tk);
      let owner = null, l = null;
      if (/^[A-Za-z0-9_-]{43}$/.test(tk)) for (const u of Object.values(c.state.users)) { for (const x of Object.values(u.links || {})) if (x.hash === hh) { owner = u; l = x; } }
      const bad = (why) => { throttleFail(c, ipKey, 5); throttleFail(c, "link:*", 40); audit(c, owner?.username || "?", "link_failed", why, ip); fail("bad_link", "This link is invalid, expired or already used"); };
      if (!l) return bad("unknown token");
      if (l.revoked) return bad("revoked link " + l.id.slice(0, 6));
      if (l.used) return bad("reused link " + l.id.slice(0, 6));
      if (l.exp < now()) { sweepLinks(c); return bad("expired link " + l.id.slice(0, 6)); }
      if (!linkAllowedFor(c, owner)) return bad("link login disabled for " + owner.username);
      if (owner.totp && !l.skipTotp) {
        if (!a.code) return { needTotp: true };
        if (!totpOk(owner.totp, a.code)) {
          throttleFail(c, ipKey, 5); throttleFail(c, "u:" + owner.username, 5);
          l.bad = (l.bad || 0) + 1;
          audit(c, owner.username, "link_failed", "bad 2FA code on link " + l.id.slice(0, 6), ip);
          if (l.bad >= 5) { l.revoked = true; l.revokedAt = now(); audit(c, owner.username, "link_revoked", l.id.slice(0, 6) + " (too many bad codes)", ip); }
          fail("bad_code", "Wrong 2FA code");
        }
      }
      l.used = now(); l.usedIp = ip;
      const ns = newSession(c, owner, { ip, ua: a.ua, via: "link", linkId: l.id, hours: l.sessionHours });
      l.sid = ns.sid;
      owner.lastLogin = now();
      audit(c, owner.username, "link_used", `${l.id.slice(0, 6)} -> new session ${ns.sid.slice(0, 6)}`, ip);
      return { user: pubP(owner), ...ns };
    },
    sweepLinks: (c) => { sweepLinks(c); sweepGuests(c); return { ok: true }; },
    adminSessions: (c, a) => {
      needAdmin(a.ctx); sweepLinks(c); sweepGuests(c);
      const t = now();
      return Object.values(c.state.users).sort((x, y) => x.createdAt - y.createdAt).map((u) => {
        for (const [k, v] of Object.entries(u.sessions || {})) if (v.exp < t) delete u.sessions[k];
        return { ...pub(u), linkOff: !!u.linkOff, ...(u.guest ? { guestRoom: c.state.rooms[u.guest.roomId]?.name || "?", guestLink: String(u.guest.linkId || "").slice(0, 6), ...(u.guest.agent ? { agent: true } : {}) } : {}),
          sessions: Object.values(u.sessions || {}).sort((x, y) => y.last - x.last).map((s) => ({ id: s.id, created: s.created, last: s.last, ip: s.ip, lastIp: s.lastIp || s.ip, ua: s.ua, exp: s.exp, via: s.via || "password" })),
          links: Object.values(u.links || {}).filter((l) => linkStatus(l) === "unused").map(linkPub) };
      });
    },
    adminKick: (c, a) => {
      needAdmin(a.ctx);
      const u = user(c, a.uid); if (!u) fail("no_user", "User not found");
      if (u.guest) { audit(c, a.ctx.username, "guest_kick", `${u.name} from "${c.state.rooms[u.guest.roomId]?.name || "?"}" (admin)`, a.ctx.ip); removeGuest(c, u); return { ok: true }; }
      if (a.sid) { if (u.sessions?.[a.sid]) { delete u.sessions[a.sid]; audit(c, a.ctx.username, "session_kick", `${u.username} session ${String(a.sid).slice(0, 6)}`, a.ctx.ip); } }
      else { const n = Object.keys(u.sessions || {}).length; u.sessions = {}; revokeLinks(c, u, "kicked by admin", a.ctx.ip); audit(c, a.ctx.username, "session_kick", `${u.username} all sessions (${n})`, a.ctx.ip); }
      return { ok: true };
    },
    adminRevokeLink: (c, a) => {
      needAdmin(a.ctx);
      const u = user(c, a.uid), l = u?.links?.[a.id];
      if (l && !l.used && !l.revoked) { l.revoked = true; l.revokedAt = now(); audit(c, a.ctx.username, "link_revoked", `${u.username} link ${String(a.id).slice(0, 6)}`, a.ctx.ip); }
      return { ok: true };
    },

    register: async (c, a) => {
      const s = settings(c);
      const inv = c.state.invites[a.invite];
      if (!inv && !s.registrationOpen) fail("bad_invite", "Invite code invalid or expired");
      if (inv && (inv.expires < now() || inv.uses >= inv.max)) fail("bad_invite", "Invite code invalid or expired");
      throttleCheck(c, "ip:" + (a.ip || "?"));
      if (!validUser(a.username) || !validPw(a.password)) fail("invalid", "Username 3-32 chars (letters, digits . _ -), password 10+ chars");
      const uname = a.username.toLowerCase();
      if (Object.values(c.state.users).some((x) => x.username === uname)) fail("taken", "Username taken");
      const id = rid(12);
      c.state.users[id] = { id, username: uname, name: (a.name || a.username).slice(0, 60), role: inv?.role || "member", ...(await hashPw(a.password)), createdAt: now(), ver: 1 };
      if (inv) inv.uses++;
      throttleFail(c, "ip:" + (a.ip || "?"), 8);
      audit(c, uname, "register", inv ? "invite " + a.invite.slice(0, 6) : "open registration", a.ip);
      return { ...pubP(c.state.users[id]), ...newSession(c, c.state.users[id], a) };
    },

    changePassword: async (c, a) => {
      const u = user(c, a.ctx.uid); noGuest(a.ctx);
      if (!(await checkPw(String(a.old || ""), u))) { throttleFail(c, "u:" + u.username, 5); fail("bad_credentials", "Current password is wrong"); }
      if (!validPw(a.password)) fail("invalid", "Password must be 10+ chars");
      Object.assign(u, await hashPw(a.password));
      for (const k of Object.keys(u.sessions || {})) if (k !== a.ctx.sid) delete u.sessions[k];
      revokeLinks(c, u, "password changed", a.ctx.ip);
      audit(c, u.username, "password_change", "other sessions signed out", a.ctx.ip);
      return { ok: true };
    },
    profileUpdate: (c, a) => {
      const u = user(c, a.ctx.uid); noGuest(a.ctx);
      const name = String(a.name ?? "").trim().slice(0, 60);
      if (!name) fail("invalid", "Display name cannot be empty");
      u.name = name;
      audit(c, u.username, "profile_update", name, a.ctx.ip);
      return pubP(u);
    },
    prefsSet: (c, a) => { const u = user(c, a.ctx.uid); u.prefs = cleanPrefs(a.prefs, prefsOf(u)); return u.prefs; },
    sessionsList: (c, a) => {
      const u = user(c, a.ctx.uid), t = now();
      for (const [k, v] of Object.entries(u.sessions || {})) if (v.exp < t) delete u.sessions[k];
      return Object.values(u.sessions || {}).sort((x, y) => y.last - x.last).map((s) => ({ ...s, current: s.id === a.ctx.sid }));
    },
    sessionRevoke: (c, a) => {
      const u = user(c, a.ctx.uid);
      if (a.id === "others") { for (const k of Object.keys(u.sessions || {})) if (k !== a.ctx.sid) delete u.sessions[k]; }
      else if (u.sessions?.[a.id]) delete u.sessions[a.id];
      if (u.guest && !Object.keys(u.sessions || {}).length) { audit(c, u.name, "guest_leave", "room " + (c.state.rooms[u.guest.roomId]?.name || "?"), a.ctx.ip); removeGuest(c, u); return { ok: true }; }
      audit(c, u.username, "session_revoke", a.id === "others" ? "all other sessions" : String(a.id).slice(0, 6), a.ctx.ip);
      return { ok: true };
    },
    exportMe: (c, a) => {
      const u = user(c, a.ctx.uid); noGuest(a.ctx);
      const rooms = Object.values(c.state.rooms).filter((r) => r.members[u.id]).map((r) => ({ id: r.id, name: r.name, kind: r.kind, history: r.history, createdAt: r.createdAt, joinedAt: r.members[u.id], owner: r.createdBy === u.id }));
      const files = Object.values(c.state.files).filter((f) => f.uid === u.id).map((f) => ({ id: f.id, roomId: f.roomId, size: f.size, chunks: f.chunks, createdAt: f.createdAt, expiresAt: f.expiresAt }));
      const log = c.state.audit.filter((x) => x.who === u.username).slice(-200);
      return { profile: { username: u.username, name: u.name, role: u.role, createdAt: u.createdAt, lastLogin: u.lastLogin || 0, totp: !!u.totp }, prefs: prefsOf(u), rooms, files, activity: log };
    },
    totpBegin: (c, a) => {
      const u = user(c, a.ctx.uid); noGuest(a.ctx);
      const secret = b32enc(randomBytes(20));
      u.pendingTotp = secret;
      return { secret, uri: `otpauth://totp/NodeBridge:${u.username}?secret=${secret}&issuer=NodeBridge` };
    },
    totpEnable: (c, a) => {
      const u = user(c, a.ctx.uid);
      if (!u.pendingTotp || !totpOk(u.pendingTotp, a.code)) fail("bad_code", "Wrong code");
      u.totp = u.pendingTotp; delete u.pendingTotp;
      audit(c, u.username, "2fa_enabled", "", a.ctx.ip);
      return { ok: true };
    },
    totpDisable: async (c, a) => {
      const u = user(c, a.ctx.uid);
      if (!(await checkPw(String(a.password || ""), u))) fail("bad_credentials", "Password is wrong");
      delete u.totp;
      audit(c, u.username, "2fa_disabled", "", a.ctx.ip);
      return { ok: true };
    },

    // ---- rooms ----
    createRoom: (c, a) => {
      noGuest(a.ctx); const s = settings(c);
      const name = String(a.name || "").trim().slice(0, 60) || "Untitled room";
      const id = rid(12);
      c.state.rooms[id] = { id, name, kind: "room", createdBy: a.ctx.uid, createdAt: now(), history: a.history ?? s.historyDefault, members: { [a.ctx.uid]: now() } };
      audit(c, a.ctx.username, "room_create", name, a.ctx.ip);
      return c.state.rooms[id];
    },
    ensureSelf: (c, a) => {
      noGuest(a.ctx);
      const id = "self-" + a.ctx.uid;
      c.state.rooms[id] ||= { id, name: "My devices", kind: "self", createdBy: a.ctx.uid, createdAt: now(), history: true, members: { [a.ctx.uid]: now() } };
      return c.state.rooms[id];
    },
    joinRoom: (c, a) => {
      noGuest(a.ctx);
      const r = c.state.rooms[a.roomId];
      if (!r || r.kind === "self") fail("no_room", "Room not found");
      if (!r.members[a.ctx.uid]) { r.members[a.ctx.uid] = now(); audit(c, a.ctx.username, "room_join", r.name, a.ctx.ip); }
      return r;
    },
    leaveRoom: (c, a) => { noGuest(a.ctx); const r = c.state.rooms[a.roomId]; if (r && r.kind !== "self") delete r.members[a.ctx.uid]; return { ok: true }; },
    renameRoom: (c, a) => {
      const r = c.state.rooms[a.roomId];
      if (!r || (r.createdBy !== a.ctx.uid && a.ctx.role !== "admin")) fail("forbidden", "Not allowed");
      if (a.name) r.name = String(a.name).trim().slice(0, 60) || r.name;
      if (typeof a.history === "boolean") r.history = a.history;
      audit(c, a.ctx.username, "room_update", r.name, a.ctx.ip);
      return r;
    },
    roomsFor: (c, a) => Object.values(c.state.rooms).filter((r) => r.members[a.ctx.uid]).map((r) => ({ ...r, members: Object.keys(r.members).length, canShare: canShareRoom(c, r, user(c, a.ctx.uid)), canManage: canManageRoom(r, user(c, a.ctx.uid)) })).sort((x, y) => (x.kind === "self" ? -1 : y.kind === "self" ? 1 : y.createdAt - x.createdAt)),
    roomInfo: (c, a) => { const r = c.state.rooms[a.roomId]; return r ? { ...r, isMember: !!r.members[a.uid] } : null; },
    


    // ---- room share links ----
    roomPeople: (c, a) => {
      sweepGuests(c);
      const r = c.state.rooms[a.roomId], me = user(c, a.ctx.uid);
      if (!r || !r.members[a.ctx.uid]) fail("forbidden", "Not a member");
      const manage = canManageRoom(r, me);
      return Object.entries(r.members).map(([id, joined]) => {
        const u = c.state.users[id]; if (!u) return null;
        const g = u.guest;
        const ss = Object.values(u.sessions || {}).sort((x, y) => y.last - x.last)[0];
        return { id, name: g ? u.name : u.username, display: u.name, guest: !!g, agent: !!g?.agent, owner: r.createdBy === id, admin: u.role === "admin", joined,
          ...(manage && g ? { perm: g.perm, linkId: g.linkId, ua: ss?.ua || g.ua || "", ip: ss?.lastIp || g.ip || "", last: ss?.last || g.joined, exp: ss?.exp || 0 } : {}) };
      }).filter(Boolean).sort((x, y) => (y.owner - x.owner) || (x.guest - y.guest) || x.joined - y.joined);
    },
    shareCreate: (c, a) => {
      const u = user(c, a.ctx.uid), r = c.state.rooms[a.roomId];
      if (!canShareRoom(c, r, u)) fail("share_disabled", "You cannot share this room");
      const s = settings(c), t = now();
      const agent = a.agent === true;
      const guest = a.guest === true || agent;
      if (guest && !s.guestEntry) fail("guest_disabled", "Entering without an account is turned off on this instance");
      const ttl = agent ? (AGENT_TTLS.includes(+a.ttl) ? +a.ttl : 43200) : SHARE_TTLS.includes(+a.ttl) ? +a.ttl : 60;
      const max = agent ? 1000 : Math.max(1, Math.min(Math.floor(+a.max) || 1, 1000));
      const nick = agent ? String(a.nick || "Agent").trim().replace(/\s+/g, " ").slice(0, 24) : "";
      if (agent && !validNick(nick)) fail("bad_nick", "Pick a name (1-24 characters)");
      const perm = GUEST_PERMS.includes(a.perm) ? a.perm : "rw";
      const sessionHours = Math.min(agent ? 168 : GUEST_HOURS.includes(+a.sessionHours) ? +a.sessionHours : 12, s.guestSessionHoursMax);
      sweepGuests(c);
      if (Object.values(shares(c)).filter((l) => l.roomId === r.id && shareStatus(l) === "active").length >= 20) fail("too_many_links", "Too many active links for this room. Revoke some first.");
      const token = randomBytes(32).toString("base64url");
      const id = rid(12);
      shares(c)[id] = { id, roomId: r.id, uid: u.id, by: u.username, hash: shareHash(token), created: t, exp: t + ttl * 60e3, max, uses: 0, perm, guest, sessionHours, bad: 0, ...(agent ? { agent: true, nick } : {}) };
      audit(c, u.username, "room_link_create", `${agent ? "AGENT " + nick + " " : ""}${id.slice(0, 6)} room "${r.name}" ${ttl}m, uses ${max}, ${guest ? "guests " + perm + " " + sessionHours + "h" : "members only"}`, a.ctx.ip);
      return { token, link: sharePub(c, shares(c)[id]) };
    },
    shareList: (c, a) => {
      sweepGuests(c);
      const r = c.state.rooms[a.roomId], me = user(c, a.ctx.uid);
      if (!r || !r.members[a.ctx.uid]) fail("forbidden", "Not a member");
      const all = canManageRoom(r, me);
      return Object.values(shares(c)).filter((l) => l.roomId === r.id && (all || l.uid === me.id)).sort((x, y) => y.created - x.created).map((l) => sharePub(c, l));
    },
    shareRevoke: (c, a) => {
      const l = shares(c)[a.id], me = user(c, a.ctx.uid);
      if (!l) return { kicked: [] };
      const r = c.state.rooms[l.roomId];
      if (!(l.uid === me.id && !me.guest) && !(r && canManageRoom(r, me))) fail("forbidden", "Not allowed");
      if (!l.revoked) { l.revoked = true; l.revokedAt = now(); audit(c, me.username, "room_link_revoked", `${l.id.slice(0, 6)} room "${r?.name || "?"}"`, a.ctx.ip); }
      const kicked = [];
      if (a.kickGuests) for (const g of Object.values(c.state.users)) if (g.guest?.linkId === l.id) { kicked.push(g.id); audit(c, me.username, "guest_kick", `${g.name} (link ${l.id.slice(0, 6)} revoked)`, a.ctx.ip); removeGuest(c, g); }
      return { kicked };
    },
    roomKick: (c, a) => {
      const r = c.state.rooms[a.roomId], me = user(c, a.ctx.uid);
      if (!r || !canManageRoom(r, me)) fail("forbidden", "Only the room owner or an admin can remove people");
      const g = c.state.users[a.uid];
      if (!g || !r.members[g.id]) fail("no_user", "Not in this room");
      if (g.id === me.id) fail("self", "You cannot remove yourself");
      if (g.guest) {
        audit(c, me.username, "guest_kick", `${g.name} from "${r.name}"${g.guest.linkId ? " (link " + String(g.guest.linkId).slice(0, 6) + ")" : ""}`, a.ctx.ip);
        if (a.ban && g.guest.linkId && shares(c)[g.guest.linkId] && !shares(c)[g.guest.linkId].revoked) { const l = shares(c)[g.guest.linkId]; l.revoked = true; l.revokedAt = now(); audit(c, me.username, "room_link_revoked", `${l.id.slice(0, 6)} (banned with guest ${g.name})`, a.ctx.ip); }
        removeGuest(c, g);
      } else {
        if (g.id === r.createdBy || g.role === "admin") fail("forbidden", "The owner and admins cannot be removed");
        delete r.members[g.id];
        audit(c, me.username, "room_kick", `${g.username} from "${r.name}"`, a.ctx.ip);
      }
      return { ok: true };
    },
    sharePeek: (c, a) => {
      const ip = a.ip || "?";
      throttleCheck(c, "share:" + ip); throttleCheck(c, "share:*");
      const l = findShare(c, a.token);
      const bad = (why) => { throttleFail(c, "share:" + ip, 8); throttleFail(c, "share:*", 60); audit(c, "?", "room_link_failed", why, ip); fail("bad_link", "This link is invalid, expired or used up"); };
      if (!l) return bad("unknown token");
      const r = c.state.rooms[l.roomId];
      const st = shareStatus(l);
      if (!r) return bad("room gone for link " + l.id.slice(0, 6));
      if (st !== "active") return bad(`${st} link ${l.id.slice(0, 6)}`);
      const s = settings(c);
      return { roomId: r.id, roomName: r.name, perm: l.perm, guest: !!l.guest && !!s.guestEntry, ...(l.agent ? { agent: true, nick: l.nick } : {}), max: l.max, uses: l.uses, exp: l.exp, by: l.by };
    },
    shareRedeem: (c, a) => {
      const ip = a.ip || "?", s = settings(c);
      throttleCheck(c, "share:" + ip); throttleCheck(c, "share:*");
      const l = findShare(c, a.token);
      const bad = (why) => { throttleFail(c, "share:" + ip, 8); throttleFail(c, "share:*", 60); audit(c, a.ctx?.username || "?", "room_link_failed", why, ip); fail("bad_link", "This link is invalid, expired or used up"); };
      if (!l) return bad("unknown token");
      const r = c.state.rooms[l.roomId];
      if (!r) return bad("room gone for link " + l.id.slice(0, 6));
      const st = shareStatus(l);
      if (st !== "active") return bad(`${st} link ${l.id.slice(0, 6)}`);
      const creator = c.state.users[l.uid];
      if (!creator || creator.disabled) return bad("creator unavailable for link " + l.id.slice(0, 6));
      if (s.roomLinks === "off") return bad("room links are off");
      if (a.ctx && !a.ctx.guest) { // registered user: just join
        const u = user(c, a.ctx.uid);
        if (!r.members[u.id]) { r.members[u.id] = now(); l.uses++; l.lastUsed = now(); audit(c, u.username, "room_link_used", `${l.id.slice(0, 6)} joined "${r.name}" (member)`, ip); }
        return { joined: true, roomId: r.id };
      }
      if (!l.guest || !s.guestEntry) return bad("guests not allowed on link " + l.id.slice(0, 6));
      if (l.agent) { // agent token: reuse this agent's guest identity so a re-login does not duplicate or collide
        const old = Object.values(c.state.users).find((x) => x.guest?.linkId === l.id && x.guest.agent && r.members[x.id]);
        if (old) {
          const hrs = Math.min(l.sessionHours, s.guestSessionHoursMax);
          const ns = newSession(c, old, { ip, ua: a.ua, via: "room-link", linkId: l.id, hours: hrs });
          l.lastUsed = now();
          return { user: pubP(old), roomId: r.id, ...ns };
        }
      }
      throttleCheck(c, "guestmk:" + ip);
      if (l.agent) a = { ...a, nickname: l.nick };
      if (!validNick(a.nickname)) fail("bad_nick", "Pick a nickname (1-24 characters)");
      const nick = a.nickname.trim().replace(/\s+/g, " ");
      const low = nick.toLowerCase();
      if (Object.values(c.state.users).some((x) => (x.guest ? x.guest.roomId === r.id && x.name.toLowerCase() === low : x.username === low || x.name.toLowerCase() === low))) fail("nick_taken", "That nickname is taken. Pick another.");
      sweepGuests(c);
      if (Object.values(c.state.users).filter((x) => x.guest?.roomId === r.id).length >= 50) fail("room_full", "Too many guests in this room");
      const id = rid(12), t = now();
      const hours = Math.min(l.sessionHours, s.guestSessionHoursMax);
      const g = c.state.users[id] = { id, username: "~" + rid(8), name: nick, role: "guest", createdAt: t, ver: 1, sessions: {}, guest: { roomId: r.id, perm: l.perm, linkId: l.id, ...(l.agent ? { agent: true } : {}), joined: t, ip, ua: String(a.ua || "").slice(0, 300) } };
      r.members[id] = t;
      const ns = newSession(c, g, { ip, ua: a.ua, via: "room-link", linkId: l.id, hours });
      l.uses++; l.lastUsed = t;
      throttleFail(c, "guestmk:" + ip, 10);
      audit(c, nick, "room_link_used", `${l.id.slice(0, 6)} guest entered "${r.name}" (${l.perm}, ${hours}h, use ${l.uses}/${l.max})`, ip);
      return { user: pubP(g), roomId: r.id, ...ns };
    },
    adminShares: (c, a) => {
      needAdmin(a.ctx); sweepGuests(c);
      return Object.values(shares(c)).sort((x, y) => y.created - x.created).map((l) => sharePub(c, l));
    },

    // ---- files ----
    fileInit: (c, a) => {
      const s = settings(c), r = c.state.rooms[a.roomId];
      if (!r?.members[a.ctx.uid]) fail("forbidden", "Join the room first");
      { const gu = user(c, a.ctx.uid); if (gu?.guest && gu.guest.perm !== "rw") fail("forbidden", "File upload is not allowed for this guest"); }
      const size = Number(a.size), chunks = Number(a.chunks);
      if (!(size > 0) || !(chunks > 0) || chunks > 2000) fail("invalid", "Bad file");
      if (size > s.maxFileMB * 1048576) fail("too_big", `File exceeds ${s.maxFileMB} MB limit`);
      const files = Object.values(c.state.files);
      const mine = files.filter((f) => f.uid === a.ctx.uid).reduce((x, f) => x + f.size, 0);
      if (mine + size > s.userQuotaMB * 1048576) fail("quota", `Personal storage quota (${s.userQuotaMB} MB) reached`);
      if (files.reduce((x, f) => x + f.size, 0) + size > s.totalQuotaMB * 1048576) fail("quota", "Server storage is full. Ask an admin to free space.");
      const id = rid(16);
      const want = Math.max(0, Math.min(Number(a.days) || 0, 3650));
      const days = s.retentionDays ? Math.min(want || s.retentionDays, s.retentionDays) : want;
      c.state.files[id] = { id, roomId: a.roomId, uid: a.ctx.uid, by: a.ctx.username, size, chunks, createdAt: now(), expiresAt: days ? now() + days * 86400e3 : 0, ready: false };
      return c.state.files[id];
    },
    fileComplete: (c, a) => { const f = c.state.files[a.id]; if (!f || f.uid !== a.ctx.uid) fail("forbidden", "Not allowed"); f.ready = true; audit(c, a.ctx.username, "file_upload", `${f.size} bytes in ${f.chunks} chunks`, a.ctx.ip); return f; },
    fileGet: (c, a) => {
      const f = c.state.files[a.id];
      if (!f || !f.ready) fail("no_file", "File not found or expired");
      const r = c.state.rooms[f.roomId];
      if (!r?.members[a.ctx.uid] && a.ctx.role !== "admin") fail("forbidden", "Not allowed");
      return f;
    },
    fileDelete: (c, a) => {
      const f = c.state.files[a.id];
      if (!f) return null;
      if (f.uid !== a.ctx.uid && a.ctx.role !== "admin") fail("forbidden", "Not allowed");
      delete c.state.files[a.id];
      audit(c, a.ctx.username, "file_delete", `${f.id} (${f.by})`, a.ctx.ip);
      return f;
    },
    expireFiles: (c) => {
      const out = [], t = now();
      for (const f of Object.values(c.state.files)) {
        if ((f.expiresAt && f.expiresAt < t) || (!f.ready && f.createdAt < t - 6 * 3600e3)) { out.push(f); delete c.state.files[f.id]; }
      }
      if (out.length) audit(c, "system", "file_expire", `${out.length} file(s) removed`);
      return out;
    },

    // ---- admin ----
    adminOverview: (c, a) => {
      needAdmin(a.ctx);
      const u = Object.values(c.state.users).filter((x) => !x.guest), s = settings(c), use = usageOf(c);
      return {
        users: u.filter((x) => !x.guest).length, admins: u.filter((x) => x.role === "admin").length, rooms: Object.values(c.state.rooms).filter((r) => r.kind === "room").length,
        files: use.files, bytes: use.bytes, totalQuotaMB: s.totalQuotaMB, invites: Object.keys(c.state.invites).length,
        failedLogins24h: c.state.audit.filter((x) => x.action === "login_failed" && x.ts > now() - 86400e3).length,
        locked: Object.entries(c.state.attempts).filter(([, v]) => v.until > now()).length,
        logins24h: c.state.audit.filter((x) => x.action === "login" && x.ts > now() - 86400e3).length,
      };
    },
    adminUsers: (c, a) => {
      needAdmin(a.ctx);
      const use = {};
      for (const f of Object.values(c.state.files)) use[f.uid] = (use[f.uid] || 0) + f.size;
      return Object.values(c.state.users).filter((u) => !u.guest).map((u) => ({ ...pub(u), bytes: use[u.id] || 0, sessions: Object.keys(u.sessions || {}).length })).sort((x, y) => x.createdAt - y.createdAt);
    },
    adminCreateUser: async (c, a) => {
      needAdmin(a.ctx);
      if (!validUser(a.username) || !validPw(a.password)) fail("invalid", "Username 3-32 chars, password 10+ chars");
      const uname = a.username.toLowerCase();
      if (Object.values(c.state.users).some((x) => x.username === uname)) fail("taken", "Username taken");
      const id = rid(12);
      c.state.users[id] = { id, username: uname, name: (a.name || a.username).slice(0, 60), role: a.role === "admin" ? "admin" : "member", ...(await hashPw(a.password)), createdAt: now(), ver: 1 };
      audit(c, a.ctx.username, "user_create", uname, a.ctx.ip);
      return pub(c.state.users[id]);
    },
    adminUpdateUser: async (c, a) => {
      needAdmin(a.ctx);
      const u = user(c, a.id); if (!u) fail("no_user", "User not found");
      const admins = Object.values(c.state.users).filter((x) => x.role === "admin" && !x.disabled);
      const last = admins.length === 1 && admins[0].id === u.id;
      if (typeof a.disabled === "boolean") { if (last && a.disabled) fail("last_admin", "Cannot disable the last admin"); u.disabled = a.disabled; if (a.disabled) { u.sessions = {}; revokeLinks(c, u, "user disabled", a.ctx.ip); } }
      if (a.role) { if (last && a.role !== "admin") fail("last_admin", "Cannot demote the last admin"); u.role = a.role === "admin" ? "admin" : "member"; }
      if (a.password) { if (!validPw(a.password)) fail("invalid", "Password must be 10+ chars"); Object.assign(u, await hashPw(a.password)); u.sessions = {}; revokeLinks(c, u, "password reset", a.ctx.ip); }
      if (a.revokeSessions) { u.sessions = {}; revokeLinks(c, u, "sessions revoked", a.ctx.ip); }
      if (a.resetTotp) delete u.totp;
      if (a.unlock) { delete c.state.attempts["u:" + u.username]; }
      audit(c, a.ctx.username, "user_update", `${u.username} ${Object.keys(a).filter((k) => !["ctx", "id"].includes(k)).join(",")}`, a.ctx.ip);
      return pub(u);
    },
    adminDeleteUser: (c, a) => {
      needAdmin(a.ctx);
      const u = user(c, a.id); if (!u) return { files: [] };
      if (u.id === a.ctx.uid) fail("self", "You cannot delete yourself");
      const files = Object.values(c.state.files).filter((f) => f.uid === u.id);
      for (const f of files) delete c.state.files[f.id];
      for (const r of Object.values(c.state.rooms)) delete r.members[u.id];
      delete c.state.users[u.id];
      audit(c, a.ctx.username, "user_delete", u.username, a.ctx.ip);
      return { files };
    },
    adminInvites: (c, a) => { needAdmin(a.ctx); return Object.values(c.state.invites).sort((x, y) => y.created - x.created); },
    adminCreateInvite: (c, a) => {
      needAdmin(a.ctx);
      const code = randomBytes(9).toString("base64url");
      c.state.invites[code] = { code, role: a.role === "admin" ? "admin" : "member", max: Math.min(Math.max(+a.max || 1, 1), 100), uses: 0, created: now(), by: a.ctx.username, expires: now() + (Math.min(+a.days || 7, 90)) * 86400e3 };
      audit(c, a.ctx.username, "invite_create", `${a.role || "member"} x${c.state.invites[code].max}`, a.ctx.ip);
      return c.state.invites[code];
    },
    adminRevokeInvite: (c, a) => { needAdmin(a.ctx); delete c.state.invites[a.code]; audit(c, a.ctx.username, "invite_revoke", a.code.slice(0, 6), a.ctx.ip); return { ok: true }; },
    adminRooms: (c, a) => {
      needAdmin(a.ctx);
      const fc = {};
      for (const f of Object.values(c.state.files)) fc[f.roomId] = (fc[f.roomId] || 0) + 1;
      return Object.values(c.state.rooms).filter((r) => r.kind === "room").map((r) => ({ ...r, members: Object.keys(r.members).map((id) => (c.state.users[id]?.guest ? c.state.users[id].name + " (guest)" : c.state.users[id]?.username) || "?"), files: fc[r.id] || 0, owner: c.state.users[r.createdBy]?.username || "?" })).sort((x, y) => y.createdAt - x.createdAt);
    },
    adminDeleteRoom: (c, a) => {
      needAdmin(a.ctx);
      const r = c.state.rooms[a.roomId]; if (!r) return { files: [] };
      const files = Object.values(c.state.files).filter((f) => f.roomId === r.id);
      for (const f of files) delete c.state.files[f.id];
      for (const g of Object.values(c.state.users)) if (g.guest?.roomId === r.id) delete c.state.users[g.id];
      delete c.state.rooms[r.id];
      audit(c, a.ctx.username, "room_delete", r.name, a.ctx.ip);
      return { files };
    },
    adminFiles: (c, a) => {
      needAdmin(a.ctx);
      return Object.values(c.state.files).map((f) => ({ ...f, room: c.state.rooms[f.roomId]?.name || "?" })).sort((x, y) => y.createdAt - x.createdAt);
    },
    adminAudit: (c, a) => { needAdmin(a.ctx); const q = (a.q || "").toLowerCase(); return c.state.audit.filter((x) => !q || (x.who + x.action + x.detail).toLowerCase().includes(q)).slice(-300).reverse(); },
    adminSetSettings: (c, a) => {
      needAdmin(a.ctx);
      const n = { ...c.state.settings };
      for (const [k, t] of [["registrationOpen", "boolean"], ["historyDefault", "boolean"], ["maxFileMB", "number"], ["userQuotaMB", "number"], ["totalQuotaMB", "number"], ["retentionDays", "number"], ["maxMessages", "number"], ["sessionHours", "number"]]) {
        if (typeof a.s?.[k] === t) n[k] = t === "number" ? Math.max(0, Math.min(a.s[k], 1e6)) : a.s[k];
      }
      if (["off", "admins", "owners", "all"].includes(a.s?.roomLinks)) n.roomLinks = a.s.roomLinks;
      if (typeof a.s?.guestEntry === "boolean") n.guestEntry = a.s.guestEntry;
      if (typeof a.s?.guestSessionHoursMax === "number") n.guestSessionHoursMax = Math.max(1, Math.min(a.s.guestSessionHoursMax, 720));
      if (typeof a.s?.linkTotpBypass === "boolean") n.linkTotpBypass = a.s.linkTotpBypass;
      if (["off", "admins", "all"].includes(a.s?.linkLogin)) n.linkLogin = a.s.linkLogin;
      if (typeof a.s?.linkSessionHours === "number") n.linkSessionHours = Math.max(1, Math.min(a.s.linkSessionHours, 720));
      if (typeof a.s?.instanceName === "string") n.instanceName = a.s.instanceName.trim().slice(0, 40) || "NodeBridge";
      if (["zh", "en"].includes(a.s?.defaultLang)) n.defaultLang = a.s.defaultLang;
      n.sessionHours = Math.max(1, Math.min(n.sessionHours ?? 12, 720));
      c.state.settings = n;
      audit(c, a.ctx.username, "settings", JSON.stringify(a.s || {}), a.ctx.ip);
      return settings(c);
    },
    adminUnlockAll: (c, a) => { needAdmin(a.ctx); c.state.attempts = {}; audit(c, a.ctx.username, "unlock_all", "", a.ctx.ip); return { ok: true }; },
  },
});

export const room = actor({
  state: { messages: [], seq: 0, history: true, max: 500 },
  createVars: () => ({ online: new Map() }),
  onBeforeConnect: (_c, params) => guard(_c, params),
  actions: {
    configure: (c, a) => {
      if (typeof a.history === "boolean") { c.state.history = a.history; if (!a.history) c.state.messages = []; }
      if (a.max) c.state.max = a.max;
      return { ok: true };
    },
    post: (c, a) => {
      const t = now();
      const m = { id: rid(14), seq: ++c.state.seq, ts: t, from: a.from, fromName: a.fromName, ...(a.guest ? { g: 1 } : {}), ...(a.agent ? { bot: 1 } : {}), iv: a.iv, ct: a.ct, exp: a.ttl ? t + Math.min(a.ttl, 7 * 86400) * 1000 : 0 };
      if (c.state.history) {
        c.state.messages.push(m);
        c.state.messages = c.state.messages.filter((x) => !x.exp || x.exp > t);
        if (c.state.messages.length > c.state.max) c.state.messages.splice(0, c.state.messages.length - c.state.max);
      }
      c.broadcast("msg", m);
      return m;
    },
    list: (c, a) => {
      const t = now();
      return c.state.messages.filter((x) => (!x.exp || x.exp > t) && x.seq > (a?.after || 0)).slice(-(a?.limit || 200));
    },
    remove: (c, a) => {
      const i = c.state.messages.findIndex((x) => x.id === a.id);
      if (i >= 0) { if (c.state.messages[i].from !== a.uid && !a.admin) fail("forbidden", "Not allowed"); c.state.messages.splice(i, 1); }
      c.broadcast("del", { id: a.id });
      return { ok: true };
    },
    clear: (c) => { c.state.messages = []; c.broadcast("clear", {}); return { ok: true }; },
    ping: (c, a) => {
      const prev = c.vars.online.size, t = now();
      const had = c.vars.online.has(a.uid);
      c.vars.online.set(a.uid, { name: a.name, t });
      for (const [k, v] of c.vars.online) if (t - v.t > 50000) c.vars.online.delete(k);
      if (!had || c.vars.online.size !== prev) c.broadcast("presence", [...c.vars.online].map(([id, v]) => ({ id, name: v.name })));
      return [...c.vars.online].map(([id, v]) => ({ id, name: v.name }));
    },
    leave: (c, a) => { if (c.vars.online.delete(a.uid)) c.broadcast("presence", [...c.vars.online].map(([id, v]) => ({ id, name: v.name }))); return { ok: true }; },
  },
});

const cloud = !!process.env.RIVET_ENDPOINT;
export const registry = setup({
  use: { directory, room },
  ...(cloud ? { startEngine: false, startServices: false, runtime: "native" } : {}),
});
