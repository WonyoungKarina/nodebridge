import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { createHmac, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join, extname, normalize } from "node:path";
import { createClient } from "rivetkit/client";
import { registry, INTERNAL, SECRET } from "./actors.mjs";
import { presign, deleteObject, s3Config } from "./s3.mjs";

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, "..");
const PUBLIC = join(ROOT, "public");
const PORT = Number(process.env.APP_PORT || process.env.PORT || 8080);
const cloud = !!process.env.RIVET_ENDPOINT;

registry.start();

const client = cloud ? createClient() : createClient("http://localhost:6420");
const P = { params: { k: INTERNAL } };
const dir = client.directory.getOrCreate(["main"], P);
const roomH = (id) => client.room.getOrCreate([id], P);

// ---------- sessions ----------
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sign = (s) => createHmac("sha256", SECRET).update("session:" + s).digest("base64url");
function makeToken(u, hours) {
  const body = b64({ uid: u.id, sid: u.sid, exp: Date.now() + hours * 3600e3 });
  return body + "." + sign(body);
}
function readToken(t) {
  if (!t) return null;
  const [body, sig] = t.split(".");
  if (!body || !sig) return null;
  const want = Buffer.from(sign(body)), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try { const p = JSON.parse(Buffer.from(body, "base64url").toString()); return p.exp > Date.now() ? p : null; } catch { return null; }
}
const cookies = (req) => Object.fromEntries((req.headers.cookie || "").split(/;\s*/).filter(Boolean).map((c) => { const i = c.indexOf("="); return [c.slice(0, i), c.slice(i + 1)]; }));
const sessCache = new Map();
async function getUser(req) {
  const p = readToken(cookies(req).nb_session);
  if (!p) return null;
  if (!p.sid) return null;
  const ck = p.uid + ":" + p.sid;
  const hit = sessCache.get(ck);
  if (hit && Date.now() - hit.at < 10000) return hit.u;
  const u = await dir.session({ uid: p.uid, sid: p.sid, ip: ipOf(req) });
  if (!u) { sessCache.delete(ck); return null; }
  sessCache.set(ck, { at: Date.now(), u });
  return u;
}
const dropCache = (uid) => { for (const k of sessCache.keys()) if (!uid || k.startsWith(uid + ":")) sessCache.delete(k); };
const uaOf = (req) => String(req.headers["user-agent"] || "").slice(0, 300);
const ipOf = (req) => (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "?").split(",")[0].trim();
const secureReq = (req) => (req.headers["x-forwarded-proto"] || "").includes("https");
function setSession(req, res, u) {
  const hours = u.hours || 12;
  res.setHeader("Set-Cookie", `nb_session=${makeToken(u, hours)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.round(hours * 3600)}${secureReq(req) ? "; Secure" : ""}`);
}
const clearSession = (res) => res.setHeader("Set-Cookie", "nb_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");

// ---------- helpers ----------
function send(res, code, obj, headers = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow", ...headers });
  res.end(body);
}
function readBody(req, limit = 400_000) {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on("data", (c) => { n += c.length; if (n > limit) { reject(Object.assign(new Error("too_large"), { code: "too_large" })); req.destroy(); } else chunks.push(c); });
    req.on("end", () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}); } catch { reject(Object.assign(new Error("bad_json"), { code: "bad_json" })); } });
    req.on("error", reject);
  });
}
const E = (code, message, status = 400) => Object.assign(new Error(message || code), { code, status });
const errOut = (e) => ({ code: e.code || e.metadata?.code || "error", message: e.message || "Error", status: e.status || (["forbidden"].includes(e.code) ? 403 : ["locked"].includes(e.code) ? 429 : 400) });

// ---------- API ----------
const GUEST_API = new Set(["me", "logout", "rooms", "rooms/members", "rooms/messages", "rooms/post", "rooms/delete-message", "files/init", "files/complete", "files/get", "files/delete", "ping", "prefs/set", "share/peek", "share/redeem", "status"]);
const need = (u) => { if (!u) throw E("unauthorized", "Please sign in", 401); return u; };
const ctxOf = (u, req) => ({ uid: u.id, username: u.username, role: u.role, sid: u.sid, via: u.via, guest: !!u.guest, ip: ipOf(req) });
const delKeys = (f) => Array.from({ length: f.chunks }, (_, i) => `f/${f.id}/${i}`);
async function purge(files) {
  if (!s3Config()) return;
  for (const f of files) for (const k of delKeys(f)) { try { await deleteObject(k); } catch (e) { console.error("delete failed", k, e.message); } }
}
const members = async (roomId, uid) => {
  const r = await dir.roomInfo({ roomId, uid });
  if (!r || !r.isMember) throw E("forbidden", "You are not a member of this room", 403);
  return r;
};

