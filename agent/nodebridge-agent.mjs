#!/usr/bin/env node
// NodeBridge agent CLI. One file, zero dependencies, Node 18+.
// Lets an AI coding agent (Codex CLI, Claude Code, ...) talk to a human through an
// end-to-end encrypted NodeBridge room, fully non-interactively.
//
// Setup once:   NB_AGENT_TOKEN='nba1....' node nba.mjs join        (or: node nba.mjs join 'nba1....')
// Then:         send | inbox | wait | ask | get | status | whoami | leave | guide
// Exit codes:   0 ok | 1 error | 2 timeout (wait/ask) | 3 token revoked/expired/not joined | 4 bad usage/config
// Add --json to any command for machine-readable output on stdout. Errors go to stderr (JSON when --json).
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync, openSync, readSync, closeSync, chmodSync, unlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join, basename, resolve } from "node:path";
import { createHash } from "node:crypto";

const VERSION = "1.0.0";
const { subtle } = globalThis.crypto;
const HOME = process.env.NB_HOME || join(homedir(), ".nodebridge-agent");
const te = new TextEncoder(), td = new TextDecoder();
const b64e = (b) => Buffer.from(b).toString("base64url");
const b64d = (s) => new Uint8Array(Buffer.from(s, "base64url"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- args ----
const BOOL = new Set(["json", "code", "peek", "all", "quiet", "history", "force"]);
function parse(args) {
  const f = {}, rest = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--") { rest.push(...args.slice(i + 1)); break; }
    if (a.startsWith("--") && a.length > 2) {
      const [k, v] = a.slice(2).split(/=(.*)/s);
      if (v !== undefined) f[k] = v; else if (BOOL.has(k)) f[k] = true; else f[k] = args[++i] ?? "";
    } else rest.push(a);
  }
  return { f, rest };
}
const [cmd, ...argv] = process.argv.slice(2);
const { f, rest } = parse(argv);
const J = !!f.json;
class Fail extends Error { constructor(msg, code = 1, kind = "error") { super(msg); this.exit = code; this.kind = kind; } }
const out = (obj, text) => { if (J) process.stdout.write(JSON.stringify(obj) + "\n"); else process.stdout.write((text ?? JSON.stringify(obj, null, 2)) + "\n"); };
const info = (m) => { if (!f.quiet) process.stderr.write(m + "\n"); };

// ---- token / config ----
function decodeToken(s) {
  s = String(s || "").trim();
  if (s.startsWith("nba1.")) {
    try { const o = JSON.parse(td.decode(b64d(s.slice(5)))); if (o.u && o.t && o.k) return { url: String(o.u).replace(/\/$/, ""), token: o.t, key: o.k, name: o.n || "" }; } catch {}
    throw new Fail("invalid agent token (corrupted or truncated)", 4, "bad_token");
  }
  const m = s.match(/^(https?:\/\/[^#\s]+?)\/?#\/s\/([A-Za-z0-9_-]{43})\/([\w-]{40,50})/); // plain room share link
  if (m) return { url: m[1].replace(/\/$/, ""), token: m[2], key: m[3], name: "" };
  throw new Fail("not an agent token or room share link", 4, "bad_token");
}
const tokenId = (t) => createHash("sha256").update("nba:" + t.token).digest("hex").slice(0, 12);
function ensureHome() { mkdirSync(HOME, { recursive: true, mode: 0o700 }); try { chmodSync(HOME, 0o700); } catch {} }
const writePrivate = (p, data) => { writeFileSync(p, data, { mode: 0o600 }); try { chmodSync(p, 0o600); } catch {} };
const CONF = join(HOME, "agent.json");
function loadConf() {
  const env = process.env.NB_AGENT_TOKEN || process.env.NB_ROOM_LINK;
  let raw = env, nameCfg = "";
  if (!raw && process.env.NB_URL && process.env.NB_TOKEN && process.env.NB_KEY) raw = `${process.env.NB_URL.replace(/\/$/, "")}/#/s/${process.env.NB_TOKEN}/${process.env.NB_KEY}`;
  if (!raw && existsSync(CONF)) { try { const c = JSON.parse(readFileSync(CONF, "utf8")); raw = c.token; nameCfg = c.name || ""; } catch {} }
  if (!raw) throw new Fail("no agent token. Set NB_AGENT_TOKEN or run: nba join '<token>'", 4, "no_config");
  const t = decodeToken(raw);
  t.name = process.env.NB_NAME || nameCfg || t.name || "Agent";
  return t;
}

// ---- state (session cookie, cursor) ----
let C, ST, STF;
function loadState() {
  C = loadConf(); ensureHome();
  STF = join(HOME, `state-${tokenId(C)}.json`);
  ST = existsSync(STF) ? (() => { try { return JSON.parse(readFileSync(STF, "utf8")); } catch { return {}; } })() : {};
  ST.cursor ??= null;
}
const saveState = () => writePrivate(STF, JSON.stringify(ST));

// ---- http ----
async function raw(name, body, { cookie = true } = {}) {
  let r;
  try {
    r = await fetch(C.url + "/api/" + name, { method: "POST", headers: { "content-type": "application/json", "user-agent": "nodebridge-agent/" + VERSION, ...(cookie && ST.cookie ? { cookie: ST.cookie } : {}) }, body: JSON.stringify(body || {}) });
  } catch (e) { throw new Fail("cannot reach " + C.url + " (" + (e.cause?.code || e.message) + ")", 1, "network"); }
  const sc = r.headers.getSetCookie?.().find((c) => c.startsWith("nb_session="));
  if (sc) { ST.cookie = sc.split(";")[0]; saveState(); }
  const j = await r.json().catch(() => ({}));
  return { r, j };
}
async function login() {
  let pk;
  try { pk = await raw("share/peek", { token: C.token }, { cookie: false }); } catch (e) { throw e; }
  if (!pk.r.ok) throw new Fail("token is revoked, expired or invalid. Ask the user for a new agent token.", 3, "revoked");
  ST.cookie = ""; 
  const { r, j } = await raw("share/redeem", { token: C.token, nickname: C.name }, { cookie: false });
  if (!r.ok) {
    if (j.code === "bad_link") throw new Fail("token is revoked, expired or invalid. Ask the user for a new agent token.", 3, "revoked");
    if (j.code === "nick_taken") throw new Fail("the name '" + C.name + "' is already taken in that room. Set NB_NAME to something else.", 4, "nick_taken");
    throw new Fail(j.message || "join failed (" + r.status + ")", 1, j.code || "error");
  }
  ST.roomId = j.roomId; ST.uid = j.user.id; ST.name = j.user.name; ST.perm = j.user.guest?.perm || "rw";
  saveState();
}
async function api(name, body) {
  if (!ST.cookie) await login();
  let { r, j } = await raw(name, body);
  if (r.status === 401) { await login(); ({ r, j } = await raw(name, body)); } // session expired or cleared: sign in again with the token
  if (!r.ok) {
    if (r.status === 403 && j.code === "forbidden" && /member|guest/i.test(j.message || "")) { // kicked: try to come back; revoked tokens fail with exit 3
      await login(); ({ r, j } = await raw(name, body));
    }
    if (!r.ok) throw new Fail(j.message || "request failed (" + r.status + ")", r.status === 401 ? 3 : 1, j.code || "error");
  }
  return j;
}
const roomId = async () => { if (!ST.roomId || !ST.cookie) await login(); return ST.roomId; };

// ---- crypto (same format as the web app) ----
const KEY = () => subtle.importKey("raw", b64d(C.key), "AES-GCM", false, ["encrypt", "decrypt"]);
async function encJ(o) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await subtle.encrypt({ name: "AES-GCM", iv }, await KEY(), te.encode(JSON.stringify(o))); return { iv: b64e(iv), ct: b64e(new Uint8Array(ct)) }; }
async function decJ(m) { return JSON.parse(td.decode(await subtle.decrypt({ name: "AES-GCM", iv: b64d(m.iv) }, await KEY(), b64d(m.ct)))); }

// ---- messages ----
const fmt = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : n > 1024 ? (n / 1024).toFixed(1) + " KB" : n + " B");
async function shape(m) {
  const o = { id: m.id, seq: m.seq, ts: new Date(m.ts).toISOString(), from: m.fromName, self: m.from === ST.uid, agent: !!m.bot };
  try {
    const p = await decJ(m);
    if (p.t === "text") Object.assign(o, { type: "text", text: p.text });
    else if (p.t === "code") Object.assign(o, { type: "code", text: p.code, lang: p.lang || "" });
    else if (p.t === "file") Object.assign(o, { type: "file", text: "", file: { name: p.name, size: p.size, id: p.fid, mime: p.mime || "" } });
    else Object.assign(o, { type: "unknown", text: "" });
  } catch { Object.assign(o, { type: "undecryptable", text: "" }); }
  return o;
}
const line = (o) => {
  const t = new Date(o.ts).toLocaleString();
  const body = o.type === "file" ? `[file] ${o.file.name} (${fmt(o.file.size)})` : o.type === "code" ? "[code]\n" + o.text : o.type === "undecryptable" ? "(cannot decrypt: wrong room key?)" : o.text;
  return `[${t}] ${o.from}${o.agent ? " (agent)" : ""}: ${body}`;
};
async function fetchAfter(seq) { const { messages } = await api("rooms/messages", { roomId: await roomId(), after: seq || 0 }); return messages; }
async function ensureCursor() { // first run: start from "now" so old history is not replayed
  if (ST.cursor == null) { const all = await fetchAfter(0); ST.cursor = all.length ? Math.max(...all.map((m) => m.seq)) : 0; saveState(); }
}
async function unread() { await ensureCursor(); const ms = await fetchAfter(ST.cursor); const sh = []; for (const m of ms) sh.push(await shape(m)); return sh; }
const others = (arr) => arr.filter((o) => !o.self);
function advance(arr) { if (arr.length) { ST.cursor = Math.max(ST.cursor || 0, ...arr.map((o) => o.seq)); saveState(); } }
const printMsgs = (arr) => out({ ok: true, count: arr.length, messages: arr }, arr.length ? arr.map(line).join("\n") : "(no new messages)");

async function readStdin() { const c = []; for await (const d of process.stdin) c.push(d); return Buffer.concat(c).toString("utf8"); }
const MIME = { txt: "text/plain", md: "text/markdown", json: "application/json", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", pdf: "application/pdf", zip: "application/zip", log: "text/plain", csv: "text/csv", html: "text/html", patch: "text/x-diff", diff: "text/x-diff" };
const CH = 8 * 1024 * 1024;
async function postPayload(p, ttl) { const e = await encJ(p); const { message } = await api("rooms/post", { roomId: await roomId(), ...e, ttl: ttl || 0 }); return message; }
async function uploadFile(path) {
  if (!existsSync(path) || !statSync(path).isFile()) throw new Fail("file not found: " + path, 4, "no_file");
  const size = statSync(path).size, chunks = Math.max(1, Math.ceil(size / CH));
  const fk = await subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const rawk = b64e(new Uint8Array(await subtle.exportKey("raw", fk)));
  const init = await api("files/init", { roomId: await roomId(), size: size + chunks * 28, chunks });
  const fd = openSync(path, "r");
  try {
    for (let i = 0; i < chunks; i++) {
      const buf = Buffer.alloc(Math.min(CH, size - i * CH)); readSync(fd, buf, 0, buf.length, i * CH);
      const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv }, fk, buf));
      const o = new Uint8Array(12 + ct.length); o.set(iv); o.set(ct, 12);
      const res = await fetch(init.urls[i], { method: "PUT", body: o }); if (!res.ok) throw new Fail("upload failed: HTTP " + res.status, 1, "upload");
    }
  } finally { closeSync(fd); }
  await api("files/complete", { id: init.id });
  const name = basename(path), ext = name.split(".").pop().toLowerCase();
  return postPayload({ t: "file", fid: init.id, name, mime: MIME[ext] || "application/octet-stream", size, chunks, fk: rawk });
}
async function doSend() {
  let text = rest.join(" ");
  if (!text && !f.file && !process.stdin.isTTY) text = (await readStdin()).replace(/\r?\n$/, "");
  if (!text && !f.file) throw new Fail('nothing to send. Usage: send "text" [--code --lang js] [--file path]', 4, "usage");
  const sent = [];
  if (f.file) for (const p of String(f.file).split(",").filter(Boolean)) { const m = await uploadFile(resolve(p)); sent.push(await shape(m)); }
  if (text) { const m = await postPayload(f.code ? { t: "code", code: text, lang: typeof f.lang === "string" ? f.lang : "auto", title: "" } : { t: "text", text }, +f.ttl); sent.push(await shape(m)); }
  return sent;
}
async function waitFor(afterSeq, timeoutSec, pickAll) {
  const end = Date.now() + timeoutSec * 1000;
  for (;;) {
    const arr = others(await Promise.all((await fetchAfter(afterSeq)).map(shape)));
    if (arr.length) return arr;
    if (Date.now() >= end) return null;
    await sleep(Math.min(2500, Math.max(200, end - Date.now())));
  }
}
const timeoutOf = (d) => { const v = f.timeout === undefined ? d : Number(f.timeout); if (!Number.isFinite(v) || v < 0) throw new Fail("--timeout must be seconds", 4, "usage"); return v; };

