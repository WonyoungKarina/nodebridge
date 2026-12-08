import hljs from "highlight.js/lib/core";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import python from "highlight.js/lib/languages/python";
import bash from "highlight.js/lib/languages/bash";
import powershell from "highlight.js/lib/languages/powershell";
import json from "highlight.js/lib/languages/json";
import yaml from "highlight.js/lib/languages/yaml";
import xml from "highlight.js/lib/languages/xml";
import css from "highlight.js/lib/languages/css";
import sql from "highlight.js/lib/languages/sql";
import go from "highlight.js/lib/languages/go";
import rust from "highlight.js/lib/languages/rust";
import java from "highlight.js/lib/languages/java";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import csharp from "highlight.js/lib/languages/csharp";
import php from "highlight.js/lib/languages/php";
import ruby from "highlight.js/lib/languages/ruby";
import markdown from "highlight.js/lib/languages/markdown";
import dockerfile from "highlight.js/lib/languages/dockerfile";
import ini from "highlight.js/lib/languages/ini";
import diff from "highlight.js/lib/languages/diff";
import plaintext from "highlight.js/lib/languages/plaintext";
import { b64e, randomKey, importKey, keyFromPassphrase, encryptJSON, decryptJSON, encryptChunk, decryptChunk } from "./crypto.js";

const LANGS = { javascript, typescript, python, bash, powershell, json, yaml, xml, css, sql, go, rust, java, c, cpp, csharp, php, ruby, markdown, dockerfile, ini, diff, plaintext };
for (const [k, v] of Object.entries(LANGS)) hljs.registerLanguage(k, v);
const LANG_LIST = ["auto", ...Object.keys(LANGS)];

// ---------- tiny DOM helper ----------
const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "html") e.innerHTML = v;
    else if (k in e && k !== "list") { try { e[k] = v; } catch { e.setAttribute(k, v); } }
    else e.setAttribute(k, v);
  }
  for (const k of kids.flat(9)) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
};
const ICONS = {
  send: "M22 2 11 13M22 2l-7 20-4-9-9-4z", clip: "m21 12-9 9a6 6 0 0 1-9-9l9-9a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8", code: "m16 18 6-6-6-6M8 6l-6 6 6 6",
  plus: "M12 5v14M5 12h14", sun: "M12 3v2m0 14v2M5 5l1.5 1.5m11 11L19 19M3 12h2m14 0h2M5 19l1.5-1.5m11-11L19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8", moon: "M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4", copy: "M9 9h11v11H9zM5 15H4V4h11v1", link: "M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1",
  trash: "M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14", download: "M12 3v12m0 0-4-4m4 4 4-4M4 21h16", menu: "M4 6h16M4 12h16M4 18h16", out: "M9 21H5V3h4M16 17l5-5-5-5M21 12H9",
  shield: "M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5z", users: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  mail: "M4 4h16v16H4zM4 6l8 7 8-7", box: "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8", file: "M14 3H6v18h12V7zM14 3v4h4", list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2 .5-1.5-1.5.5-2-3-1-1 2h-2l-1-2-3 1 .5 2L6 8.5 4 8l-1 3 2 1v2l-2 1 1 3 2-.5L7.500 19l-.5 2 3 1 1-2h2l1 2 3-1-.5-2 1.500-1.500 2 .5 1-3-2-1z",
  home: "M3 11 12 3l9 8v10h-6v-6H9v6H3z", x: "M18 6 6 18M6 6l12 12", eye: "M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6", refresh: "M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5",
  usr: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8", key: "M21 2l-2 2m-7.600 7.600a5.500 5.500 0 1 1-7.800 7.800 5.500 5.500 0 0 1 7.800-7.800zm0 0L15.500 7.500m0 0 3 3L22 7l-3-3",
};
const icon = (n) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "icon"); const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", ICONS[n] || ""); s.append(p); return s; };
const logoSvg = () => h("div", { class: "logo", html: '<svg viewBox="0 0 24 24"><path d="M3 17V7l6 5V7m4 0h8m-8 5h5m-5 5h8"/></svg>' });

// ---------- utils ----------
const $app = document.getElementById("app");
const fmtBytes = (n) => { if (n < 1024) return n + " B"; const u = ["KB", "MB", "GB", "TB"]; let i = -1; do { n /= 1024; i++; } while (n >= 1024 && i < 3); return n.toFixed(n >= 100 ? 0 : 1) + " " + u[i]; };
const fmtTime = (t) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const fmtDay = (t) => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? "Today" : d.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" }); };
const fmtDT = (t) => t ? new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "never";
const colorOf = (s) => { let x = 0; for (const ch of s) x = (x * 31 + ch.charCodeAt(0)) >>> 0; const a = x % 360; return `linear-gradient(135deg,hsl(${a} 80% 58%),hsl(${(a + 50) % 360} 85% 50%))`; };
const initials = (s) => (s || "?").slice(0, 2).toUpperCase();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function toast(msg, kind = "") {
  let box = document.querySelector(".toasts");
  if (!box) { box = h("div", { class: "toasts" }); document.body.append(box); }
  const t = h("div", { class: "toast " + kind }, msg); box.append(t);
  setTimeout(() => t.remove(), 4200);
}
async function api(name, body = {}) {
  let r;
  try { r = await fetch("/api/" + name, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); }
  catch { throw Object.assign(new Error("Network error. Check your connection."), { code: "network" }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = Object.assign(new Error(j.message || "Request failed"), { code: j.code }); if (r.status === 401 && S.user) { S.user = null; location.hash = "#/login"; } throw e; }
  return j;
}
async function copy(text, label = "Copied") {
  try { await navigator.clipboard.writeText(text); } catch { const t = h("textarea", { value: text }); document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); }
  toast(label, "ok");
}
function modal(title, body, actions = []) {
  const close = () => bg.remove();
  const bg = h("div", { class: "modal-bg", onmousedown: (e) => e.target === bg && close() },
    h("div", { class: "modal" }, h("h3", {}, title), body, h("div", { class: "row" }, ...actions.map((a) => h("button", { class: "btn " + (a.cls || ""), onclick: async (e) => { if (a.fn) { e.target.disabled = true; try { const r = await a.fn(); if (r !== false) close(); } catch (er) { toast(er.message, "bad"); } e.target.disabled = false; } else close(); } }, a.label)))));
  document.body.append(bg);
  const first = bg.querySelector("input,textarea"); if (first) first.focus();
  return close;
}
const field = (label, input) => [h("label", { class: "f" }, label), input];

// ---------- state ----------
const S = { user: null, status: null, rooms: [], room: null, keys: JSON.parse(localStorage.getItem("nb.keys") || "{}"), msgs: [], es: null, online: [], uploads: [], cryptoKey: null, adminTab: "overview" };
const saveKeys = () => localStorage.setItem("nb.keys", JSON.stringify(S.keys));
const decCache = new Map();

