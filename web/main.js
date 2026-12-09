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
import { t, tn, prefs, setPrefs, initPrefs, applyAppearance, msgOnRight, setServerDefaultLang, getLangPref } from "./i18n.js";
import { h, icon, logo, toast, copy, saveBlob, dialog, confirmDlg, promptDlg, field, toggle, select, chip, avatar, fmtBytes, fmtTime, fmtDay, fmtDT, sleep } from "./ui.js";
import { S, api, saveKeys } from "./state.js";
import { renderSettings } from "./settings.js";
import { renderAdmin } from "./admin.js";
import { renderLink, takeLinkFromHash } from "./links.js";
import { shareDialog, peopleList, renderShare, takeShareFromHash, resumeShare } from "./share.js";

const LANGS = { javascript, typescript, python, bash, powershell, json, yaml, xml, css, sql, go, rust, java, c, cpp, csharp, php, ruby, markdown, dockerfile, ini, diff, plaintext };
for (const [k, v] of Object.entries(LANGS)) hljs.registerLanguage(k, v);
const LANG_LIST = ["auto", ...Object.keys(LANGS)];

const $app = document.getElementById("app");
const decCache = new Map();
const isMobile = () => matchMedia("(max-width:820px)").matches;
S.route = () => route();

// ---------- preference sync ----------
export async function savePrefs(patch) {
  setPrefs(patch);
  if (S.user) { try { const r = await api("prefs/set", { prefs: prefs() }); setPrefs(r.prefs, true); } catch (e) { toast(e.message, "bad"); } }
}
export function cycleTheme() {
  const cur = document.documentElement.dataset.theme;
  savePrefs({ theme: cur === "dark" ? "light" : "dark" });
  route();
}
export async function signOut() { const g = S.user?.guest; try { await api("logout"); } catch {} if (g) { delete S.keys[g.roomId]; saveKeys(); } S.user = null; location.hash = "#/login"; route(); }

// ---------- routing ----------
window.addEventListener("hashchange", route);
async function boot() {
  initPrefs();
  try {
    S.status = await api("status"); setServerDefaultLang(S.status.defaultLang);
    const m = await api("me"); S.user = m.user;
    if (S.user?.prefs) setPrefs(S.user.prefs, true);
  } catch (e) {
    $app.replaceChildren(h("div", { class: "auth" }, h("div", { class: "auth-card" }, h("h1", {}, t("cantReach")), h("p", { class: "sub" }, e.message), h("button", { class: "btn primary", onclick: () => location.reload() }, t("retry")))));
    return;
  }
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
  const rawHash = location.hash.replace(/^#\/?/, "");
  if (rawHash.startsWith("link/")) takeLinkFromHash(rawHash.slice(5));
  if (rawHash.startsWith("s/")) takeShareFromHash(rawHash.slice(2));
  const { parts, q } = parseHash();
  closeStream();
  document.title = S.status?.instanceName || "NodeBridge";
  if (!S.status.setup) return renderAuth("setup");
  if (parts[0] === "link") return renderLink(() => route());
  if (parts[0] === "s") return renderShare(() => route());
  if (parts[0] === "register") return renderAuth("register", q.get("code") || "");
  if (!S.user) {
    if (parts[0] === "r" && parts[1]) sessionStorage.setItem("nb.pending", location.hash);
    return renderAuth("login");
  }
  if (S.user.guest && (parts[0] === "admin" || parts[0] === "settings" || parts[0] === "register")) { location.hash = "#/"; return; }
  if (parts[0] === "admin") { if (S.user.role !== "admin") { location.hash = "#/"; return; } return renderAdmin(parts[1] || "overview"); }
  if (parts[0] === "settings") return renderSettings(parts[1] || (isMobile() ? "" : "profile"));
  await renderApp(parts[0] === "r" ? parts[1] : null, q.get("k"), seq);
}

// ---------- auth ----------
function langSwitch() {
  const cur = getLangPref();
  return select([["default", t("langDefault")], ["zh", "中文"], ["en", "English"], ["auto", t("langAuto")]], cur, (v) => { setPrefs({ lang: v }); route(); });
}
function renderAuth(mode, code = "") {
  const err = h("div", { class: "err", role: "alert" });
  const f = {};
  const inp = (k, type, ph, ac) => (f[k] = h("input", { class: "input", type, placeholder: ph, autocomplete: ac, name: k, id: "f-" + k }));
  const rows = [];
  const fl = (label, k, type, ph, ac) => { rows.push(h("div", { class: "fld" }, h("label", { class: "f", for: "f-" + k }, label), inp(k, type, ph, ac))); };
  if (mode === "register") fl(t("inviteCode"), "invite", "text", t("inviteCodePh"), "off");
  if (mode === "setup") fl(t("setupToken"), "setupToken", "password", t("setupTokenPh"), "off");
  fl(t("username"), "username", "text", "username", "username");
  if (mode !== "login") fl(t("displayName"), "name", "text", t("displayNamePh"), "name");
  fl(t("password"), "password", "password", mode === "login" ? "" : t("pwPh"), mode === "login" ? "current-password" : "new-password");
  const totpRow = h("div", { class: "fld hidden" }, h("label", { class: "f", for: "f-code" }, t("code2fa")), inp("code", "text", t("code2faPh"), "one-time-code"));
  if (code) f.invite.value = code;
  let busy = false;
  const go = async (e) => {
    e?.preventDefault(); if (busy) return; busy = true; err.textContent = "";
    try {
      const body = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.value]));
      const r = await api(mode, body);
      if (r.needTotp) { totpRow.classList.remove("hidden"); f.code.focus(); busy = false; return; }
      S.user = r.user; S.status = await api("status"); if (S.user?.prefs) setPrefs(S.user.prefs, true);
      const pend = sessionStorage.getItem("nb.pending"); sessionStorage.removeItem("nb.pending");
      const target = resumeShare() ? "#/s" : (pend || "#/");
      if (location.hash === target) route(); else location.hash = target;
    } catch (er) { err.textContent = er.message; }
    busy = false;
  };
  const titles = { login: t("loginTitle"), setup: t("setupTitle"), register: t("registerTitle") };
  const subs = { login: t("loginSub"), setup: t("setupSub"), register: t("registerSub") };
  const name = S.status.instanceName || "NodeBridge";
  const card = h("form", { class: "auth-card", onsubmit: go },
    h("h1", {}, titles[mode]), h("p", { class: "sub" }, subs[mode]),
    ...rows, totpRow, err,
    h("button", { class: "btn primary block", type: "submit" }, mode === "login" ? t("signIn") : mode === "setup" ? t("createAdmin") : t("createAccount")),
    mode === "login" && S.status.registrationOpen ? h("p", { class: "auth-foot" }, t("haveInvite"), " ", h("a", { href: "#/register" }, t("createAccount"))) : null,
    mode === "register" ? h("p", { class: "auth-foot" }, h("a", { href: "#/" }, t("backToSignIn"))) : null);
  const aside = h("section", { class: "auth-aside" },
    h("div", { class: "brand" }, logo(), name),
    h("div", { class: "auth-pitch" },
      h("p", { class: "pitch-h" }, t("pitchHead")),
      h("ul", { class: "pitch-list" }, h("li", {}, t("pitch1")), h("li", {}, t("pitch2")), h("li", {}, t("pitch3")))),
    h("p", { class: "pitch-foot" }, icon("lock"), t("e2eNote")));
  const tools = h("div", { class: "auth-tools" }, h("span", { class: "sr" }, t("language")), langSwitch(), h("button", { class: "iconbtn", type: "button", "aria-label": t("toggleTheme"), onclick: () => { cycleTheme(); } }, icon(document.documentElement.dataset.theme === "dark" ? "sun" : "moon")));
  $app.replaceChildren(h("div", { class: "auth" }, aside, h("main", { class: "auth-main" }, tools, card)));
  (f.invite && !f.invite.value ? f.invite : f.setupToken || f.username).focus();
}