const api = {
  status: async () => ({ ...(await dir.status()), storage: !!s3Config(), version: "2.5.0" }),
  setup: async (b, u, req, res) => {
    const want = Buffer.from(process.env.SETUP_TOKEN || ""), got = Buffer.from(String(b.setupToken || ""));
    if (!want.length || want.length !== got.length || !timingSafeEqual(want, got)) throw Object.assign(new Error("Invalid setup token"), { code: "forbidden", status: 403 });
    const out = await dir.setup({ username: b.username, password: b.password, name: b.name, ip: ipOf(req), ua: uaOf(req) });
    setSession(req, res, { id: out.id, sid: out.sid, hours: out.hours });
    return { user: out };
  },
  login: async (b, u, req, res) => {
    const r = await dir.login({ username: b.username, password: b.password, code: b.code, ip: ipOf(req), ua: uaOf(req) });
    if (r.needTotp) return r;
    setSession(req, res, { id: r.user.id, sid: r.sid, hours: r.hours });
    return { user: r.user };
  },
  logout: async (b, u, req, res) => {
    const p = readToken(cookies(req).nb_session);
    if (p?.sid) { try { await dir.sessionRevoke({ ctx: { uid: p.uid, sid: p.sid, username: "?", ip: ipOf(req) }, id: p.sid }); } catch {} dropCache(p.uid); }
    clearSession(res); return { ok: true };
  },
  register: async (b, u, req, res) => {
    const out = await dir.register({ invite: b.invite, username: b.username, password: b.password, name: b.name, ip: ipOf(req), ua: uaOf(req) });
    setSession(req, res, { id: out.id, sid: out.sid, hours: out.hours });
    return { user: out };
  },
  me: async (b, u) => ({ user: u ? { id: u.id, username: u.username, name: u.name, role: u.role, totp: u.totp, prefs: u.prefs, via: u.via, guest: u.guest, linkAllowed: u.linkAllowed, linkOptOut: u.linkOptOut, linkTotpBypass: u.linkTotpBypass } : null }),
  password: async (b, u, req) => { await dir.changePassword({ ctx: ctxOf(need(u), req), old: b.old, password: b.password }); dropCache(u.id); return { ok: true }; },
  profile: async (b, u, req) => { const r = await dir.profileUpdate({ ctx: ctxOf(need(u), req), name: b.name }); dropCache(u.id); return { user: { id: r.id, username: r.username, name: r.name, role: r.role, totp: r.totp, prefs: r.prefs } }; },
  "prefs/set": async (b, u, req) => { const prefs = await dir.prefsSet({ ctx: ctxOf(need(u), req), prefs: b.prefs }); dropCache(u.id); return { prefs }; },
  sessions: async (b, u, req) => ({ sessions: await dir.sessionsList({ ctx: ctxOf(need(u), req) }) }),
  "sessions/revoke": async (b, u, req) => { const r = await dir.sessionRevoke({ ctx: ctxOf(need(u), req), id: String(b.id) }); dropCache(u.id); dropStreams(u.id, b.id === "others" ? "others:" + u.sid : b.id); return r; },
  "link/create": async (b, u, req) => dir.linkCreate({ ctx: ctxOf(need(u), req), ...pick(b, "ttl", "sessionHours", "allow", "skipTotp", "password") }),
  "link/list": async (b, u, req) => dir.linkList({ ctx: ctxOf(need(u), req) }),
  "link/revoke": async (b, u, req) => dir.linkRevoke({ ctx: ctxOf(need(u), req), id: String(b.id) }),
  "link/pref": async (b, u, req) => { const r = await dir.linkPref({ ctx: ctxOf(need(u), req), enabled: !!b.enabled }); dropCache(u.id); return r; },
  "link/redeem": async (b, u, req, res) => {
    const r = await dir.linkRedeem({ token: b.token, code: b.code, ip: ipOf(req), ua: uaOf(req) });
    if (r.needTotp) return r;
    setSession(req, res, { id: r.user.id, sid: r.sid, hours: r.hours });
    return { user: { id: r.user.id, username: r.user.username, name: r.user.name, role: r.user.role, totp: r.user.totp, prefs: r.user.prefs, via: "link" } };
  },
  export: async (b, u, req) => dir.exportMe({ ctx: ctxOf(need(u), req) }),
  "totp/begin": async (b, u, req) => dir.totpBegin({ ctx: ctxOf(need(u), req) }),
  "totp/enable": async (b, u, req) => { const r = await dir.totpEnable({ ctx: ctxOf(need(u), req), code: b.code }); dropCache(u.id); return r; },
  "totp/disable": async (b, u, req) => { const r = await dir.totpDisable({ ctx: ctxOf(need(u), req), password: b.password }); dropCache(u.id); return r; },

  rooms: async (b, u, req) => { const c = ctxOf(need(u), req); if (!u.guest) await dir.ensureSelf({ ctx: c }); return { rooms: await dir.roomsFor({ ctx: c }) }; },
  "rooms/create": async (b, u, req) => {
    const r = await dir.createRoom({ ctx: ctxOf(need(u), req), name: b.name, history: b.history });
    await roomH(r.id).configure({ history: r.history, max: (await dir.getSettings()).maxMessages });
    return { room: r };
  },
  "rooms/join": async (b, u, req) => ({ room: await dir.joinRoom({ ctx: ctxOf(need(u), req), roomId: String(b.roomId) }) }),
  "rooms/leave": async (b, u, req) => dir.leaveRoom({ ctx: ctxOf(need(u), req), roomId: b.roomId }),
  "rooms/update": async (b, u, req) => {
    const r = await dir.renameRoom({ ctx: ctxOf(need(u), req), roomId: b.roomId, name: b.name, history: b.history });
    if (typeof b.history === "boolean") await roomH(r.id).configure({ history: b.history });
    return { room: r };
  },
  "rooms/members": async (b, u, req) => { await members(b.roomId, need(u).id); return { members: await dir.roomPeople({ ctx: ctxOf(u, req), roomId: b.roomId }) }; },
  "rooms/kick": async (b, u, req) => { const r = await dir.roomKick({ ctx: ctxOf(need(u), req), roomId: String(b.roomId), uid: String(b.uid), ban: !!b.ban }); dropCache(b.uid); dropStreams(b.uid); return r; },
  "share/create": async (b, u, req) => dir.shareCreate({ ctx: ctxOf(need(u), req), ...pick(b, "roomId", "ttl", "max", "perm", "guest", "sessionHours", "agent", "nick") }),
  "share/list": async (b, u, req) => ({ links: await dir.shareList({ ctx: ctxOf(need(u), req), roomId: String(b.roomId) }) }),
  "share/revoke": async (b, u, req) => { const r = await dir.shareRevoke({ ctx: ctxOf(need(u), req), id: String(b.id), kickGuests: !!b.kickGuests }); for (const g of r.kicked) { dropCache(g); dropStreams(g); } return r; },
  "share/peek": async (b, u, req) => dir.sharePeek({ token: b.token, ip: ipOf(req) }),
  "share/redeem": async (b, u, req, res) => {
    const r = await dir.shareRedeem({ token: b.token, nickname: b.nickname, ip: ipOf(req), ua: uaOf(req), ctx: u ? ctxOf(u, req) : undefined });
    if (r.joined) return r;
    setSession(req, res, { id: r.user.id, sid: r.sid, hours: r.hours });
    return { roomId: r.roomId, user: { id: r.user.id, username: r.user.username, name: r.user.name, role: r.user.role, guest: r.user.guest, prefs: r.user.prefs, via: "room-link" } };
  },
  "admin/shares": async (b, u, req) => ({ shares: await dir.adminShares({ ctx: ctxOf(need(u), req) }) }),
  "rooms/messages": async (b, u) => {
    await members(b.roomId, need(u).id);
    return { messages: await roomH(b.roomId).list({ after: b.after || 0, limit: 300 }) };
  },
  "rooms/post": async (b, u) => {
    need(u); await members(b.roomId, u.id);
    if (typeof b.ct !== "string" || typeof b.iv !== "string" || b.ct.length > 300_000) throw E("invalid", "Bad message");
    if (u.guest && u.guest.perm === "ro") throw E("forbidden", "This link is read-only", 403);
    return { message: await roomH(b.roomId).post({ from: u.id, fromName: u.guest ? u.name : u.username, guest: !!u.guest, agent: !!u.guest?.agent, iv: b.iv, ct: b.ct, ttl: b.ttl || 0 }) };
  },
  "rooms/delete-message": async (b, u) => { await members(b.roomId, need(u).id); return roomH(b.roomId).remove({ id: b.id, uid: u.id, admin: u.role === "admin" }); },
  "rooms/clear": async (b, u, req) => {
    const r = await members(b.roomId, need(u).id);
    if (r.createdBy !== u.id && u.role !== "admin") throw E("forbidden", "Only the room owner can clear it", 403);
    return roomH(b.roomId).clear();
  },

  "files/init": async (b, u, req) => {
    if (!s3Config()) throw E("no_storage", "File storage is not configured");
    const f = await dir.fileInit({ ctx: ctxOf(need(u), req), roomId: b.roomId, size: b.size, chunks: b.chunks, days: b.days });
    const urls = Array.from({ length: f.chunks }, (_, i) => presign("PUT", `f/${f.id}/${i}`, 3600));
    return { id: f.id, urls };
  },
  "files/complete": async (b, u, req) => ({ file: await dir.fileComplete({ ctx: ctxOf(need(u), req), id: b.id }) }),
  "files/get": async (b, u, req) => {
    const f = await dir.fileGet({ ctx: ctxOf(need(u), req), id: String(b.id) });
    return { id: f.id, chunks: f.chunks, size: f.size, urls: Array.from({ length: f.chunks }, (_, i) => presign("GET", `f/${f.id}/${i}`, 1800)) };
  },
  "files/delete": async (b, u, req) => { const f = await dir.fileDelete({ ctx: ctxOf(need(u), req), id: b.id }); if (f) await purge([f]); return { ok: true }; },

  ping: async (b, u) => { need(u); await members(b.roomId, u.id); return { online: await roomH(b.roomId).ping({ uid: u.id, name: u.guest ? u.name : u.username }) }; },

  // admin
  "admin/overview": async (b, u, req) => ({ ...(await dir.adminOverview({ ctx: ctxOf(need(u), req) })), storage: !!s3Config(), settings: await dir.getSettings() }),
  "admin/users": async (b, u, req) => ({ users: await dir.adminUsers({ ctx: ctxOf(need(u), req) }) }),
  "admin/user/create": async (b, u, req) => ({ user: await dir.adminCreateUser({ ctx: ctxOf(need(u), req), ...pick(b, "username", "password", "name", "role") }) }),
  "admin/user/update": async (b, u, req) => { const r = await dir.adminUpdateUser({ ctx: ctxOf(need(u), req), ...pick(b, "id", "disabled", "role", "password", "resetTotp", "unlock", "revokeSessions") }); dropCache(b.id); if (b.disabled || b.revokeSessions || b.password) dropStreams(b.id); return { user: r }; },
  "admin/user/delete": async (b, u, req) => { const r = await dir.adminDeleteUser({ ctx: ctxOf(need(u), req), id: b.id }); await purge(r.files); dropCache(b.id); return { ok: true }; },
  "admin/invites": async (b, u, req) => ({ invites: await dir.adminInvites({ ctx: ctxOf(need(u), req) }) }),
  "admin/invite/create": async (b, u, req) => ({ invite: await dir.adminCreateInvite({ ctx: ctxOf(need(u), req), ...pick(b, "role", "max", "days") }) }),
  "admin/invite/revoke": async (b, u, req) => dir.adminRevokeInvite({ ctx: ctxOf(need(u), req), code: b.code }),
  "admin/rooms": async (b, u, req) => ({ rooms: await dir.adminRooms({ ctx: ctxOf(need(u), req) }) }),
  "admin/room/delete": async (b, u, req) => { const r = await dir.adminDeleteRoom({ ctx: ctxOf(need(u), req), roomId: b.roomId }); await purge(r.files); try { await roomH(b.roomId).clear(); } catch {} return { ok: true }; },
  "admin/room/clear": async (b, u, req) => { ctxOf(need(u), req); if (u.role !== "admin") throw E("forbidden", "Admin only", 403); return roomH(b.roomId).clear(); },
  "admin/files": async (b, u, req) => ({ files: await dir.adminFiles({ ctx: ctxOf(need(u), req) }) }),
  "admin/file/delete": async (b, u, req) => { const f = await dir.fileDelete({ ctx: ctxOf(need(u), req), id: b.id }); if (f) await purge([f]); return { ok: true }; },
  "admin/audit": async (b, u, req) => ({ audit: await dir.adminAudit({ ctx: ctxOf(need(u), req), q: b.q }) }),
  "admin/settings": async (b, u, req) => ({ settings: await dir.adminSetSettings({ ctx: ctxOf(need(u), req), s: b.settings }) }),
  "admin/sessions": async (b, u, req) => ({ users: await dir.adminSessions({ ctx: ctxOf(need(u), req) }) }),
  "admin/session/kick": async (b, u, req) => { const r = await dir.adminKick({ ctx: ctxOf(need(u), req), uid: String(b.uid), sid: b.sid ? String(b.sid) : undefined }); dropCache(b.uid); dropStreams(b.uid, b.sid); return r; },
  "admin/link/revoke": async (b, u, req) => dir.adminRevokeLink({ ctx: ctxOf(need(u), req), uid: String(b.uid), id: String(b.id) }),
  "admin/unlock": async (b, u, req) => dir.adminUnlockAll({ ctx: ctxOf(need(u), req) }),
};
function pick(o, ...ks) { const r = {}; for (const k of ks) if (o[k] !== undefined) r[k] = o[k]; return r; }