// ---------- routing ----------
window.addEventListener("hashchange", route);
async function boot() {
  try { S.status = await api("status"); const m = await api("me"); S.user = m.user; } catch (e) { $app.replaceChildren(h("div", { class: "auth" }, h("div", { class: "auth-card" }, h("h1", {}, "Can't reach ", h("em", {}, "server")), h("p", { class: "sub" }, e.message)))); return; }
  route();
}
function parseHash() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [path, qs] = raw.split("?");
  return { parts: path.split("/").filter(Boolean), q: new URLSearchParams(qs || "") };
}
let routeSeq = 0;
async function route() {
  const seq = ++routeSeq; S.seq = seq;
  const { parts, q } = parseHash();
  closeStream();
  if (!S.status.setup) return renderAuth("setup");
  if (parts[0] === "register") return renderAuth("register", q.get("code") || "");
  if (!S.user) {
    if (parts[0] === "r" && parts[1]) sessionStorage.setItem("nb.pending", location.hash);
    return renderAuth("login");
  }
  if (parts[0] === "admin") { if (S.user.role !== "admin") { location.hash = "#/"; return; } return renderAdmin(parts[1] || "overview"); }
  await renderApp(parts[0] === "r" ? parts[1] : null, q.get("k"), seq);
}

// ---------- auth ----------
function renderAuth(mode, code = "") {
  const err = h("div", { class: "err" });
  const f = {};
  const inp = (k, type, ph, ac) => (f[k] = h("input", { class: "input", type, placeholder: ph, autocomplete: ac, name: k }));
  const titles = { login: ["Welcome ", "back"], setup: ["Set up ", "NodeBridge"], register: ["Join ", "NodeBridge"] };
  const subs = { login: "Sign in to your private transfer space.", setup: "Create the first admin account. This only works once.", register: "Create your account with an invite code." };
  const rows = [];
  if (mode === "register") rows.push(...field("Invite code", inp("invite", "text", "Paste your invite code", "off")));
  if (mode === "setup") rows.push(...field("Setup token", inp("setupToken", "password", "One-time setup token", "off")));
  rows.push(...field("Username", inp("username", "text", "username", "username")));
  if (mode !== "login") rows.push(...field("Display name", inp("name", "text", "Your name", "name")));
  rows.push(...field("Password", inp("password", "password", mode === "login" ? "Password" : "At least 10 characters", mode === "login" ? "current-password" : "new-password")));
  const totpRow = h("div", { class: "hidden" }, ...field("2FA code", inp("code", "text", "6-digit code", "one-time-code")));
  if (code) f.invite.value = code;
  let busy = false;
  const go = async (e) => {
    e?.preventDefault(); if (busy) return; busy = true; err.textContent = "";
    try {
      const body = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.value]));
      const r = await api(mode, body);
      if (r.needTotp) { totpRow.classList.remove("hidden"); f.code.focus(); busy = false; return; }
      S.user = r.user; S.status = await api("status");
      const pend = sessionStorage.getItem("nb.pending"); sessionStorage.removeItem("nb.pending");
      const target = pend || "#/";
      if (location.hash === target) route(); else location.hash = target;
    } catch (er) { err.textContent = er.message; }
    busy = false;
  };
  const card = h("form", { class: "auth-card", onsubmit: go },
    h("div", { class: "brand" }, logoSvg(), "NodeBridge"),
    h("h1", {}, titles[mode][0], h("em", {}, titles[mode][1])),
    h("p", { class: "sub" }, subs[mode]),
    ...rows, totpRow, err,
    h("button", { class: "btn primary", type: "submit" }, mode === "login" ? "Sign in" : mode === "setup" ? "Create admin" : "Create account"),
    mode === "login" && S.status.registrationOpen ? h("div", { class: "auth-foot" }, "Have an invite? ", h("a", { onclick: () => (location.hash = "#/register") }, "Create account")) : null,
    mode === "register" ? h("div", { class: "auth-foot" }, h("a", { onclick: () => (location.hash = "#/") }, "Back to sign in")) : null,
    h("div", { class: "lockrow" }, icon("lock"), "End-to-end encrypted. The server never sees your messages or files."),
  );
  $app.replaceChildren(h("div", { class: "auth" }, card));
  (f.invite && !f.invite.value ? f.invite : f.username).focus();
}

// ---------- app shell ----------
async function loadRooms() { S.rooms = (await api("rooms")).rooms; }
const roomAv = (r) => h("div", { class: "rav", style: `background:${r.kind === "self" ? "var(--grad)" : colorOf(r.name)}` }, r.kind === "self" ? icon("box") : initials(r.name));

async function renderApp(roomId, keyFromLink, seq) {
  try { await loadRooms(); } catch (e) { toast(e.message, "bad"); }
  if (seq !== S.seq) return;
  if (roomId && keyFromLink) { // joined via invite link
    try { await api("rooms/join", { roomId }); S.keys[roomId] = keyFromLink; saveKeys(); await loadRooms(); history.replaceState(null, "", "#/r/" + roomId); toast("Joined room", "ok"); } catch (e) { toast(e.message, "bad"); }
  }
  if (!roomId) { const first = S.rooms.find((r) => r.kind === "self") || S.rooms[0]; if (first && !matchMedia("(max-width:820px)").matches) { history.replaceState(null, "", "#/r/" + first.id); roomId = first.id; } }
  if (seq !== S.seq) return;
  S.room = S.rooms.find((r) => r.id === roomId) || null;
  const shell = h("div", { class: "shell" });
  const side = h("aside", { class: "side" },
    h("div", { class: "side-top" }, h("div", { class: "brand" }, logoSvg(), "NodeBridge"), h("button", { class: "iconbtn", title: "Toggle theme", onclick: toggleTheme }, icon(document.documentElement.dataset.theme === "dark" ? "sun" : "moon"))),
    h("div", { class: "side-actions" }, h("button", { class: "btn primary", onclick: newRoomDialog }, icon("plus"), "New room"), h("button", { class: "btn", onclick: joinDialog }, icon("link"), "Join")),
    h("div", { class: "sect" }, "Channels"),
    h("div", { class: "rooms" }, ...S.rooms.map((r) => h("div", { class: "room " + (S.room?.id === r.id ? "active" : ""), onclick: () => { shell.classList.remove("open"); location.hash = "#/r/" + r.id; } }, roomAv(r), h("div", { class: "rt" }, h("div", { class: "t" }, r.name), h("div", { class: "s" }, r.kind === "self" ? "Your devices" : `${r.members} member${r.members === 1 ? "" : "s"}${r.history ? "" : " \u00b7 no history"}`))))),
    h("div", { class: "side-user" }, h("div", { class: "av", style: `background:${colorOf(S.user.username)};width:36px;height:36px` }, initials(S.user.username)),
      h("div", { class: "nm" }, h("b", {}, S.user.name || S.user.username), h("span", { class: "muted", style: "font-size:12px" }, "@" + S.user.username + (S.user.role === "admin" ? " \u00b7 admin" : ""))),
      S.user.role === "admin" ? h("button", { class: "iconbtn", title: "Admin console", onclick: () => (location.hash = "#/admin") }, icon("shield")) : null,
      h("button", { class: "iconbtn", title: "Account & security", onclick: accountDialog }, icon("gear")),
      h("button", { class: "iconbtn", title: "Sign out", onclick: async () => { await api("logout"); S.user = null; location.hash = "#/login"; route(); } }, icon("out"))));
  const main = h("main", { class: "main" });
  shell.append(side, main);
  $app.replaceChildren(shell);
  S.shell = shell;
  if (!S.room) {
    main.append(h("div", { class: "head" }, h("button", { class: "iconbtn menu-btn", onclick: () => shell.classList.add("open") }, icon("menu")), h("h2", {}, "NodeBridge")),
      h("div", { class: "empty" }, h("div", {}, h("div", { class: "big" }, icon("lock")), h("h3", {}, "Move anything, privately"), h("p", {}, "Create a room, share the invite link, and drop files, code or images. Everything is encrypted in your browser first."), h("button", { class: "btn primary", onclick: newRoomDialog }, icon("plus"), "Create a room"))));
    return;
  }
  await openRoom(main);
}