// ---------- app shell ----------
async function loadRooms() { S.rooms = (await api("rooms")).rooms; }
const roomAv = (r) => r.kind === "self" ? h("span", { class: "av room-self", "aria-hidden": "true" }, icon("box")) : avatar(r.name);
const roomLabel = (r) => (r.kind === "self" ? t("myDevices") : r.name);

async function renderApp(roomId, keyFromLink, seq) {
  try { await loadRooms(); } catch (e) { toast(e.message, "bad"); }
  if (seq !== S.seq) return;
  if (roomId && keyFromLink) {
    try { await api("rooms/join", { roomId }); S.keys[roomId] = keyFromLink; saveKeys(); await loadRooms(); history.replaceState(null, "", "#/r/" + roomId); toast(t("joinedRoom"), "ok"); } catch (e) { toast(e.message, "bad"); }
  }
  if (!roomId) { const first = S.rooms.find((r) => r.kind === "self") || S.rooms[0]; if (first && (!isMobile() || S.user.guest)) { history.replaceState(null, "", "#/r/" + first.id); roomId = first.id; } }
  if (seq !== S.seq) return;
  S.room = S.rooms.find((r) => r.id === roomId) || null;
  const shell = h("div", { class: "shell" + (!S.room && isMobile() ? " open" : "") + (prefs().sidebarCollapsed ? " collapsed" : "") });
  const scrim = h("div", { class: "scrim", onclick: () => shell.classList.remove("open") });
  const name = S.status.instanceName || "NodeBridge";
  const side = h("aside", { class: "side", "aria-label": t("rooms") },
    h("div", { class: "side-top" }, h("div", { class: "brand" }, logo(), h("span", { class: "bn" }, name)),
      h("button", { class: "iconbtn side-toggle", "aria-label": t("collapseSide"), title: t("collapseSide"), "aria-expanded": String(!prefs().sidebarCollapsed), onclick: (e) => { const c = !shell.classList.contains("collapsed"); shell.classList.toggle("collapsed", c); e.currentTarget.setAttribute("aria-expanded", String(!c)); e.currentTarget.title = e.currentTarget.ariaLabel = t(c ? "expandSide" : "collapseSide"); savePrefs({ sidebarCollapsed: c }); } }, icon("sidebar")),
      h("button", { class: "iconbtn theme-btn", "aria-label": t("toggleTheme"), title: t("toggleTheme"), onclick: cycleTheme }, icon(document.documentElement.dataset.theme === "dark" ? "sun" : "moon"))),
    h("div", { class: "side-actions" + (S.user.guest ? " hidden" : "") }, h("button", { class: "btn primary", title: t("newRoom"), "aria-label": t("newRoom"), onclick: newRoomDialog }, icon("plus"), h("span", { class: "lbl" }, t("newRoom"))), h("button", { class: "btn", title: t("join"), "aria-label": t("join"), onclick: joinDialog }, icon("link"), h("span", { class: "lbl" }, t("join")))),
    h("h2", { class: "sect" }, t("rooms")),
    h("nav", { class: "rooms" }, ...S.rooms.map((r) => h("a", { class: "room" + (S.room?.id === r.id ? " active" : ""), href: "#/r/" + r.id, title: roomLabel(r), "aria-current": S.room?.id === r.id ? "page" : null, onclick: () => shell.classList.remove("open") }, roomAv(r), h("span", { class: "rt" }, h("span", { class: "t" }, roomLabel(r)), h("span", { class: "s" }, r.kind === "self" ? t("yourDevices") : tn("members", r.members) + (r.history ? "" : " · " + t("noHistory"))))))),
    h("div", { class: "side-user" }, avatar(S.user.username, "md"),
      h("div", { class: "nm" }, h("b", {}, S.user.name || S.user.username), h("span", {}, S.user.guest ? t("guestTag") : "@" + S.user.username + (S.user.role === "admin" ? " · " + t("admin") : ""))),
      S.user.guest ? null : h("a", { class: "iconbtn", href: "#/settings", title: t("settings"), "aria-label": t("settings") }, icon("sliders")),
      S.user.role === "admin" ? h("a", { class: "iconbtn", href: "#/admin", title: t("adminConsole"), "aria-label": t("adminConsole") }, icon("shield")) : null,
      h("button", { class: "iconbtn", title: t("signOut"), "aria-label": t("signOut"), onclick: signOut }, icon("logout"))));
  const main = h("main", { class: "main" });
  shell.append(side, scrim, main);
  $app.replaceChildren(shell);
  S.shell = shell;
  const menuBtn = h("button", { class: "iconbtn menu-btn", "aria-label": t("menu"), onclick: () => shell.classList.add("open") }, icon("menu"));
  S.menuBtn = menuBtn;
  if (!S.room) {
    main.append(h("div", { class: "head" }, menuBtn, h("h2", {}, name)),
      h("div", { class: "empty" }, h("div", { class: "empty-in" }, h("h3", {}, t("emptyTitle")), h("p", {}, t("emptyText")), h("button", { class: "btn primary", onclick: newRoomDialog }, icon("plus"), t("createRoom")))));
    return;
  }
  await openRoom(main, menuBtn);
}