const cmds = {
  async join() {
    const tokenArg = rest[0];
    if (tokenArg) { decodeToken(tokenArg); ensureHome(); writePrivate(CONF, JSON.stringify({ token: tokenArg.trim(), name: process.env.NB_NAME || f.name || "" })); delete process.env.NB_AGENT_TOKEN; delete process.env.NB_ROOM_LINK; }
    loadState(); ST.cookie = ""; ST.cursor = f.history ? 0 : null; await login(); await ensureCursor();
    const { rooms } = await api("rooms"); const room = rooms.find((r) => r.id === ST.roomId);
    out({ ok: true, room: room?.name || ST.roomId, name: ST.name, perm: ST.perm, server: C.url }, `Joined room "${room?.name || ST.roomId}" as "${ST.name}" (${ST.perm}). State: ${HOME}`);
  },
  async send() { loadState(); const sent = await doSend(); out({ ok: true, sent }, sent.map((o) => "sent " + (o.type === "file" ? "file " + o.file.name : o.type)).join("\n")); },
  async inbox() {
    loadState(); const all = await unread(); const arr = others(all);
    if (!f.peek) advance(all); // mark everything seen (incl. own messages) as read
    printMsgs(arr);
  },
  async poll() { return cmds.inbox(); },
  async wait() {
    loadState(); await ensureCursor(); const to = timeoutOf(300);
    const arr = await waitFor(ST.cursor, to);
    if (!arr) { out({ ok: false, timeout: true, messages: [] }, `timeout: no new message in ${to}s`); process.exitCode = 2; return; }
    if (!f.peek) advance(arr);
    printMsgs(arr);
  },
  async ask() {
    loadState(); await ensureCursor(); const to = timeoutOf(600);
    const before = others(await unread());
    const sent = await doSend(); const mySeq = Math.max(...sent.map((o) => o.seq));
    info(`question sent. waiting up to ${to}s for a reply...`);
    const arr = await waitFor(mySeq, to);
    if (!arr) { out({ ok: false, timeout: true, sent, messages: [] }, `timeout: no reply in ${to}s (question was sent; use "wait" or "inbox" later)`); process.exitCode = 2; return; }
    advance([...before, ...arr, ...sent]);
    out({ ok: true, reply: arr, earlier_unread: before, messages: arr }, (before.length ? before.map(line).join("\n") + "\n" : "") + arr.map(line).join("\n"));
  },
  async get() {
    loadState(); const sel = rest[0] || "last"; const all = await Promise.all((await fetchAfter(0)).map(shape)); const files = all.filter((o) => o.type === "file");
    const target = sel === "last" ? files.at(-1) : files.find((o) => o.file.name === sel || o.file.id === sel || o.id === sel);
    if (!target) throw new Fail("file not found: " + sel, 1, "no_file");
    const raws = (await fetchAfter(0)).find((m) => m.id === target.id); const p = await decJ(raws);
    const g = await api("files/get", { id: p.fid }); const fk = await subtle.importKey("raw", b64d(p.fk), "AES-GCM", false, ["decrypt"]); const parts = [];
    for (let i = 0; i < g.chunks; i++) { const res = await fetch(g.urls[i]); if (!res.ok) throw new Fail("download failed: HTTP " + res.status, 1, "download"); const u = new Uint8Array(await res.arrayBuffer()); parts.push(Buffer.from(await subtle.decrypt({ name: "AES-GCM", iv: u.subarray(0, 12) }, fk, u.subarray(12)))); }
    const dir = resolve(f.out || "."); mkdirSync(dir, { recursive: true }); const dest = join(dir, basename(p.name).replace(/[\\/:*?"<>|]/g, "_")); writeFileSync(dest, Buffer.concat(parts));
    out({ ok: true, path: dest, name: p.name, size: p.size }, "saved " + dest);
  },
  async status() {
    loadState(); let reachable = false, session = false, room = null, unreadN = null, err = null;
    try { const s = await raw("status", {}, { cookie: false }); reachable = s.r.ok; } catch (e) { err = e.message; }
    if (reachable) { try { const { rooms } = await api("rooms"); session = true; room = rooms.find((r) => r.id === ST.roomId)?.name || rooms[0]?.name || null; unreadN = others(await unread()).length; } catch (e) { err = e.message; process.exitCode = e.exit || 1; } }
    out({ ok: reachable && session, server: C.url, reachable, session, room, name: ST.name || C.name, unread: unreadN, cursor: ST.cursor, error: err }, `server: ${C.url} (${reachable ? "reachable" : "unreachable"})\nsession: ${session ? "ok" : "none"}\nroom: ${room || "-"}\nunread: ${unreadN ?? "-"}${err ? "\nerror: " + err : ""}`);
    if (!reachable && !process.exitCode) process.exitCode = 1;
  },
  async whoami() {
    loadState(); const pk = await raw("share/peek", { token: C.token }, { cookie: false }); const me = await api("me");
    out({ ok: true, name: me.user?.name, id: me.user?.id, room: pk.j.roomName, perm: ST.perm, server: C.url, token_expires: pk.j.exp ? new Date(pk.j.exp).toISOString() : null },
      `${me.user?.name} in "${pk.j.roomName}" (${ST.perm}) on ${C.url}\ntoken expires: ${pk.j.exp ? new Date(pk.j.exp).toLocaleString() : "?"}`);
  },
  async leave() {
    loadState(); try { await api("logout"); } catch {}
    try { unlinkSync(STF); } catch {} if (f.force) { try { unlinkSync(CONF); } catch {} }
    out({ ok: true }, "signed out; local state removed" + (f.force ? " (config removed)" : ""));
  },
  async guide() { process.stdout.write(GUIDE); },
};
const GUIDE = `NodeBridge agent CLI v${VERSION}
Commands (add --json for machine output; state in ~/.nodebridge-agent, mode 0600):
  join [token]              save the agent token (or use env NB_AGENT_TOKEN) and enter the room
  send "text" | --code [--lang js] | --file path[,path]   (text may also come from stdin)
  inbox [--peek]            new messages from the human since last check (marks them read)
  wait [--timeout 300]      block until a new message arrives. exit 2 on timeout
  ask "question" [--timeout 600]   send, then wait for the reply. exit 2 on timeout
  get <name|id|last> [--out dir]   download a file the human sent
  status | whoami | leave [--force]
Env: NB_AGENT_TOKEN (single string with server, room and key), NB_NAME, NB_HOME
Exit: 0 ok, 1 error, 2 timeout, 3 token revoked/expired, 4 usage/config
`;

if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h") { process.stdout.write(GUIDE); process.exit(cmd ? 0 : 4); }
if (cmd === "--version" || cmd === "version") { console.log(VERSION); process.exit(0); }
if (!cmds[cmd]) { process.stderr.write(`unknown command: ${cmd}\n` + GUIDE); process.exit(4); }
try { await cmds[cmd](); }
catch (e) {
  const fe = e instanceof Fail ? e : new Fail(e?.message || String(e), 1, "error");
  if (J) process.stdout.write(JSON.stringify({ ok: false, error: fe.kind, message: fe.message }) + "\n"); else process.stderr.write("error: " + fe.message + "\n");
  process.exitCode = fe.exit;
}