function toggleTheme() {
  const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = t; localStorage.setItem("nb.theme", t); route();
}

// ---------- room ----------
function closeStream() { if (S.es) { S.es.close(); S.es = null; } }
async function getRoomKey(room) {
  const k = S.keys[room.id];
  if (k) return importKey(k);
  return null;
}
async function openRoom(main) {
  const room = S.room;
  S.msgs = []; S.online = []; decCache.clear();
  const feed = h("div", { class: "feed" });
  const meta = h("div", { class: "meta" });
  const head = h("div", { class: "head" },
    h("button", { class: "iconbtn menu-btn", onclick: () => S.shell.classList.add("open") }, icon("menu")),
    h("div", { class: "grow" }, h("h2", {}, room.name), meta),
    h("button", { class: "btn sm", onclick: () => inviteDialog(room) }, icon("link"), room.kind === "self" ? "Devices" : "Invite"),
    h("button", { class: "iconbtn", title: "Room settings", onclick: () => roomSettings(room) }, icon("gear")));
  main.append(head, feed);
  const renderMeta = () => meta.replaceChildren(h("span", { class: "chip ok" }, icon("lock"), "E2E encrypted"), h("span", { class: "chip" }, room.history ? "History on" : "No history"), h("span", { class: "chip" }, S.online.length + " online" + (S.online.length ? ": " + S.online.map((o) => o.name).join(", ") : "")));
  renderMeta();
  S.renderMeta = renderMeta;

  if (!S.keys[room.id]) {
    if (room.kind === "self") { await askSelfPass(room); if (!S.keys[room.id]) { feed.append(h("div", { class: "empty" }, h("div", {}, h("h3", {}, "Device passphrase needed"), h("button", { class: "btn primary", onclick: () => route() }, "Enter passphrase")))); return; } }
    else { feed.append(h("div", { class: "empty" }, h("div", {}, h("div", { class: "big" }, icon("key")), h("h3", {}, "Missing room key"), h("p", {}, "This device doesn't have the key for this room. Open the full invite link, or paste the key."), h("button", { class: "btn primary", onclick: () => pasteKeyDialog(room) }, "Enter key")))); return; }
  }
  S.cryptoKey = await getRoomKey(room);
  const composer = buildComposer(room, main);
  main.append(composer.queue, composer.el);
  main.append(composer.drop);
  setupDrop(main, composer);
  await refreshMessages(room, feed);
  openStream(room, feed);
}
async function askSelfPass(room) {
  return new Promise((resolve) => {
    const pass = h("input", { class: "input", type: "password", placeholder: "Device passphrase" });
    const info = h("p", { class: "muted" }, "This private channel syncs between your own devices (laptop, remote Windows machine). Its key comes from a passphrase you choose. Use the same passphrase on every device. The server never sees it.");
    modal("Your devices channel", h("div", {}, info, ...field("Passphrase", pass)), [
      { label: "Not now", fn: async () => { resolve(); } },
      { label: "Unlock", cls: "primary", fn: async () => { if (pass.value.length < 8) { toast("Use at least 8 characters", "bad"); return false; } S.keys[room.id] = await keyFromPassphrase(pass.value, S.user.id); saveKeys(); resolve(); } }]);
  });
}
function pasteKeyDialog(room) {
  const k = h("input", { class: "input", placeholder: "Paste invite link or key" });
  modal("Room key", h("div", {}, ...field("Invite link or key", k)), [{ label: "Cancel" }, { label: "Use key", cls: "primary", fn: async () => { let v = k.value.trim(); const m = v.match(/[?&]k=([\w-]+)/); if (m) v = m[1]; if (!/^[\w-]{40,50}$/.test(v)) { toast("That doesn't look like a key", "bad"); return false; } S.keys[room.id] = v; saveKeys(); route(); } }]);
}