// ---------- multi-select ----------
const sel = { on: false, ids: new Set(), update() {} };
function toggleSel(id, el) { sel.ids.has(id) ? sel.ids.delete(id) : sel.ids.add(id); el.classList.toggle("selected", sel.ids.has(id)); el.setAttribute("aria-selected", String(sel.ids.has(id))); sel.update(); }

// ---------- room ----------
function closeStream() { if (S.es) { S.es.close(); S.es = null; } }
const getRoomKey = (room) => (S.keys[room.id] ? importKey(S.keys[room.id]) : null);
let unread = 0;
document.addEventListener("visibilitychange", () => { if (!document.hidden) { unread = 0; document.title = S.status?.instanceName || "NodeBridge"; } });

async function openRoom(main, menuBtn) {
  const room = S.room;
  S.msgs = []; S.online = []; decCache.clear(); lastMsg = null;
  const feed = h("div", { class: "feed", role: "log", "aria-live": "polite", "aria-label": roomLabel(room) });
  const meta = h("div", { class: "meta" });
  const head = h("div", { class: "head" }, menuBtn,
    h("div", { class: "grow" }, h("h2", {}, roomLabel(room)), meta),
    room.kind === "self" ? h("button", { class: "btn sm", onclick: () => inviteDialog(room) }, icon("link"), t("devices")) : room.canShare ? h("button", { class: "btn sm primary", id: "share-btn", onclick: () => shareDialog(room, { invite: inviteDialog }) }, icon("link"), t("share")) : S.user.guest ? null : h("button", { class: "btn sm", onclick: () => inviteDialog(room) }, icon("link"), t("invite")),
    S.user.guest ? null : h("button", { class: "iconbtn", title: t("roomSettings"), "aria-label": t("roomSettings"), onclick: () => roomSettings(room) }, icon("sliders")));
  const selCount = h("b", { class: "selcount" });
  const bAll = h("button", { class: "btn sm", title: t("selectAll"), "aria-label": t("selectAll"), onclick: () => { feed.querySelectorAll(".msg").forEach((el) => { sel.ids.add(el.dataset.id); el.classList.add("selected"); el.setAttribute("aria-selected", "true"); }); sel.update(); } }, icon("check"), h("span", { class: "lbl" }, t("selectAll")));
  const bNone = h("button", { class: "btn sm", title: t("selectNone"), "aria-label": t("selectNone"), onclick: () => clearSel() }, icon("x"), h("span", { class: "lbl" }, t("selectNone")));
  const ordered = async () => { const out = []; for (const m of S.msgs) if (sel.ids.has(m.id)) out.push({ m, p: await decryptMsg(m) }); return out; };
  const bCopy = h("button", { class: "btn sm", onclick: async () => { const items = (await ordered()).filter((x) => x.p.t !== "bad"); if (!items.length) return; copy(items.map(({ p }) => (p.t === "text" ? p.text : p.t === "code" ? p.code : p.t === "file" ? p.name : "")).filter(Boolean).join("\n\n"), t("copiedN")); } }, icon("copy"), h("span", { class: "lbl" }, t("copy")));
  const bDl = h("button", { class: "btn sm", onclick: async () => { const fs = (await ordered()).filter((x) => x.p.t === "file"); for (const { p } of fs) { try { saveBlob(await fetchFile(p), p.name); } catch (e) { toast(e.message, "bad"); } } } }, icon("download"), h("span", { class: "lbl" }, t("download")));
  const bDel = h("button", { class: "btn sm danger", onclick: async () => {
    const items = await ordered(); const mineOnes = items.filter(({ m }) => m.from === S.user.id || S.user.role === "admin");
    if (!mineOnes.length) { toast(t("cantDeleteOthers"), "bad"); return; }
    if (!(await confirmDlg(t("deleteSelected"), tn("deleteSelectedConfirm", mineOnes.length), t("delete")))) return;
    let n = 0; for (const { m, p } of mineOnes) { try { if (p.t === "file") await api("files/delete", { id: p.fid }).catch(() => {}); await api("rooms/delete-message", { roomId: room.id, id: m.id }); sel.ids.delete(m.id); n++; } catch (e) { toast(e.message, "bad"); } }
    toast(tn("deletedN", n), "ok"); sel.update();
  } }, icon("trash"), h("span", { class: "lbl" }, t("delete")));
  const selbar = h("div", { class: "head selbar hidden", role: "toolbar", "aria-label": t("selectMode") }, h("button", { class: "iconbtn", title: t("done"), "aria-label": t("done"), onclick: () => exitSel() }, icon("x")), selCount, h("span", { class: "sp" }), bAll, bNone, bCopy, bDl, bDel);
  const clearSel = () => { sel.ids.clear(); feed.querySelectorAll(".msg.selected").forEach((el) => { el.classList.remove("selected"); el.setAttribute("aria-selected", "false"); }); sel.update(); };
  const exitSel = () => { sel.on = false; clearSel(); feed.classList.remove("selecting"); head.classList.remove("hidden"); selbar.classList.add("hidden"); };
  sel.enter = () => { sel.on = true; feed.classList.add("selecting"); head.classList.add("hidden"); selbar.classList.remove("hidden"); sel.update(); };
  sel.update = async () => { const ids = [...sel.ids].filter((id) => S.msgs.some((m) => m.id === id)); sel.ids = new Set(ids); selCount.textContent = tn("selCount", ids.length); const hasFile = (await ordered()).some((x) => x.p.t === "file"); const none = !ids.length; bCopy.disabled = bDel.disabled = none; bDl.disabled = !hasFile; bNone.disabled = none; };
  sel.ids = new Set(); sel.on = false;
  head.insertBefore(h("button", { class: "iconbtn", title: t("selectMode"), "aria-label": t("selectMode"), onclick: () => sel.enter() }, icon("checks")), head.querySelector(".iconbtn:last-child"));
  main.append(head, selbar, feed);
  const renderMeta = () => meta.replaceChildren(...[chip(t("e2eOn"), "ok"), S.user.guest ? chip(t("guestNote"), "warn") : null, chip(room.history ? t("historyOn") : t("noHistory")),
    prefs().showPresence ? chip(S.online.length ? tn("online", S.online.length) + ": " + S.online.map((o) => o.name).join(", ") : tn("online", 0)) : null].filter(Boolean));
  renderMeta(); S.renderMeta = renderMeta;

  if (!S.keys[room.id]) {
    if (room.kind === "self") { await askSelfPass(room); if (!S.keys[room.id]) { feed.append(h("div", { class: "empty" }, h("div", { class: "empty-in" }, h("h3", {}, t("passNeeded")), h("button", { class: "btn primary", onclick: () => S.route() }, t("enterPass"))))); return; } }
    else { feed.append(h("div", { class: "empty" }, h("div", { class: "empty-in" }, h("h3", {}, t("missingKey")), h("p", {}, t("missingKeyText")), h("button", { class: "btn primary", onclick: () => pasteKeyDialog(room) }, t("enterKey"))))); return; }
  }
  S.cryptoKey = await getRoomKey(room);
  const gperm = S.user.guest?.perm;
  if (gperm === "ro") { main.append(h("div", { class: "roview", id: "ro-note" }, t("guestReadOnly"))); }
  else { const composer = buildComposer(room);
  main.append(composer.queue, composer.el, composer.drop);
  if (gperm !== "nofile") setupDrop(main, composer); }
  await refreshMessages(room, feed);
  if (room.kind === "self" && S.msgs.length && (await Promise.all(S.msgs.map(decryptMsg))).every((p) => p.t === "bad"))
    main.insertBefore(h("div", { class: "keywarn", role: "status" }, icon("lock"), h("span", {}, t("allBadHint")), h("button", { class: "btn sm", onclick: () => { delete S.keys[room.id]; saveKeys(); S.route(); } }, t("reenterPass"))), feed);
  openStream(room, feed);
}
function askSelfPass(room) {
  return new Promise((resolve) => {
    const pass = h("input", { class: "input", type: "password", autocomplete: "off" });
    const d = dialog(t("selfTitle"), h("div", {}, h("p", { class: "dlg-text" }, t("selfInfo")), field(t("passphrase"), pass)), [
      { label: t("notNow"), fn: async () => { resolve(); } },
      { label: t("unlock"), cls: "primary", fn: async () => { if (pass.value.length < 8) { toast(t("pass8"), "bad"); return false; } S.keys[room.id] = await keyFromPassphrase(pass.value, S.user.id); saveKeys(); resolve(); } }]);
    d.addEventListener("close", () => resolve());
    pass.addEventListener("keydown", (e) => { if (e.key === "Enter") d.querySelector(".btn.primary").click(); });
  });
}
function pasteKeyDialog(room) {
  const k = h("input", { class: "input", placeholder: t("pasteKeyPh") });
  dialog(t("roomKey"), field(t("inviteOrKey"), k), [{ label: t("cancel") }, { label: t("useKey"), cls: "primary", fn: async () => { let v = k.value.trim(); const m = v.match(/[?&]k=([\w-]+)/); if (m) v = m[1]; if (!/^[\w-]{40,50}$/.test(v)) { toast(t("notAKey"), "bad"); return false; } S.keys[room.id] = v; saveKeys(); S.route(); } }]);
}

