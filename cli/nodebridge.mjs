#!/usr/bin/env node
// NodeBridge CLI: send/receive encrypted messages and files from a terminal (Windows, macOS, Linux). Needs Node 18+.
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, basename } from "node:path";
import { createInterface } from "node:readline";
const { subtle } = globalThis.crypto;
const CFG = join(homedir(), ".nodebridge.json");
const cfg = existsSync(CFG) ? JSON.parse(readFileSync(CFG, "utf8")) : { server: "", cookie: "", keys: {} };
const save = () => writeFileSync(CFG, JSON.stringify(cfg, null, 2), { mode: 0o600 });
const te = new TextEncoder(), td = new TextDecoder();
const b64e = (b) => Buffer.from(b).toString("base64url");
const b64d = (s) => new Uint8Array(Buffer.from(s, "base64url"));
const die = (m) => { console.error("error: " + m); process.exit(1); };
const ask = (q, hide) => new Promise((r) => { const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true }); if (hide) { rl._writeToOutput = (s) => { if (s.includes(q)) process.stdout.write(s); }; } rl.question(q, (a) => { rl.close(); if (hide) console.log(); r(a); }); });
async function api(name, body = {}) {
  if (!cfg.server) die("not logged in. Run: nodebridge login <server-url>");
  const r = await fetch(cfg.server + "/api/" + name, { method: "POST", headers: { "content-type": "application/json", cookie: cfg.cookie || "" }, body: JSON.stringify(body) });
  const sc = r.headers.getSetCookie?.().find((c) => c.startsWith("nb_session="));
  if (sc) { cfg.cookie = sc.split(";")[0]; save(); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) die(j.message || "request failed (" + r.status + ")");
  return j;
}
const ik = (k) => subtle.importKey("raw", b64d(k), "AES-GCM", false, ["encrypt", "decrypt"]);
async function encJ(key, o) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await subtle.encrypt({ name: "AES-GCM", iv }, key, te.encode(JSON.stringify(o))); return { iv: b64e(iv), ct: b64e(new Uint8Array(ct)) }; }
async function decJ(key, m) { return JSON.parse(td.decode(await subtle.decrypt({ name: "AES-GCM", iv: b64d(m.iv) }, key, b64d(m.ct)))); }
async function passKey(pass, salt) { const base = await subtle.importKey("raw", te.encode(pass), "PBKDF2", false, ["deriveBits"]); return b64e(new Uint8Array(await subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: te.encode("nodebridge:" + salt), iterations: 250000 }, base, 256))); }
async function findRoom(sel) {
  const { rooms } = await api("rooms");
  const r = rooms.find((x) => x.id === sel) || rooms.find((x) => x.name.toLowerCase() === String(sel).toLowerCase()) || (sel === "self" ? rooms.find((x) => x.kind === "self") : null);
  if (!r) die("room not found: " + sel + " (try: nodebridge rooms)");
  if (!cfg.keys[r.id]) die(r.kind === "self" ? "unlock first: nodebridge unlock-self" : "no key for this room. Use: nodebridge join <invite-link>");
  return { r, key: await ik(cfg.keys[r.id]) };
}
const CH = 8 * 1024 * 1024;
const fmt = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : (n / 1024).toFixed(1) + " KB");
async function readStdin() { const c = []; for await (const d of process.stdin) c.push(d); return Buffer.concat(c).toString("utf8"); }
function flags(args) { const f = {}, rest = []; for (let i = 0; i < args.length; i++) { if (args[i].startsWith("--")) { const k = args[i].slice(2); f[k] = args[i + 1] && !args[i + 1].startsWith("--") ? args[++i] : true; } else rest.push(args[i]); } return { f, rest }; }