async function decryptMsg(m) {
  if (decCache.has(m.id)) return decCache.get(m.id);
  let p;
  try { p = await decryptJSON(S.cryptoKey, m); } catch { p = { t: "bad" }; }
  decCache.set(m.id, p); return p;
}
async function refreshMessages(room, feed) {
  const { messages } = await api("rooms/messages", { roomId: room.id });
  S.msgs = messages;
  feed.replaceChildren();
  if (!messages.length) feed.append(h("div", { class: "empty", id: "emptyfeed" }, h("div", {}, h("div", { class: "big" }, icon("lock")), h("h3", {}, "Nothing here yet"), h("p", {}, "Send a message, paste a screenshot or drop a file."))));
  for (const m of messages) await appendMsg(feed, m, true);
  feed.scrollTop = feed.scrollHeight;
}
let lastMsg = null;
async function appendMsg(feed, m, bulk = false) {
  if (feed.querySelector("#emptyfeed")) feed.replaceChildren();
  if (!bulk && S.msgs.every((x) => x.id !== m.id)) S.msgs.push(m);
  const prev = bulk ? lastMsg : lastMsg;
  if (feed.children.length === 0) lastMsg = null;
  const p = await decryptMsg(m);
  const near = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 140;
  const day = fmtDay(m.ts);
  if (!lastMsg || fmtDay(lastMsg.ts) !== day) feed.append(h("div", { class: "day" }, day));
  const cont = lastMsg && lastMsg.from === m.from && m.ts - lastMsg.ts < 180000 && fmtDay(lastMsg.ts) === day;
  lastMsg = m;
  const mine = m.from === S.user.id;
  const body = p.t === "bad" ? h("div", { class: "txt muted" }, "\u{1F512} Can't decrypt this message with your key.") : renderPayload(p, m);
  const acts = h("div", { class: "mact" },
    p.t === "text" ? h("button", { class: "iconbtn", title: "Copy", onclick: () => copy(p.text) }, icon("copy")) : null,
    p.t === "code" ? h("button", { class: "iconbtn", title: "Copy code", onclick: () => copy(p.code) }, icon("copy")) : null,
    mine || S.user.role === "admin" ? h("button", { class: "iconbtn", title: "Delete", onclick: async () => { try { if (p.t === "file" || p.t === "image") await api("files/delete", { id: p.fid }).catch(() => {}); await api("rooms/delete-message", { roomId: S.room.id, id: m.id }); } catch (e) { toast(e.message, "bad"); } } }, icon("trash")) : null);
  const el = h("div", { class: "msg" + (cont ? " cont" : ""), "data-id": m.id },
    h("div", { class: "av", style: `background:${colorOf(m.fromName)}` }, initials(m.fromName)),
    h("div", { class: "mb" }, cont ? null : h("div", { class: "mh" }, h("b", {}, m.fromName + (mine ? " (you)" : "")), h("time", {}, fmtTime(m.ts)), m.exp ? h("span", { class: "burn" }, "\u23f3 disappears " + fmtDT(m.exp)) : null), body), acts);
  feed.append(el);
  if (!bulk && (near || mine)) feed.scrollTop = feed.scrollHeight;
}
const urlRe = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;
function linkify(text) {
  const out = []; let last = 0;
  for (const m of text.matchAll(urlRe)) { out.push(text.slice(last, m.index)); out.push(h("a", { class: "link", href: m[0], target: "_blank", rel: "noopener noreferrer" }, m[0])); last = m.index + m[0].length; }
  out.push(text.slice(last)); return out;
}
function renderPayload(p, m) {
  if (p.t === "text") return h("div", { class: "txt" }, ...linkify(p.text));
  if (p.t === "code") return codeBlock(p);
  if (p.t === "file") return fileCard(p, m);
  return h("div", { class: "txt muted" }, "Unsupported message");
}
function codeBlock(p) {
  const code = h("code", { class: "hljs" });
  try { const r = p.lang && p.lang !== "auto" && LANGS[p.lang] ? hljs.highlight(p.code, { language: p.lang }) : hljs.highlightAuto(p.code, Object.keys(LANGS).filter((x) => x !== "plaintext")); code.innerHTML = r.value; p = { ...p, lang: p.lang && p.lang !== "auto" ? p.lang : r.language || "text" }; } catch { code.textContent = p.code; }
  return h("div", { class: "codeblock" }, h("div", { class: "ch" }, h("span", {}, (p.title ? p.title + " \u00b7 " : "") + p.lang + " \u00b7 " + p.code.split("\n").length + " lines"), h("span", {}, h("button", { class: "btn sm ghost", onclick: () => copy(p.code, "Code copied") }, icon("copy"), "Copy"), h("button", { class: "btn sm ghost", onclick: () => saveBlob(new Blob([p.code]), p.title || "snippet.txt") }, icon("download")))), h("pre", {}, code));
}
function saveBlob(blob, name) { const a = h("a", { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }

// ---------- files ----------
const CHUNK = 8 * 1024 * 1024;
function xhrPut(url, data, onprog, signal) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest(); x.open("PUT", url);
    x.upload.onprogress = (e) => onprog && onprog(e.loaded);
    x.onload = () => (x.status < 300 ? resolve() : reject(new Error("Upload failed (" + x.status + ")")));
    x.onerror = () => reject(new Error("Upload network error. Check bucket CORS."));
    signal?.addEventListener("abort", () => { x.abort(); reject(new Error("Cancelled")); });
    x.send(data);
  });
}
async function uploadFile(file, room, composer) {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const raw = b64e(await crypto.subtle.exportKey("raw", key));
  const chunks = Math.max(1, Math.ceil(file.size / CHUNK));
  const encSize = file.size + chunks * 28;
  const ctrl = new AbortController();
  const bar = h("i"), status = h("div", { class: "fs" }, "Preparing\u2026");
  const item = h("div", { class: "qitem" }, h("div", { class: "fi card" }, ""), h("div", { class: "grow" }, h("div", { class: "fn", style: "font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" }, file.name), status, h("div", { class: "bar" }, bar)), h("button", { class: "iconbtn", onclick: () => ctrl.abort() }, icon("x")));
  item.firstChild.remove(); item.prepend(h("div", { class: "fi", style: "width:40px;height:40px;border-radius:12px;background:var(--grad);display:grid;place-items:center;color:#fff;flex:none" }, icon("file")));
  composer.queue.append(item);
  try {
    const init = await api("files/init", { roomId: room.id, size: encSize, chunks });
    let done = 0; const prog = new Array(chunks).fill(0);
    const upd = () => { const tot = prog.reduce((a, b) => a + b, 0); const pct = Math.min(100, (tot / encSize) * 100); bar.style.width = pct + "%"; status.textContent = `Encrypting & uploading \u00b7 ${pct.toFixed(0)}% \u00b7 ${fmtBytes(file.size)}`; };
    let next = 0;
    const worker = async () => {
      while (next < chunks) {
        const i = next++;
        const buf = await file.slice(i * CHUNK, (i + 1) * CHUNK).arrayBuffer();
        const enc = await encryptChunk(key, buf);
        let tries = 0;
        for (;;) { try { await xhrPut(init.urls[i], enc, (l) => { prog[i] = l; upd(); }, ctrl.signal); break; } catch (e) { if (e.message === "Cancelled" || ++tries >= 3) throw e; prog[i] = 0; await sleep(800 * tries); } }
        prog[i] = enc.length; done++; upd();
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, chunks) }, worker));
    await api("files/complete", { id: init.id });
    await sendPayload(room, { t: "file", fid: init.id, name: file.name, mime: file.type || "application/octet-stream", size: file.size, chunks, fk: raw });
    status.textContent = "Sent"; bar.style.width = "100%";
    setTimeout(() => item.remove(), 900);
  } catch (e) {
    status.textContent = e.message; status.style.color = "var(--bad)"; toast(e.message, "bad");
    setTimeout(() => item.remove(), 6000);
  }
}
async function fetchFile(p, onprog) {
  const g = await api("files/get", { id: p.fid });
  const key = await importKey(p.fk);
  const parts = []; let loaded = 0;
  for (let i = 0; i < g.chunks; i++) {
    let res; for (let t = 0; t < 3; t++) { try { res = await fetch(g.urls[i]); if (res.ok) break; } catch {} await sleep(700); }
    if (!res || !res.ok) throw new Error("Download failed. The file may have expired.");
    const buf = await decryptChunk(key, await res.arrayBuffer());
    parts.push(new Blob([buf])); loaded += buf.byteLength; onprog && onprog(loaded / p.size);
  }
  return new Blob(parts, { type: p.mime });
}
function fileCard(p, m) {
  const isImg = /^image\/(png|jpe?g|gif|webp|avif|bmp|svg\+xml)$/.test(p.mime);
  if (isImg && p.size < 25 * 1048576) {
    const ph = h("div", { class: "ph" }, "Decrypting image\u2026");
    const wrap = h("div", { class: "imgwrap" }, ph);
    fetchFile(p).then((blob) => { const url = URL.createObjectURL(blob); const img = h("img", { src: url, alt: p.name, loading: "lazy" }); ph.replaceWith(img); wrap.onclick = () => { const lb = h("div", { class: "lightbox", onclick: () => lb.remove() }, h("img", { src: url })); document.body.append(lb); }; wrap.title = p.name + " \u00b7 " + fmtBytes(p.size); }).catch((e) => { ph.textContent = e.message; });
    return h("div", {}, wrap, h("div", { class: "fs muted", style: "font-size:12px;margin-top:3px" }, p.name + " \u00b7 " + fmtBytes(p.size), " ", h("a", { href: "#", onclick: async (e) => { e.preventDefault(); try { saveBlob(await fetchFile(p), p.name); } catch (er) { toast(er.message, "bad"); } } }, "download")));
  }
  const bar = h("i"), bw = h("div", { class: "bar hidden" }, bar), btn = h("button", { class: "btn sm primary" }, icon("download"), "Download");
  btn.onclick = async () => {
    btn.disabled = true; bw.classList.remove("hidden");
    try {
      if (window.showSaveFilePicker && p.size > 200 * 1048576) {
        const fh = await showSaveFilePicker({ suggestedName: p.name }); const w = await fh.createWritable();
        const g = await api("files/get", { id: p.fid }); const key = await importKey(p.fk); let loaded = 0;
        for (let i = 0; i < g.chunks; i++) { const r = await fetch(g.urls[i]); const buf = await decryptChunk(key, await r.arrayBuffer()); await w.write(buf); loaded += buf.byteLength; bar.style.width = (loaded / p.size) * 100 + "%"; }
        await w.close();
      } else saveBlob(await fetchFile(p, (f) => (bar.style.width = f * 100 + "%")), p.name);
      toast("Downloaded " + p.name, "ok");
    } catch (e) { if (e.name !== "AbortError") toast(e.message, "bad"); }
    btn.disabled = false; setTimeout(() => bw.classList.add("hidden"), 800);
  };
  const ext = (p.name.split(".").pop() || "file").slice(0, 4).toUpperCase();
  return h("div", { class: "card" }, h("div", { class: "fi" }, ext), h("div", { class: "grow" }, h("div", { class: "fn" }, p.name), h("div", { class: "fs" }, fmtBytes(p.size) + " \u00b7 encrypted"), bw), btn);
}