async function decryptMsg(m) {
  if (decCache.has(m.id)) return decCache.get(m.id);
  let p;
  try { p = await decryptJSON(S.cryptoKey, m); } catch { p = { t: "bad" }; }
  decCache.set(m.id, p); return p;
}
async function refreshMessages(room, feed) {
  const { messages } = await api("rooms/messages", { roomId: room.id });
  S.msgs = messages; lastMsg = null;
  feed.replaceChildren();
  if (!messages.length) feed.append(h("div", { class: "empty", id: "emptyfeed" }, h("div", { class: "empty-in" }, h("h3", {}, t("nothingYet")), h("p", {}, t("nothingYetText")))));
  for (const m of messages) await appendMsg(feed, m, true);
  feed.scrollTop = feed.scrollHeight;
}
let lastMsg = null;
function notifyIncoming(m, p, room) {
  const pf = prefs();
  if (pf.sound) beep();
  if (document.hidden) { unread++; document.title = `(${unread}) ${S.status?.instanceName || "NodeBridge"}`; }
  if (pf.notify && "Notification" in window && Notification.permission === "granted" && document.hidden) {
    const preview = p.t === "text" ? p.text.slice(0, 120) : p.t === "code" ? t("sentCode") : p.t === "file" ? t("sentFile") + p.name : t("newMessage");
    try { new Notification(roomLabel(room) + " · " + m.fromName, { body: pf.notifyPreview ? preview : t("newMessage"), tag: "nb-" + room.id, silent: true }); } catch {}
  }
}
let actx;
export function beep() {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain(), n = actx.currentTime;
    o.type = "sine"; o.frequency.setValueAtTime(880, n); o.frequency.exponentialRampToValueAtTime(1320, n + 0.09);
    g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(0.12, n + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, n + 0.22);
    o.connect(g).connect(actx.destination); o.start(n); o.stop(n + 0.24);
  } catch {}
}
async function appendMsg(feed, m, bulk = false) {
  if (feed.querySelector("#emptyfeed")) feed.replaceChildren();
  if (!bulk && S.msgs.every((x) => x.id !== m.id)) S.msgs.push(m);
  if (feed.children.length === 0) lastMsg = null;
  const p = await decryptMsg(m);
  const near = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 140;
  const day = fmtDay(m.ts);
  if (!lastMsg || fmtDay(lastMsg.ts) !== day) feed.append(h("div", { class: "day" }, h("span", {}, day)));
  const cont = lastMsg && lastMsg.from === m.from && m.ts - lastMsg.ts < 180000 && fmtDay(lastMsg.ts) === day;
  lastMsg = m;
  const mine = m.from === S.user.id;
  const body = p.t === "bad" ? h("div", { class: "txt muted" }, icon("lock"), " ", t("cantDecrypt")) : renderPayload(p, m);
  const acts = h("div", { class: "mact" },
    p.t === "text" ? h("button", { class: "iconbtn", title: t("copy"), "aria-label": t("copy"), onclick: () => copy(p.text) }, icon("copy")) : null,
    p.t === "code" ? h("button", { class: "iconbtn", title: t("copyCode"), "aria-label": t("copyCode"), onclick: () => copy(p.code, t("codeCopied")) }, icon("copy")) : null,
    mine || S.user.role === "admin" ? h("button", { class: "iconbtn", title: t("delete"), "aria-label": t("delete"), onclick: async () => { try { if (p.t === "file") await api("files/delete", { id: p.fid }).catch(() => {}); await api("rooms/delete-message", { roomId: S.room.id, id: m.id }); } catch (e) { toast(e.message, "bad"); } } }, icon("trash")) : null);
  const el = h("div", { class: "msg" + (cont ? " cont" : "") + (mine ? " mine" : " oth") + (msgOnRight(mine) ? " onr" : ""), "data-id": m.id, "data-mine": mine ? "1" : "0" },
    mine ? null : cont ? h("span", { class: "av-gap" }) : avatar(m.fromName),
    h("div", { class: "mb" }, cont ? null : h("div", { class: "mh" }, mine ? null : h("b", {}, m.fromName), !mine && m.bot ? h("span", { class: "chip accent gbadge agbadge" }, icon("server"), t("agentBadge")) : !mine && m.g ? h("span", { class: "chip warn gbadge" }, t("guestBadge")) : null, h("time", {}, fmtTime(m.ts)), m.exp ? h("span", { class: "burn" }, icon("clock"), t("disappears") + " " + fmtDT(m.exp)) : null),
      h("div", { class: "bw" }, h("div", { class: "bc" }, body), acts)));
  el.setAttribute("aria-selected", "false");
  el.prepend(h("span", { class: "selbox", "aria-hidden": "true" }, icon("check")));
  el.addEventListener("click", (e) => { if (!sel.on) return; e.preventDefault(); e.stopPropagation(); toggleSel(m.id, el); }, true);
  let lp; const cancelLp = () => clearTimeout(lp);
  el.addEventListener("touchstart", () => { if (sel.on) return; lp = setTimeout(() => { sel.enter(); toggleSel(m.id, el); navigator.vibrate?.(15); }, 550); }, { passive: true });
  ["touchend", "touchmove", "touchcancel"].forEach((ev) => el.addEventListener(ev, cancelLp, { passive: true }));
  feed.append(el);
  if (sel.on && sel.ids.has(m.id)) el.classList.add("selected");
  if (!bulk && (near || mine)) feed.scrollTop = feed.scrollHeight;
  if (!bulk && !mine) notifyIncoming(m, p, S.room);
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
  return h("div", { class: "txt muted" }, t("unsupported"));
}
function codeBlock(p) {
  const code = h("code", { class: "hljs" });
  try { const r = p.lang && p.lang !== "auto" && LANGS[p.lang] ? hljs.highlight(p.code, { language: p.lang }) : hljs.highlightAuto(p.code, Object.keys(LANGS).filter((x) => x !== "plaintext")); code.innerHTML = r.value; p = { ...p, lang: p.lang && p.lang !== "auto" ? p.lang : r.language || "text" }; } catch { code.textContent = p.code; }
  return h("div", { class: "codeblock" }, h("div", { class: "ch" }, h("span", {}, (p.title ? p.title + " · " : "") + p.lang + " · " + tn("lines", p.code.split("\n").length)), h("span", { class: "cact" }, h("button", { class: "btn sm ghost", onclick: () => copy(p.code, t("codeCopied")) }, icon("copy"), t("copy")), h("button", { class: "btn sm ghost", "aria-label": t("download"), title: t("download"), onclick: () => saveBlob(new Blob([p.code]), p.title || "snippet.txt") }, icon("download")))), h("pre", {}, code));
}