// ---------- realtime (SSE) ----------
const streams = new Map(); // roomId -> { conn, clients:Set<res> }
async function subscribe(roomId, res) {
  let s = streams.get(roomId);
  if (!s) {
    s = { clients: new Set(), conn: null };
    streams.set(roomId, s);
    const conn = roomH(roomId).connect();
    s.conn = conn;
    for (const ev of ["msg", "del", "clear", "presence"]) conn.on(ev, (d) => { for (const r of s.clients) r.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`); });
  }
  s.clients.add(res);
}
async function unsubscribe(roomId, res) {
  const s = streams.get(roomId);
  if (!s) return;
  s.clients.delete(res);
  if (!s.clients.size) { streams.delete(roomId); try { await s.conn.dispose(); } catch {} }
}
const live = new Set(); // { res, uid, sid }
function dropStreams(uid, sid) {
  for (const l of [...live]) {
    if (l.uid !== uid) continue;
    if (sid && sid.startsWith("others:") ? l.sid === sid.slice(7) : sid && l.sid !== sid) continue;
    try { l.res.write("event: kicked\ndata: {}\n\n"); l.res.end(); } catch {}
    live.delete(l);
  }
}
async function handleStream(req, res, url) {
  const u = await getUser(req);
  if (!u) return send(res, 401, { code: "unauthorized", message: "Please sign in" });
  const roomId = url.searchParams.get("room") || "";
  try { await members(roomId, u.id); } catch (e) { const o = errOut(e); return send(res, o.status, o); }
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive", "x-accel-buffering": "no" });
  res.write("retry: 2000\n\n");
  await subscribe(roomId, res);
  const me = { res, uid: u.id, sid: u.sid }; live.add(me);
  const h = roomH(roomId);
  const ping = () => h.ping({ uid: u.id, name: u.guest ? u.name : u.username }).catch(() => {});
  ping();
  const t1 = setInterval(async () => { if (!(await getUser(req))) { dropStreams(u.id, u.sid); return; } res.write(": hb\n\n"); }, 20000);
  const t2 = setInterval(ping, 20000);
  req.on("close", () => { live.delete(me); clearInterval(t1); clearInterval(t2); unsubscribe(roomId, res); h.leave({ uid: u.id }).catch(() => {}); });
}

// ---------- static ----------
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".ps1": "text/plain; charset=utf-8" };
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self' https://s3.filebase.com; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
const SEC = { "x-robots-tag": "noindex, nofollow, noarchive", "content-security-policy": CSP, "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "x-frame-options": "DENY", "permissions-policy": "camera=(), microphone=(), geolocation=()" };
async function serveStatic(req, res, url) {
  let p = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  let file = p === "/" ? "/index.html" : p;
  let full = join(PUBLIC, file);
  if (!full.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  let st = await stat(full).catch(() => null);
  if (!st || st.isDirectory()) {
    if (extname(file)) { res.writeHead(404, SEC); return res.end("Not found"); }
    full = join(PUBLIC, "index.html"); st = await stat(full).catch(() => null);
    if (!st) { res.writeHead(404); return res.end("Not built"); }
  }
  const ext = extname(full);
  const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
  const cc = ext === ".woff2" ? "public, max-age=31536000, immutable" : "no-cache";
  if (req.headers["if-none-match"] === etag) { res.writeHead(304, { ...SEC, etag, "cache-control": cc }); return res.end(); }
  const data = await readFile(full);
  res.writeHead(200, { ...SEC, etag, "content-type": MIME[ext] || "application/octet-stream", "cache-control": cc });
  res.end(data);
}

// ---------- agent downloads (CLI + guides): NOT public. Need a signed-in session or an agent token ----------
const AGENT_FILES = { "nba.mjs": "nodebridge-agent.mjs", "guide.md": "guide.md", "AGENTS.snippet.md": "AGENTS.snippet.md", "SKILL.md": "SKILL.md" };
async function serveAgent(req, res, url) {
  const name = url.pathname.slice("/agent/".length);
  const H = { ...SEC, "cache-control": "no-store" };
  const file = AGENT_FILES[name];
  const deny = () => { res.writeHead(401, { ...H, "content-type": "text/plain" }); res.end("Unauthorized"); };
  if (!file) { res.writeHead(404, H); return res.end("Not found"); }
  let ok = false;
  const user = await getUser(req).catch(() => null);
  if (user && !user.guest) ok = true;
  if (!ok) {
    const m = /^Bearer\s+([A-Za-z0-9_-]{43})$/.exec(String(req.headers.authorization || ""));
    if (m) { try { const pk = await dir.sharePeek({ token: m[1], ip: ipOf(req) }); ok = !!pk.agent; } catch {} }
  }
  if (!ok) return deny();
  const data = await readFile(join(ROOT, "agent", file));
  res.writeHead(200, { ...H, "content-type": name.endsWith(".md") ? "text/markdown; charset=utf-8" : "text/javascript; charset=utf-8" });
  res.end(data);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    if (url.pathname === "/robots.txt") { res.writeHead(200, { "content-type": "text/plain", "x-robots-tag": "noindex, nofollow" }); return res.end("User-agent: *\nDisallow: /\n"); }
    if (url.pathname.startsWith("/agent/") && (req.method === "GET" || req.method === "HEAD")) return await serveAgent(req, res, url);
    if (url.pathname === "/healthz") { res.writeHead(200); return res.end("ok"); }
    if (url.pathname === "/api/stream" && req.method === "GET") return await handleStream(req, res, url);
    if (url.pathname.startsWith("/api/")) {
      if (req.method !== "POST") return send(res, 405, { code: "method", message: "POST only" });
      const origin = req.headers.origin;
      if (origin && new URL(origin).host !== req.headers.host) return send(res, 403, { code: "forbidden", message: "Bad origin" });
      const name = url.pathname.slice(5);
      const fn = api[name];
      if (!fn) return send(res, 404, { code: "not_found", message: "Unknown endpoint" });
      const body = await readBody(req);
      const user = ["status", "login", "register", "setup", "logout", "link/redeem"].includes(name) ? null : await getUser(req);
      if (user?.guest && !GUEST_API.has(name)) throw E("forbidden", "Not available for guests", 403);
      const out = await fn(body, user, req, res);
      return send(res, 200, out ?? {}, res.getHeader("Set-Cookie") ? { "set-cookie": res.getHeader("Set-Cookie") } : {});
    }
    return await serveStatic(req, res, url);
  } catch (e) {
    const o = errOut(e);
    if (o.status >= 500 || o.code === "error") console.error(req.method, url.pathname, e?.code, e?.message);
    if (!res.headersSent) send(res, o.status, { code: o.code, message: o.message }, res.getHeader("Set-Cookie") ? { "set-cookie": res.getHeader("Set-Cookie") } : {});
    else res.end();
  }
});
server.keepAliveTimeout = 65000;
server.listen(PORT, () => console.log("NodeBridge listening on", PORT, cloud ? "(cloud)" : "(local)"));

// file retention sweep
setInterval(async () => {
  try { await dir.sweepLinks(); const old = await dir.expireFiles(); if (old.length) await purge(old); } catch (e) { console.error("sweep", e.message); }
}, 15 * 60 * 1000);