// ---------- composer ----------
async function sendPayload(room, payload, ttl = 0) {
  const e = await encryptJSON(S.cryptoKey, payload);
  await api("rooms/post", { roomId: room.id, iv: e.iv, ct: e.ct, ttl });
}
function buildComposer(room, main) {
  let mode = "text";
  const ta = h("textarea", { placeholder: "Message, paste a screenshot, or drop files\u2026", rows: 1 });
  const lang = h("select", {}, ...LANG_LIST.map((l) => h("option", { value: l }, l)));
  const title = h("input", { class: "input", placeholder: "filename (optional)", style: "width:170px;padding:5px 10px;border-radius:10px" });
  const ttl = h("select", { title: "Self-destruct" }, h("option", { value: 0 }, "Keep"), h("option", { value: 3600 }, "1 hour"), h("option", { value: 86400 }, "1 day"), h("option", { value: 604800 }, "7 days"));
  const box = h("div", { class: "cbox" });
  const fileIn = h("input", { type: "file", multiple: true, class: "hidden", onchange: () => { for (const f of fileIn.files) uploadFile(f, room, comp); fileIn.value = ""; } });
  const t1 = h("button", { class: "tabbtn on", onclick: () => setMode("text") }, "Message"), t2 = h("button", { class: "tabbtn", onclick: () => setMode("code") }, "Code");
  const extra = h("div", { class: "hidden", style: "display:none;gap:6px;align-items:center" }, lang, title);
  function setMode(m) { mode = m; box.classList.toggle("code", m === "code"); t1.classList.toggle("on", m === "text"); t2.classList.toggle("on", m === "code"); extra.style.display = m === "code" ? "flex" : "none"; extra.classList.remove("hidden"); ta.placeholder = m === "code" ? "Paste code. Ctrl+Enter to send." : "Message, paste a screenshot, or drop files\u2026"; ta.rows = m === "code" ? 6 : 1; ta.focus(); }
  const send = async () => {
    const v = ta.value; if (!v.trim()) return;
    ta.disabled = true;
    try {
      const payload = mode === "code" ? { t: "code", code: v, lang: lang.value, title: title.value.trim() } : { t: "text", text: v };
      await sendPayload(room, payload, +ttl.value); ta.value = ""; autosize();
    } catch (e) { toast(e.message, "bad"); }
    ta.disabled = false; ta.focus();
  };
  const autosize = () => { ta.style.height = "auto"; if (mode === "text") ta.style.height = Math.min(ta.scrollHeight, 220) + "px"; };
  ta.addEventListener("input", autosize);
  ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && ((mode === "text" && !e.shiftKey) || e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } });
  ta.addEventListener("paste", (e) => {
    const files = [...(e.clipboardData?.files || [])];
    if (files.length) { e.preventDefault(); files.forEach((f) => uploadFile(f.name === "image.png" ? new File([f], "screenshot-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "") + ".png", { type: f.type }) : f, room, comp)); }
  });
  box.append(ta, h("div", { class: "ctools" }, h("button", { class: "iconbtn", title: "Attach files", onclick: () => fileIn.click() }, icon("clip")), t1, t2, extra, h("div", { class: "sp" }), ttl, h("button", { class: "btn primary sm", onclick: send }, icon("send"), "Send")), fileIn);
  const comp = { el: h("div", { class: "composer" }, box), queue: h("div", { class: "queue" }), drop: h("div", { class: "drop hidden" }, h("span", {}, "Drop to encrypt & send")), setMode };
  setTimeout(() => ta.focus(), 50);
  return comp;
}
function setupDrop(main, comp) {
  let depth = 0;
  main.addEventListener("dragenter", (e) => { if (e.dataTransfer?.types?.includes("Files")) { depth++; comp.drop.classList.remove("hidden"); } });
  main.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; comp.drop.classList.add("hidden"); } });
  main.addEventListener("dragover", (e) => e.preventDefault());
  main.addEventListener("drop", (e) => { e.preventDefault(); depth = 0; comp.drop.classList.add("hidden"); for (const f of e.dataTransfer.files) uploadFile(f, S.room, comp); });
}