// ---------- files ----------
function xhrPut(url, data, onprog, signal) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest(); x.open("PUT", url);
    x.upload.onprogress = (e) => onprog && onprog(e.loaded);
    x.onload = () => (x.status < 300 ? resolve() : reject(new Error(t("uploadFailed") + " (" + x.status + ")")));
    x.onerror = () => reject(new Error(t("uploadNet")));
    signal?.addEventListener("abort", () => { x.abort(); reject(new Error("Cancelled")); });
    x.send(data);
  });
}
async function uploadFile(file, room, ui, ttl = 0) {
  const pf = prefs(), CHUNK = pf.chunkMB * 1024 * 1024;
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const raw = b64e(await crypto.subtle.exportKey("raw", key));
  const chunks = Math.max(1, Math.ceil(file.size / CHUNK));
  const encSize = file.size + chunks * 28;
  const ctrl = ui.ctrl, bar = ui.bar, status = ui.status;
  status.classList.remove("bad"); status.textContent = t("preparing"); bar.style.width = "0%";
  try {
    const init = await api("files/init", { roomId: room.id, size: encSize, chunks, days: pf.fileRetentionDays });
    const prog = new Array(chunks).fill(0);
    const upd = () => { const tot = prog.reduce((a, b) => a + b, 0); const pct = Math.min(100, (tot / encSize) * 100); bar.style.width = pct + "%"; status.textContent = `${t("encUploading")} · ${pct.toFixed(0)}% · ${fmtBytes(file.size)}`; };
    let next = 0;
    const worker = async () => {
      while (next < chunks) {
        const i = next++;
        const buf = await file.slice(i * CHUNK, (i + 1) * CHUNK).arrayBuffer();
        const enc = await encryptChunk(key, buf);
        let tries = 0;
        for (;;) { try { await xhrPut(init.urls[i], enc, (l) => { prog[i] = l; upd(); }, ctrl.signal); break; } catch (e) { if (e.message === "Cancelled" || ++tries >= 3) throw e; prog[i] = 0; await sleep(800 * tries); } }
        prog[i] = enc.length; upd();
      }
    };
    await Promise.all(Array.from({ length: Math.min(pf.uploadConcurrency, chunks) }, worker));
    await api("files/complete", { id: init.id });
    await sendPayload(room, { t: "file", fid: init.id, name: file.name, mime: file.type || "application/octet-stream", size: file.size, chunks, fk: raw }, ttl);
    status.textContent = t("sent"); bar.style.width = "100%";
    return true;
  } catch (e) {
    status.textContent = e.message; status.classList.add("bad"); toast(e.message, "bad");
    return false;
  }
}
async function fetchFile(p, onprog) {
  const g = await api("files/get", { id: p.fid });
  const key = await importKey(p.fk);
  const parts = []; let loaded = 0;
  for (let i = 0; i < g.chunks; i++) {
    let res; for (let k = 0; k < 3; k++) { try { res = await fetch(g.urls[i]); if (res.ok) break; } catch {} await sleep(700); }
    if (!res || !res.ok) throw new Error(t("downloadFailed"));
    const buf = await decryptChunk(key, await res.arrayBuffer());
    parts.push(new Blob([buf])); loaded += buf.byteLength; onprog && onprog(loaded / p.size);
  }
  return new Blob(parts, { type: p.mime });
}
function fileCard(p) {
  const pf = prefs();
  const isImg = /^image\/(png|jpe?g|gif|webp|avif|bmp)$/.test(p.mime);
  const showImg = async (wrap, ph) => {
    try { const blob = await fetchFile(p); const url = URL.createObjectURL(blob); const img = h("img", { src: url, alt: p.name, loading: "lazy" }); ph.replaceWith(img); wrap.classList.remove("pending"); wrap.onclick = () => { const lb = h("div", { class: "lightbox", role: "dialog", "aria-label": p.name, onclick: () => lb.remove() }, h("img", { src: url, alt: p.name })); document.body.append(lb); }; wrap.title = p.name + " · " + fmtBytes(p.size); }
    catch (e) { ph.textContent = e.message; }
  };
  const dl = async (btn, bw, bar) => {
    btn.disabled = true; bw.classList.remove("hidden");
    try {
      if (window.showSaveFilePicker && pf.askSavePath && p.size > 100 * 1048576) {
        const fh = await showSaveFilePicker({ suggestedName: p.name }); const w = await fh.createWritable();
        const g = await api("files/get", { id: p.fid }); const key = await importKey(p.fk); let loaded = 0;
        for (let i = 0; i < g.chunks; i++) { const r = await fetch(g.urls[i]); const buf = await decryptChunk(key, await r.arrayBuffer()); await w.write(buf); loaded += buf.byteLength; bar.style.width = (loaded / p.size) * 100 + "%"; }
        await w.close();
      } else saveBlob(await fetchFile(p, (f) => (bar.style.width = f * 100 + "%")), p.name);
      toast(t("downloaded") + " " + p.name, "ok");
    } catch (e) { if (e.name !== "AbortError") toast(e.message, "bad"); }
    btn.disabled = false; setTimeout(() => bw.classList.add("hidden"), 800);
  };
  if (isImg && pf.autoPreviewImages && p.size < pf.autoPreviewMaxMB * 1048576) {
    const ph = h("div", { class: "ph" }, t("decryptingImage"));
    const wrap = h("div", { class: "imgwrap pending" }, ph);
    showImg(wrap, ph);
    const bar = h("i"), bw = h("div", { class: "bar hidden" }, bar), a = h("button", { class: "linkbtn" }, t("download"));
    a.onclick = () => dl(a, bw, bar);
    return h("div", { class: "imgmsg" }, wrap, h("div", { class: "fs" }, p.name + " · " + fmtBytes(p.size), " ", a), bw);
  }
  const bar = h("i"), bw = h("div", { class: "bar hidden" }, bar), btn = h("button", { class: "btn sm primary" }, icon("download"), t("download"));
  btn.onclick = () => dl(btn, bw, bar);
  const extra = isImg ? h("button", { class: "btn sm", onclick: (e) => { const holder = h("div", { class: "imgwrap pending" }, h("div", { class: "ph" }, t("decryptingImage"))); e.currentTarget.closest(".card").after(holder); e.currentTarget.remove(); showImg(holder, holder.firstChild); } }, icon("eye"), t("preview")) : null;
  const ext = (p.name.split(".").pop() || "file").slice(0, 4).toUpperCase();
  return h("div", { class: "card" }, h("span", { class: "fi" }, ext), h("div", { class: "grow" }, h("div", { class: "fn" }, p.name), h("div", { class: "fs" }, fmtBytes(p.size) + " · " + t("encrypted")), bw), extra, btn);
}