const [cmd, ...argv] = process.argv.slice(2);
const { f, rest } = flags(argv);
const cmds = {
  async login() {
    const server = (rest[0] || cfg.server || "").replace(/\/$/, ""); if (!server) die("usage: nodebridge login <server-url> [username]");
    const username = rest[1] || (await ask("Username: ")); const password = process.env.NB_PASSWORD || (await ask("Password: ", true));
    cfg.server = server; cfg.cookie = "";
    let r = await fetch(server + "/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username, password }) });
    let j = await r.json();
    if (j.needTotp) { const code = await ask("2FA code: "); r = await fetch(server + "/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username, password, code }) }); j = await r.json(); }
    if (!r.ok) die(j.message || "login failed");
    cfg.cookie = r.headers.getSetCookie().find((c) => c.startsWith("nb_session=")).split(";")[0]; save();
    console.log("Signed in as " + j.user.username + ". Session lasts 12h.");
  },
  async rooms() { const { rooms } = await api("rooms"); for (const r of rooms) console.log(`${r.id.padEnd(22)} ${r.name}${cfg.keys[r.id] ? "" : "  (no key)"}`); },
  async join() { const m = (rest[0] || "").match(/#\/r\/([\w-]+)\?k=([\w-]+)/); if (!m) die("usage: nodebridge join <invite-link>"); await api("rooms/join", { roomId: m[1] }); cfg.keys[m[1]] = m[2]; save(); console.log("Joined room " + m[1]); },
  async "unlock-self"() { const { rooms } = await api("rooms"); const r = rooms.find((x) => x.kind === "self"); const me = (await api("me")).user; const pass = process.env.NB_PASSPHRASE || (await ask("Device passphrase: ", true)); cfg.keys[r.id] = await passKey(pass, me.id); save(); console.log("Unlocked 'My devices'."); },
  async send() {
    const { r, key } = await findRoom(rest[0]); let text = rest.slice(1).join(" "); if (!text && !process.stdin.isTTY) text = (await readStdin()).replace(/\n$/, ""); if (!text) die("nothing to send");
    const e = await encJ(key, f.code ? { t: "code", code: text, lang: typeof f.lang === "string" ? f.lang : "auto", title: "" } : { t: "text", text }); await api("rooms/post", { roomId: r.id, ...e, ttl: +f.ttl || 0 }); console.log("sent");
  },
  async put() {
    const { r, key } = await findRoom(rest[0]);
    for (const path of rest.slice(1)) {
      const size = statSync(path).size, chunks = Math.max(1, Math.ceil(size / CH));
      const fk = await subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]); const raw = b64e(new Uint8Array(await subtle.exportKey("raw", fk)));
      const init = await api("files/init", { roomId: r.id, size: size + chunks * 28, chunks }); const fd = (await import("node:fs")).openSync(path, "r");
      for (let i = 0; i < chunks; i++) {
        const buf = Buffer.alloc(Math.min(CH, size - i * CH)); (await import("node:fs")).readSync(fd, buf, 0, buf.length, i * CH);
        const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv }, fk, buf));
        const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
        const res = await fetch(init.urls[i], { method: "PUT", body: out }); if (!res.ok) die("upload failed: " + res.status);
        process.stdout.write(`\r${basename(path)}  ${Math.round(((i + 1) / chunks) * 100)}%`);
      }
      await api("files/complete", { id: init.id });
      const e = await encJ(key, { t: "file", fid: init.id, name: basename(path), mime: "application/octet-stream", size, chunks, fk: raw }); await api("rooms/post", { roomId: r.id, ...e });
      console.log("  sent (" + fmt(size) + ")");
    }
  },
  async ls() {
    const { r, key } = await findRoom(rest[0]); const { messages } = await api("rooms/messages", { roomId: r.id }); let n = 0;
    for (const m of messages) { let p; try { p = await decJ(key, m); } catch { p = { t: "?" }; } n++; const when = new Date(m.ts).toLocaleString();
      if (p.t === "file") console.log(`#${n} ${when} ${m.fromName}: [file] ${p.name} (${fmt(p.size)})`); else if (p.t === "code") console.log(`#${n} ${when} ${m.fromName}: [code ${p.lang}]\n${p.code}`); else if (p.t === "text") console.log(`#${n} ${when} ${m.fromName}: ${p.text}`); }
  },
  async get() {
    const { r, key } = await findRoom(rest[0]); const { messages } = await api("rooms/messages", { roomId: r.id });
    const files = []; for (const m of messages) { try { const p = await decJ(key, m); if (p.t === "file") files.push(p); } catch {} }
    const sel = rest[1] || "last"; const p = sel === "last" ? files.at(-1) : files.find((x) => x.name === sel || x.fid === sel); if (!p) die("file not found");
    const g = await api("files/get", { id: p.fid }); const fk = await ik(p.fk); const outDir = f.out || "."; mkdirSync(outDir, { recursive: true }); const parts = [];
    for (let i = 0; i < g.chunks; i++) { const res = await fetch(g.urls[i]); if (!res.ok) die("download failed: " + res.status); const u = new Uint8Array(await res.arrayBuffer()); parts.push(Buffer.from(await subtle.decrypt({ name: "AES-GCM", iv: u.subarray(0, 12) }, fk, u.subarray(12)))); process.stdout.write(`\r${p.name} ${Math.round(((i + 1) / g.chunks) * 100)}%`); }
    const dest = join(outDir, basename(p.name)); writeFileSync(dest, Buffer.concat(parts)); console.log("\nsaved " + dest);
  },
  async watch() {
    const { r, key } = await findRoom(rest[0]);
    const res = await fetch(cfg.server + "/api/stream?room=" + r.id, { headers: { cookie: cfg.cookie } }); if (!res.ok) die("stream failed"); console.error("watching " + r.name + " (Ctrl+C to stop)");
    let buf = ""; const dec = new TextDecoder();
    for await (const chunk of res.body) { buf += dec.decode(chunk, { stream: true }); let i; while ((i = buf.indexOf("\n\n")) >= 0) { const block = buf.slice(0, i); buf = buf.slice(i + 2); const ev = /event: (\w+)/.exec(block)?.[1], data = /data: (.*)/.exec(block)?.[1]; if (ev === "msg" && data) { const m = JSON.parse(data); try { const p = await decJ(key, m); console.log(`${m.fromName}: ${p.t === "file" ? "[file] " + p.name : p.t === "code" ? "[code]\n" + p.code : p.text}`); } catch { console.log(m.fromName + ": (cannot decrypt)"); } } } }
  },
};
if (!cmds[cmd]) { console.log(`NodeBridge CLI\n  login <server-url> [user]       sign in (env NB_PASSWORD supported)\n  rooms                           list rooms\n  join <invite-link>              join a room with its link\n  unlock-self                     unlock your 'My devices' channel (env NB_PASSPHRASE)\n  send <room|self> <text>         send text (or pipe stdin; --code --lang js)\n  put <room|self> <file...>       encrypt and upload files\n  ls <room|self>                  show history\n  get <room|self> [name|last]     download a file (--out dir)\n  watch <room|self>               live stream`); process.exit(cmd ? 1 : 0); }
await cmds[cmd]();