// ---------- realtime ----------
function openStream(room, feed) {
  const es = new EventSource("/api/stream?room=" + room.id);
  S.es = es;
  es.addEventListener("msg", (e) => { const m = JSON.parse(e.data); if (S.msgs.some((x) => x.id === m.id)) return; appendMsg(feed, m); });
  es.addEventListener("del", (e) => { const { id } = JSON.parse(e.data); feed.querySelector(`[data-id="${id}"]`)?.remove(); S.msgs = S.msgs.filter((x) => x.id !== id); });
  es.addEventListener("clear", () => { lastMsg = null; S.msgs = []; refreshMessages(room, feed); });
  es.addEventListener("presence", (e) => { S.online = JSON.parse(e.data); S.renderMeta?.(); });
  es.onerror = () => { /* browser retries automatically */ };
  es.onopen = async () => { try { const { messages } = await api("rooms/messages", { roomId: room.id, after: Math.max(0, ...S.msgs.map((m) => m.seq)) }); for (const m of messages) if (!S.msgs.some((x) => x.id === m.id)) await appendMsg(feed, m); } catch {} };
}

// ---------- dialogs ----------
function newRoomDialog() {
  const name = h("input", { class: "input", placeholder: "e.g. Windows dev box" });
  const hist = h("input", { type: "checkbox", checked: true });
  modal("New room", h("div", {}, ...field("Room name", name), h("div", { class: "sw", style: "margin-top:14px" }, h("div", {}, h("b", {}, "Keep message history"), h("div", { class: "muted", style: "font-size:13px" }, "Encrypted messages are stored so newcomers can catch up.")), hist)), [
    { label: "Cancel" }, { label: "Create", cls: "primary", fn: async () => {
      const { room } = await api("rooms/create", { name: name.value, history: hist.checked });
      S.keys[room.id] = randomKey(); saveKeys(); location.hash = "#/r/" + room.id; setTimeout(() => inviteDialog(room), 400);
    } }]);
}
function joinDialog() {
  const link = h("input", { class: "input", placeholder: "Paste an invite link" });
  modal("Join a room", h("div", {}, ...field("Invite link", link)), [{ label: "Cancel" }, { label: "Join", cls: "primary", fn: async () => {
    const v = link.value.trim(); const m = v.match(/#\/r\/([\w-]+)\?k=([\w-]+)/); if (!m) { toast("That isn't a room invite link", "bad"); return false; }
    location.hash = `#/r/${m[1]}?k=${m[2]}`; } }]);
}
function inviteDialog(room) {
  if (room.kind === "self") {
    return modal("Use on another device", h("div", {}, h("p", {}, "Sign in with your account on the other machine, open ", h("b", {}, "My devices"), " and enter the same passphrase. The Windows CLI works the same way."), h("div", { class: "qrline" }, "nodebridge login " + location.origin + "\nnodebridge room self --pass ...")), [{ label: "Done", cls: "primary" }]);
  }
  const k = S.keys[room.id];
  const url = k ? `${location.origin}/#/r/${room.id}?k=${k}` : "";
  modal("Invite to " + room.name, h("div", {}, h("p", { class: "muted" }, "Anyone with this link who has an account can read this room. The key is in the link after the #, so the server never receives it. Share it over a trusted channel."), k ? h("div", { class: "copybox" }, h("input", { class: "input", readOnly: true, value: url, onfocus: (e) => e.target.select() }), h("button", { class: "btn primary", onclick: () => copy(url, "Invite link copied") }, icon("copy"), "Copy")) : h("p", { class: "err" }, "This device has no key for the room."), h("p", { class: "muted", style: "font-size:13px;margin-top:14px" }, "CLI: ", h("span", { class: "mono" }, "nodebridge join <link>"))), [{ label: "Done", cls: "primary" }]);
}
function roomSettings(room) {
  const name = h("input", { class: "input", value: room.name, disabled: room.kind === "self" });
  const hist = h("input", { type: "checkbox", checked: room.history });
  const mine = room.createdBy === S.user.id || S.user.role === "admin";
  modal("Room settings", h("div", {}, ...field("Name", name), h("div", { class: "sw", style: "margin-top:14px" }, h("b", {}, "Keep history"), hist),
    h("div", { style: "margin-top:16px;display:flex;gap:8px;flex-wrap:wrap" },
      h("button", { class: "btn sm", onclick: async () => { try { const { members } = await api("rooms/members", { roomId: room.id }); toast("Members: " + members.map((m) => m.name).join(", ")); } catch (e) { toast(e.message, "bad"); } } }, icon("users"), "Members"),
      mine ? h("button", { class: "btn sm danger", onclick: async () => { if (confirm("Delete all messages in this room for everyone?")) { await api("rooms/clear", { roomId: room.id }); toast("Cleared", "ok"); } } }, icon("trash"), "Clear messages") : null,
      room.kind !== "self" ? h("button", { class: "btn sm danger", onclick: async () => { if (confirm("Leave this room? You will need the invite link to return.")) { await api("rooms/leave", { roomId: room.id }); delete S.keys[room.id]; saveKeys(); location.hash = "#/"; document.querySelector(".modal-bg")?.remove(); route(); } } }, "Leave room") : null)), [
    { label: "Close" }, mine ? { label: "Save", cls: "primary", fn: async () => { await api("rooms/update", { roomId: room.id, name: name.value, history: hist.checked }); route(); } } : null].filter(Boolean));
}
async function accountDialog() {
  const old = h("input", { class: "input", type: "password", autocomplete: "current-password" }), np = h("input", { class: "input", type: "password", autocomplete: "new-password", placeholder: "10+ characters" });
  const tfa = h("div", {});
  const renderTfa = () => tfa.replaceChildren(S.user.totp
    ? h("div", {}, h("span", { class: "chip ok" }, "2FA is on"), " ", h("button", { class: "btn sm danger", onclick: () => { const pw = prompt("Enter your password to turn off 2FA"); if (pw) api("totp/disable", { password: pw }).then(() => { S.user.totp = false; renderTfa(); toast("2FA off", "ok"); }).catch((e) => toast(e.message, "bad")); } }, "Turn off"))
    : h("button", { class: "btn sm", onclick: async () => { const r = await api("totp/begin"); const code = h("input", { class: "input", placeholder: "6-digit code" }); tfa.replaceChildren(h("p", { class: "muted", style: "font-size:13px" }, "Add this key to your authenticator app (Google Authenticator, 1Password, Authy), then enter the code."), h("div", { class: "qrline" }, r.secret), h("div", { class: "copybox", style: "margin-top:8px" }, code, h("button", { class: "btn primary", onclick: () => api("totp/enable", { code: code.value }).then(() => { S.user.totp = true; renderTfa(); toast("2FA enabled", "ok"); }).catch((e) => toast(e.message, "bad")) }, "Enable"))); } }, icon("shield"), "Enable 2FA"));
  renderTfa();
  const keysBtn = h("button", { class: "btn sm", onclick: () => { const j = JSON.stringify(S.keys); copy(j, "Keys copied"); } }, icon("key"), "Copy my room keys");
  modal("Account & security", h("div", {}, h("p", { class: "muted" }, "Signed in as ", h("b", {}, "@" + S.user.username)), ...field("Two-factor authentication", tfa), ...field("Current password", old), ...field("New password", np), ...field("Room keys on this device", keysBtn)), [
    { label: "Close" }, { label: "Change password", cls: "primary", fn: async () => { await api("password", { old: old.value, password: np.value }); toast("Password changed", "ok"); } }]);
}

// ---------- admin ----------
const ADMIN_TABS = [["overview", "Overview", "home"], ["users", "Users", "users"], ["invites", "Invites", "mail"], ["rooms", "Rooms", "box"], ["files", "Files", "file"], ["audit", "Audit log", "list"], ["settings", "Settings", "gear"]];
async function renderAdmin(tab) {
  S.adminTab = tab;
  const body = h("div", { class: "admin-body" });
  const nav = h("nav", { class: "admin-nav" }, h("div", { class: "brand", style: "padding:6px 8px 14px" }, logoSvg(), "Admin"),
    ...ADMIN_TABS.map(([k, l, i]) => h("div", { class: "nv" + (k === tab ? " on" : ""), onclick: () => (location.hash = "#/admin/" + k) }, icon(i), l)),
    h("div", { style: "flex:1" }), h("div", { class: "nv", onclick: () => (location.hash = "#/") }, icon("send"), "Back to chat"));
  $app.replaceChildren(h("div", { class: "admin" }, nav, body));
  try { await ({ overview: adOverview, users: adUsers, invites: adInvites, rooms: adRooms, files: adFiles, audit: adAudit, settings: adSettings }[tab] || adOverview)(body); }
  catch (e) { body.append(h("p", { class: "err" }, e.message)); }
}
const head = (t, s, ...r) => h("div", { class: "toolbar", style: "margin-top:0" }, h("div", { class: "grow" }, h("h2", {}, t), h("div", { class: "muted" }, s)), ...r);
const table = (cols, rows) => h("table", { class: "tbl" }, h("thead", {}, h("tr", {}, ...cols.map((c) => h("th", {}, c)))), h("tbody", {}, ...rows.map((r) => h("tr", {}, ...r.map((c) => h("td", {}, c))))));
async function adOverview(b) {
  const o = await api("admin/overview");
  const pct = Math.min(100, (o.bytes / (o.totalQuotaMB * 1048576)) * 100);
  b.append(head("Overview", "Service health, usage and limits"),
    h("div", { class: "cards" }, ...[["Users", o.users], ["Rooms", o.rooms], ["Files stored", o.files], ["Logins (24h)", o.logins24h], ["Failed logins (24h)", o.failedLogins24h], ["Locked out now", o.locked]].map(([l, n]) => h("div", { class: "stat" }, h("div", { class: "n" }, n), h("div", { class: "l" }, l)))),
    h("div", { class: "panel" }, h("div", { class: "toolbar", style: "margin:0" }, h("b", { class: "grow" }, "Storage (Filebase bucket)"), h("span", { class: "chip " + (o.storage ? "ok" : "bad") }, o.storage ? "connected" : "not configured")), h("div", { class: "stat", style: "border:0;padding:12px 0 0" }, h("div", { class: "n" }, fmtBytes(o.bytes), h("span", { class: "muted", style: "font-size:16px" }, " of " + o.totalQuotaMB + " MB cap")), h("div", { class: "meter" }, h("i", { style: `width:${pct}%` })))),
    h("div", { class: "panel" }, h("b", {}, "Limits in force"), h("p", { class: "muted" }, `Max file ${o.settings.maxFileMB} MB \u00b7 per-user quota ${o.settings.userQuotaMB} MB \u00b7 files auto-delete after ${o.settings.retentionDays || "never"} days \u00b7 ${o.settings.maxMessages} messages kept per room \u00b7 registration ${o.settings.registrationOpen ? "open" : "invite-only"}`),
      h("div", { class: "toolbar" }, h("button", { class: "btn", onclick: async () => { await api("admin/unlock"); toast("All lockouts cleared", "ok"); route(); } }, icon("refresh"), "Clear all lockouts"))));
}
async function adUsers(b) {
  const { users } = await api("admin/users");
  const reload = () => route();
  const mk = () => { const u = h("input", { class: "input", placeholder: "username" }), n = h("input", { class: "input", placeholder: "Display name" }), p = h("input", { class: "input", type: "text", placeholder: "Temporary password (10+)" }), r = h("select", { class: "select" }, h("option", { value: "member" }, "Member"), h("option", { value: "admin" }, "Admin")); modal("Create user", h("div", {}, ...field("Username", u), ...field("Display name", n), ...field("Password", p), ...field("Role", r)), [{ label: "Cancel" }, { label: "Create", cls: "primary", fn: async () => { await api("admin/user/create", { username: u.value, name: n.value, password: p.value, role: r.value }); reload(); } }]); };
  b.append(head("Users", users.length + " accounts", h("button", { class: "btn primary", onclick: mk }, icon("plus"), "New user")),
    table(["User", "Role", "Status", "Storage", "Last login", ""], users.map((u) => [h("div", {}, h("b", {}, u.name), h("div", { class: "muted mono", style: "font-size:12px" }, "@" + u.username)), h("span", { class: "chip " + (u.role === "admin" ? "grad" : "") }, u.role), h("span", { class: "chip " + (u.disabled ? "bad" : "ok") }, u.disabled ? "disabled" : "active"), fmtBytes(u.bytes), fmtDT(u.lastLogin),
      h("div", { style: "display:flex;gap:6px;flex-wrap:wrap" },
        h("button", { class: "btn sm", onclick: async () => { await api("admin/user/update", { id: u.id, disabled: !u.disabled }).catch((e) => toast(e.message, "bad")); reload(); } }, u.disabled ? "Enable" : "Disable"),
        h("button", { class: "btn sm", onclick: async () => { await api("admin/user/update", { id: u.id, role: u.role === "admin" ? "member" : "admin" }).catch((e) => toast(e.message, "bad")); reload(); } }, u.role === "admin" ? "Make member" : "Make admin"),
        h("button", { class: "btn sm", onclick: () => { const p = prompt("New password for @" + u.username + " (10+ chars)"); if (p) api("admin/user/update", { id: u.id, password: p, unlock: true }).then(() => toast("Password reset", "ok")).catch((e) => toast(e.message, "bad")); } }, "Reset password"),
        u.totp ? h("button", { class: "btn sm", onclick: async () => { await api("admin/user/update", { id: u.id, resetTotp: true }); reload(); } }, "Reset 2FA") : null,
        h("button", { class: "btn sm danger", onclick: async () => { if (confirm("Delete @" + u.username + " and their files?")) { await api("admin/user/delete", { id: u.id }).catch((e) => toast(e.message, "bad")); reload(); } } }, icon("trash")))])));
}
async function adInvites(b) {
  const { invites } = await api("admin/invites");
  const create = () => { const role = h("select", { class: "select" }, h("option", { value: "member" }, "Member"), h("option", { value: "admin" }, "Admin")), max = h("input", { class: "input", type: "number", value: 1, min: 1, max: 100 }), days = h("input", { class: "input", type: "number", value: 7, min: 1, max: 90 });
    modal("Create invite", h("div", {}, ...field("Role", role), ...field("Max uses", max), ...field("Valid for (days)", days)), [{ label: "Cancel" }, { label: "Create", cls: "primary", fn: async () => { const { invite } = await api("admin/invite/create", { role: role.value, max: +max.value, days: +days.value }); const link = `${location.origin}/#/register?code=${invite.code}`; modal("Invite ready", h("div", {}, h("p", { class: "muted" }, "Send this link to the person. It can be used " + invite.max + " time(s)."), h("div", { class: "copybox" }, h("input", { class: "input", readOnly: true, value: link }), h("button", { class: "btn primary", onclick: () => copy(link, "Link copied") }, "Copy"))), [{ label: "Done", cls: "primary", fn: async () => { route(); } }]); } }]); };
  b.append(head("Invites", "Registration is invite-only unless you open it in Settings", h("button", { class: "btn primary", onclick: create }, icon("plus"), "New invite")),
    invites.length ? table(["Code", "Role", "Uses", "Expires", "By", ""], invites.map((i) => [h("span", { class: "mono" }, i.code), i.role, `${i.uses}/${i.max}`, fmtDT(i.expires), i.by, h("div", { style: "display:flex;gap:6px" }, h("button", { class: "btn sm", onclick: () => copy(`${location.origin}/#/register?code=${i.code}`, "Link copied") }, icon("copy"), "Link"), h("button", { class: "btn sm danger", onclick: async () => { await api("admin/invite/revoke", { code: i.code }); route(); } }, "Revoke"))])) : h("div", { class: "panel muted" }, "No active invites."));
}
async function adRooms(b) {
  const { rooms } = await api("admin/rooms");
  b.append(head("Rooms", rooms.length + " rooms. Admins see metadata only, never message content."),
    rooms.length ? table(["Room", "Owner", "Members", "Files", "History", "Created", ""], rooms.map((r) => [h("b", {}, r.name), "@" + r.owner, r.members.join(", "), r.files, r.history ? "on" : "off", fmtDT(r.createdAt), h("div", { style: "display:flex;gap:6px" }, h("button", { class: "btn sm", onclick: async () => { if (confirm("Clear all messages?")) { await api("admin/room/clear", { roomId: r.id }); toast("Cleared", "ok"); } } }, "Clear"), h("button", { class: "btn sm danger", onclick: async () => { if (confirm(`Delete room "${r.name}" and its files?`)) { await api("admin/room/delete", { roomId: r.id }); route(); } } }, icon("trash")))])) : h("div", { class: "panel muted" }, "No rooms yet."));
}
async function adFiles(b) {
  const { files } = await api("admin/files");
  const total = files.reduce((a, f) => a + f.size, 0);
  b.append(head("Files", `${files.length} encrypted objects \u00b7 ${fmtBytes(total)}. Names and contents are encrypted; only size and owner are visible.`),
    files.length ? table(["File ID", "Uploader", "Room", "Size", "Uploaded", "Expires", "State", ""], files.map((f) => [h("span", { class: "mono" }, f.id), "@" + f.by, f.room, fmtBytes(f.size), fmtDT(f.createdAt), f.expiresAt ? fmtDT(f.expiresAt) : "never", h("span", { class: "chip " + (f.ready ? "ok" : "warn") }, f.ready ? "ready" : "pending"), h("button", { class: "btn sm danger", onclick: async () => { if (confirm("Delete this file from the bucket?")) { await api("admin/file/delete", { id: f.id }); route(); } } }, icon("trash"), "Delete")])) : h("div", { class: "panel muted" }, "No files stored."));
}
async function adAudit(b) {
  const q = h("input", { class: "input", placeholder: "Filter (user, action, detail)", style: "max-width:320px", value: sessionStorage.getItem("nb.aq") || "" });
  const wrap = h("div", {});
  const load = async () => { sessionStorage.setItem("nb.aq", q.value); const { audit } = await api("admin/audit", { q: q.value }); wrap.replaceChildren(audit.length ? table(["Time", "Who", "Action", "Detail", "IP"], audit.map((a) => [fmtDT(a.ts), a.who, h("span", { class: "chip " + (/failed/.test(a.action) ? "bad" : /delete|expire/.test(a.action) ? "warn" : "") }, a.action), a.detail, h("span", { class: "mono muted" }, a.ip || "")])) : h("div", { class: "panel muted" }, "No matching entries.")); };
  q.addEventListener("input", () => { clearTimeout(q._t); q._t = setTimeout(load, 250); });
  b.append(head("Audit log", "Last 300 matching events"), h("div", { class: "toolbar" }, q, h("button", { class: "btn", onclick: load }, icon("refresh"), "Refresh")), wrap); await load();
}
async function adSettings(b) {
  const { settings: s } = await api("admin/overview").then((o) => ({ settings: o.settings }));
  const num = (k, l, hint) => [h("label", { class: "f" }, l), h("input", { class: "input", type: "number", min: 0, value: s[k], "data-k": k }), h("div", { class: "muted", style: "font-size:12px;margin-top:4px" }, hint)];
  const chk = (k, l, hint) => h("div", { class: "sw" }, h("div", {}, h("b", {}, l), h("div", { class: "muted", style: "font-size:13px" }, hint)), h("input", { type: "checkbox", checked: s[k], "data-k": k }));
  const form = h("div", { class: "panel" }, h("div", { class: "grid2" }, h("div", {}, ...num("maxFileMB", "Max file size (MB)", "Per upload."), ...num("userQuotaMB", "Per-user quota (MB)", "Total stored per account."), ...num("totalQuotaMB", "Bucket cap (MB)", "Keep below your Filebase plan (free is 5 GB).")), h("div", {}, ...num("retentionDays", "File retention (days)", "0 keeps files until deleted."), ...num("maxMessages", "Messages kept per room", "Older ones are dropped."), chk("registrationOpen", "Open registration", "Anyone can sign up without an invite. Not recommended."), chk("historyDefault", "History on by default", "For new rooms."))),
    h("div", { class: "toolbar" }, h("button", { class: "btn primary", onclick: async () => { const v = {}; form.querySelectorAll("[data-k]").forEach((e) => (v[e.dataset.k] = e.type === "checkbox" ? e.checked : +e.value)); await api("admin/settings", { settings: v }); toast("Settings saved", "ok"); } }, "Save settings")));
  b.append(head("Settings", "Limits and access policy"), form);
}

boot();