// ---------- composer ----------
async function sendPayload(room, payload, ttl = 0) {
  const e = await encryptJSON(S.cryptoKey, payload);
  await api("rooms/post", { roomId: room.id, iv: e.iv, ct: e.ct, ttl });
}
function buildComposer(room) {
  let mode = "text";
  const ph = () => (mode === "code" ? t("composerCode") : t("composerPh"));
  const ta = h("textarea", { placeholder: ph(), rows: 1, "aria-label": t("composerAria") });
  const lang = h("select", { class: "select sm", "aria-label": t("codeLang") }, ...LANG_LIST.map((l) => h("option", { value: l }, l === "auto" ? t("autoDetect") : l)));
  const title = h("input", { class: "input sm", placeholder: t("filenameOpt"), "aria-label": t("filenameOpt") });
  const ttlOpts = [[0, t("keep")], [3600, t("ttl1h")], [86400, t("ttl1d")], [604800, t("ttl7d")]];
  const ttl = h("select", { class: "select sm", title: t("selfDestruct"), "aria-label": t("selfDestruct") }, ...ttlOpts.map(([v, l]) => h("option", { value: v, selected: v === prefs().defaultTtl }, l)));
  const box = h("div", { class: "cbox" });
  const fileIn = h("input", { type: "file", multiple: true, class: "hidden", onchange: () => { stageFiles([...fileIn.files]); fileIn.value = ""; } });
  const t1 = h("button", { class: "tabbtn", type: "button", role: "tab", onclick: () => setMode("text") }, t("message")), t2 = h("button", { class: "tabbtn", type: "button", role: "tab", onclick: () => setMode("code") }, icon("code"), t("code"));
  const extra = h("div", { class: "cextra hidden" }, lang, title);
  function setMode(m) { mode = m; box.classList.toggle("code", m === "code"); t1.setAttribute("aria-selected", String(m === "text")); t2.setAttribute("aria-selected", String(m === "code")); extra.classList.toggle("hidden", m !== "code"); ta.placeholder = ph(); ta.rows = m === "code" ? 6 : 1; autosize(); ta.focus(); }
  // ---- staging tray: files wait here until Send ----
  const tray = h("div", { class: "queue hidden", role: "list", "aria-label": t("pendingFiles") });
  const staged = []; let sending = false, seq = 0;
  const syncTray = () => tray.classList.toggle("hidden", !staged.length);
  const isImg = (f) => /^image\/(png|jpe?g|gif|webp|avif|bmp)$/i.test(f.type);
  function removeItem(it) { const i = staged.indexOf(it); if (i >= 0) staged.splice(i, 1); if (it.url) URL.revokeObjectURL(it.url); it.el.remove(); syncTray(); }
  function stageFiles(files) {
    if (S.user.guest?.perm === "nofile") { toast(t("guestNoUpload"), "bad"); return; }
    for (const file of files) {
      const it = { file, ctrl: new AbortController(), bar: h("i"), status: h("div", { class: "fs" }, fmtBytes(file.size)) };
      let thumb;
      if (isImg(file)) { it.url = URL.createObjectURL(file); thumb = h("div", { class: "qthumb" }, h("img", { src: it.url, alt: file.name })); }
      else thumb = h("div", { class: "qthumb ic" }, icon("file"));
      const rm = h("button", { class: "qrm", type: "button", title: t("removeAttachment"), "aria-label": t("removeAttachment") + ": " + file.name, onclick: () => { if (sending && it.busy) it.ctrl.abort(); else removeItem(it); } }, icon("x"));
      it.rm = rm;
      it.el = h("div", { class: "qcard", role: "listitem" }, thumb, rm, h("div", { class: "qmeta" }, h("div", { class: "fn", title: file.name }, file.name), it.status), h("div", { class: "bar" }, it.bar));
      staged.push(it); tray.append(it.el);
    }
    syncTray();
  }
  const send = async () => {
    if (sending) return;
    const v = ta.value;
    if (!v.trim() && !staged.length) return;
    sending = true; ta.disabled = true;
    let ok = true;
    for (const it of [...staged]) {
      it.busy = true; it.ctrl = new AbortController(); it.el.classList.add("sending");
      const r = await uploadFile(it.file, room, it, +ttl.value);
      it.busy = false; it.el.classList.remove("sending");
      if (r) setTimeout(() => removeItem(it), 700); else { ok = false; it.el.classList.add("failed"); }
    }
    if (ok && v.trim()) {
      try {
        const payload = mode === "code" ? { t: "code", code: v, lang: lang.value, title: title.value.trim() } : { t: "text", text: v };
        await sendPayload(room, payload, +ttl.value); ta.value = ""; autosize();
      } catch (e) { toast(e.message, "bad"); }
    }
    sending = false; ta.disabled = false; ta.focus();
  };
  const autosize = () => { ta.style.height = "auto"; if (mode === "text") ta.style.height = Math.min(ta.scrollHeight, 220) + "px"; };
  ta.addEventListener("input", autosize);
  ta.addEventListener("keydown", (e) => {
    const mod = e.ctrlKey || e.metaKey;
    const plain = prefs().enterToSend && mode === "text" && !e.shiftKey && !e.isComposing;
    if (e.key === "Enter" && !e.isComposing && (mod || plain)) { e.preventDefault(); send(); }
  });
  ta.addEventListener("paste", (e) => {
    const files = [...(e.clipboardData?.files || [])];
    if (files.length) { e.preventDefault(); stageFiles(files.map((f) => (/^image\.\w+$/.test(f.name) ? new File([f], "shot-" + new Date().toTimeString().slice(0, 8).replace(/:/g, "") + "-" + (++seq) + "." + (f.type.split("/")[1] || "png").replace("jpeg", "jpg"), { type: f.type }) : f))); }
  });
  box.append(ta, h("div", { class: "ctools" }, S.user.guest?.perm === "nofile" ? null : h("button", { class: "iconbtn", type: "button", title: t("attach"), "aria-label": t("attach"), onclick: () => fileIn.click() }, icon("clip")), h("div", { class: "tabs", role: "tablist" }, t1, t2), extra, h("span", { class: "sp" }), ttl, h("button", { class: "btn primary sm", type: "button", onclick: send }, icon("send"), t("send"))), fileIn);
  const comp = { el: h("div", { class: "composer" }, box), queue: tray, stageFiles, drop: h("div", { class: "drop hidden" }, h("span", {}, t("dropHere"))), setMode };
  setMode("text");
  if (!isMobile()) setTimeout(() => ta.focus(), 50);
  return comp;
}
function setupDrop(main, comp) {
  let depth = 0;
  main.addEventListener("dragenter", (e) => { if (e.dataTransfer?.types?.includes("Files")) { depth++; comp.drop.classList.remove("hidden"); } });
  main.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; comp.drop.classList.add("hidden"); } });
  main.addEventListener("dragover", (e) => e.preventDefault());
  main.addEventListener("drop", (e) => { e.preventDefault(); depth = 0; comp.drop.classList.add("hidden"); comp.stageFiles([...e.dataTransfer.files]); });
}

// ---------- realtime ----------
function openStream(room, feed) {
  const es = new EventSource("/api/stream?room=" + room.id);
  S.es = es;
  es.addEventListener("msg", (e) => { const m = JSON.parse(e.data); if (S.msgs.some((x) => x.id === m.id)) return; appendMsg(feed, m); });
  es.addEventListener("del", (e) => { const { id } = JSON.parse(e.data); feed.querySelector(`[data-id="${id}"]`)?.remove(); S.msgs = S.msgs.filter((x) => x.id !== id); });
  es.addEventListener("clear", () => { lastMsg = null; S.msgs = []; refreshMessages(room, feed); });
  es.addEventListener("kicked", () => kickedNow());
  es.addEventListener("presence", (e) => { S.online = JSON.parse(e.data); S.renderMeta?.(); });
  es.onopen = async () => { try { const { messages } = await api("rooms/messages", { roomId: room.id, after: Math.max(0, ...S.msgs.map((m) => m.seq)) }); for (const m of messages) if (!S.msgs.some((x) => x.id === m.id)) await appendMsg(feed, m); } catch {} };
}

// ---------- dialogs ----------
function newRoomDialog() {
  const name = h("input", { class: "input", placeholder: t("roomNamePh") });
  const hist = toggle(prefs().historyDefault, null, t("keepHistory"));
  dialog(t("newRoom"), h("div", {}, field(t("roomName"), name), h("div", { class: "setrow flush" }, h("div", { class: "lbl" }, h("b", {}, t("keepHistory")), h("span", {}, t("keepHistoryHint"))), hist)), [
    { label: t("cancel") }, { label: t("create"), cls: "primary", fn: async () => {
      const { room } = await api("rooms/create", { name: name.value, history: hist.checked });
      S.keys[room.id] = randomKey(); saveKeys(); location.hash = "#/r/" + room.id; setTimeout(() => inviteDialog(room), 400);
    } }]);
}
function joinDialog() {
  const link = h("input", { class: "input", placeholder: t("pasteInvitePh") });
  dialog(t("joinRoom"), field(t("inviteLink"), link), [{ label: t("cancel") }, { label: t("join"), cls: "primary", fn: async () => {
    const v = link.value.trim(); const m = v.match(/#\/r\/([\w-]+)\?k=([\w-]+)/); if (!m) { toast(t("notInvite"), "bad"); return false; }
    location.hash = `#/r/${m[1]}?k=${m[2]}`; } }]);
}
function inviteDialog(room) {
  if (room.kind === "self") {
    return dialog(t("useOtherDevice"), h("div", {}, h("p", { class: "dlg-text" }, t("useOtherDeviceText")), h("pre", { class: "cli" }, "nodebridge login " + location.origin + "\nnodebridge unlock-self")), [{ label: t("done"), cls: "primary" }]);
  }
  const k = S.keys[room.id];
  const url = k ? `${location.origin}/#/r/${room.id}?k=${k}` : "";
  dialog(t("inviteTo") + " " + room.name, h("div", {}, h("p", { class: "dlg-text" }, t("inviteNote")), k ? h("div", { class: "copybox" }, h("input", { class: "input", readOnly: true, value: url, "aria-label": t("inviteLink"), onfocus: (e) => e.target.select() }), h("button", { class: "btn primary", onclick: () => copy(url, t("inviteCopied")) }, icon("copy"), t("copy"))) : h("p", { class: "err" }, t("noKeyHere")), h("p", { class: "hint" }, "CLI: ", h("code", {}, "nodebridge join <link>"))), [{ label: t("done"), cls: "primary" }]);
}
function roomSettings(room) {
  const name = h("input", { class: "input", value: room.kind === "self" ? t("myDevices") : room.name, disabled: room.kind === "self" });
  const hist = toggle(room.history, null, t("keepHistory"));
  const mine = room.createdBy === S.user.id || S.user.role === "admin";
  const membersBox = h("div", { class: "people" });
  peopleList(room, membersBox);
  const d = dialog(t("roomSettings"), h("div", {}, field(t("name"), name), h("div", { class: "setrow flush" }, h("div", { class: "lbl" }, h("b", {}, t("keepHistory")), h("span", {}, t("keepHistoryHint"))), hist), field(t("members"), membersBox),
    h("div", { class: "btnrow" },
      mine ? h("button", { class: "btn sm danger", onclick: async () => { if (await confirmDlg(t("clearMessages"), t("clearConfirm"), t("clearMessages"))) { await api("rooms/clear", { roomId: room.id }); toast(t("cleared"), "ok"); d.closeIt(); } } }, icon("trash"), t("clearMessages")) : null,
      room.kind !== "self" ? h("button", { class: "btn sm danger", onclick: async () => { if (await confirmDlg(t("leaveRoom"), t("leaveConfirm"), t("leaveRoom"))) { await api("rooms/leave", { roomId: room.id }); delete S.keys[room.id]; saveKeys(); d.closeIt(); location.hash = "#/"; S.route(); } } }, t("leaveRoom")) : null)), [
    { label: t("close") }, mine ? { label: t("save"), cls: "primary", fn: async () => { await api("rooms/update", { roomId: room.id, name: room.kind === "self" ? undefined : name.value, history: hist.checked }); S.route(); } } : null].filter(Boolean));
}

function kickedNow() { if (!S.user) return; const g = S.user.guest; if (g) { delete S.keys[g.roomId]; saveKeys(); } closeStream(); S.user = null; location.hash = "#/login"; route(); toast(t("kickedOut"), "bad"); }
setInterval(async () => { // notice when an admin kicks this session
  if (!S.user || document.hidden) return;
  try { const m = await api("me"); if (!m.user && S.user) kickedNow(); } catch {}
}, 15000);
boot();
