// Dedicated settings page: #/settings/<section>
import qrcode from "qrcode-generator";
import { t, tn, prefs, getLangPref, setPrefs, msgOnRight } from "./i18n.js";
import { h, icon, logo, toast, copy, saveBlob, dialog, confirmDlg, promptDlg, field, toggle, segmented, select, numInput, chip, avatar, fmtBytes, fmtDT, fmtAgo, table } from "./ui.js";
import { S, api, saveKeys, deviceOf } from "./state.js";
import { linkSection } from "./links.js";
import { savePrefs, signOut, beep } from "./main.js";
import { renderAgent } from "./agent.js";

const SECTIONS = [
  ["profile", "sProfile", "user"], ["appearance", "sAppearance", "brush"], ["security", "sSecurity", "shield"], ["sessions", "sSessions", "monitor"],
  ["messaging", "sMessaging", "clock"], ["notifications", "sNotifications", "bell"], ["devices", "sDevices", "key"], ["agent", "sAgent", "server"], ["files", "sFiles", "db"], ["data", "sData", "download"], ["instance", "sInstance", "server", true],
];
let flashT;
const flash = () => { const f = document.querySelector(".savedflag"); if (!f) return; f.classList.add("on"); clearTimeout(flashT); flashT = setTimeout(() => f.classList.remove("on"), 1600); };
const pref = async (patch, rerender = false) => { await savePrefs(patch); flash(); if (rerender) S.route(); };

export const setRow = (label, hint, control, id) => h("div", { class: "setrow" }, h("div", { class: "lbl" }, h("b", { id }, label), hint ? h("span", {}, hint) : null), control);
const group = (title, desc, ...rows) => h("section", { class: "sgroup" }, title ? h("h2", {}, title) : null, desc ? h("p", { class: "gdesc" }, desc) : null, h("div", { class: "rows" }, ...rows));

export async function renderSettings(section) {
  const items = SECTIONS.filter((s) => !s[3] || S.user.role === "admin");
  const valid = items.some((s) => s[0] === section);
  if (section && !valid) { location.hash = "#/settings"; return; }
  const nav = h("nav", { class: "snav", "aria-label": t("settings") },
    h("a", { class: "backlink", href: "#/" }, icon("back"), t("backToChat")),
    h("div", { class: "snav-title" }, logo(), h("h1", {}, t("settings"))),
    h("ul", {}, ...items.map(([id, key, ic]) => h("li", {}, h("a", { href: "#/settings/" + id, class: section === id ? "on" : "", "aria-current": section === id ? "page" : null }, icon(ic), h("span", {}, t(key)), icon("chevR", "go"))))),
    h("div", { class: "snav-foot" }, h("button", { class: "btn ghost sm", onclick: signOut }, icon("logout"), t("signOut"))));
  const body = h("div", { class: "sbody" });
  const root = h("div", { class: "settings" + (section ? " has-section" : "") }, nav, h("main", { class: "scontent" }, body));
  document.getElementById("app").replaceChildren(root);
  if (!section) return;
  const meta = items.find((s) => s[0] === section);
  body.append(h("header", { class: "shead" }, h("a", { class: "iconbtn mback", href: "#/settings", "aria-label": t("back") }, icon("back")), h("h1", {}, t(meta[1])), h("span", { class: "savedflag", role: "status" }, icon("check"), t("saved"))));
  const content = h("div", { class: "scols" });
  body.append(content);
  try { await SEC[section](content); } catch (e) { content.append(h("p", { class: "err" }, e.message)); }
}

// ---------- sections ----------
const SEC = {
  agent: (el) => renderAgent(el),
  async profile(el) {
    const name = h("input", { class: "input", value: S.user.name || "", maxLength: 60, autocomplete: "name" });
    el.append(
      h("section", { class: "sgroup idcard" }, avatar(S.user.name || S.user.username, "xl"), h("div", {}, h("div", { class: "idname" }, S.user.name || S.user.username), h("div", { class: "idsub" }, "@" + S.user.username), h("div", { class: "idchips" }, chip(S.user.role === "admin" ? t("admin") : t("member"), S.user.role === "admin" ? "accent" : ""), S.user.totp ? chip(t("tfaOn"), "ok") : chip(t("tfaOff"), "warn")))),
      group(t("pProfile"), t("pProfileDesc"),
        h("div", { class: "formrow" }, field(t("displayName"), name, t("displayNameHint")), h("button", { class: "btn primary", onclick: async (e) => { e.currentTarget.disabled = true; try { const r = await api("profile", { name: name.value }); S.user = { ...S.user, ...r.user }; flash(); toast(t("profileSaved"), "ok"); S.route(); } catch (er) { toast(er.message, "bad"); e.currentTarget.disabled = false; } } }, t("save"))),
        setRow(t("username"), t("usernameHint"), h("code", { class: "pill" }, "@" + S.user.username)),
        setRow(t("role"), null, chip(S.user.role === "admin" ? t("admin") : t("member"))),
        setRow(t("instance"), null, h("span", { class: "muted" }, S.status.instanceName || "NodeBridge"))));
  },

  async appearance(el) {
    const pf = prefs();
    const swatch = (k, hue) => h("button", { class: "swatch", type: "button", role: "radio", "aria-checked": String(pf.accent === k), "aria-label": t("accent_" + k), title: t("accent_" + k), style: `--sw:${hue}`, onclick: () => pref({ accent: k }, true) }, h("i"));
    const preview = h("div", { class: "preview", "aria-label": t("preview") },
      h("div", { class: "msg oth" + (msgOnRight(false) ? " onr" : ""), "data-mine": "0" }, avatar("Ada"), h("div", { class: "mb" }, h("div", { class: "mh" }, h("b", {}, "Ada"), h("time", {}, "10:24")), h("div", { class: "bw" }, h("div", { class: "bc" }, h("div", { class: "txt" }, t("previewMsg")))))),
      h("div", { class: "msg mine" + (msgOnRight(true) ? " onr" : ""), "data-mine": "1" }, h("div", { class: "mb" }, h("div", { class: "mh" }, h("time", {}, "10:25")), h("div", { class: "bw" }, h("div", { class: "bc" }, h("div", { class: "txt" }, t("previewMsg2")))))),
      h("div", { class: "codeblock" }, h("div", { class: "ch" }, h("span", {}, "bash · 1"), h("span", { class: "btn sm ghost" }, icon("copy"), t("copy"))), h("pre", {}, h("code", { class: "hljs" }, h("span", { class: "hljs-built_in" }, "nodebridge"), " send ", h("span", { class: "hljs-string" }, '"' + t("previewCode") + '"')))));
    el.append(
      group(t("pLanguage"), t("pLanguageDesc"), setRow(t("language"), t("languageHint"), segmented([["default", t("langDefault")], ["zh", "中文"], ["en", "English"], ["auto", t("langAuto")]], getLangPref(), (v) => pref({ lang: v }, true), t("language")))),
      group(t("pTheme"), null,
        setRow(t("theme"), null, segmented([["system", t("themeSystem"), "monitor"], ["light", t("themeLight"), "sun"], ["dark", t("themeDark"), "moon"]], pf.theme, (v) => pref({ theme: v }, true), t("theme"))),
        setRow(t("accent"), t("accentHint"), h("div", { class: "swatches", role: "radiogroup", "aria-label": t("accent") }, swatch("signal", "oklch(0.68 0.17 45)"), swatch("teal", "oklch(0.68 0.11 190)"), swatch("blue", "oklch(0.66 0.14 250)"), swatch("green", "oklch(0.7 0.15 150)"), swatch("rose", "oklch(0.66 0.18 8)")))),
      group(t("pLayout"), null,
        setRow(t("mySide"), t("mySideHint"), segmented([["left", t("sideLeft")], ["right", t("sideRight")]], pf.mySide, (v) => pref({ mySide: v }), t("mySide"))),
        setRow(t("density"), t("densityHint"), segmented([["comfortable", t("densityComfortable")], ["compact", t("densityCompact")]], pf.density, (v) => pref({ density: v }), t("density"))),
        setRow(t("fontSize"), null, segmented([["s", t("fsSmall")], ["m", t("fsMedium")], ["l", t("fsLarge")]], pf.fontSize, (v) => pref({ fontSize: v }), t("fontSize"))),
        setRow(t("timeFormat"), null, segmented([["24", "24 " + t("hourShort")], ["12", "12 " + t("hourShort")]], pf.timeFormat, (v) => pref({ timeFormat: v }), t("timeFormat"))),
        setRow(t("reduceMotion"), t("reduceMotionHint"), toggle(pf.reduceMotion, (v) => pref({ reduceMotion: v }), t("reduceMotion")))),
      group(t("preview"), null, preview));
  },

  async security(el) {
    const old = h("input", { class: "input", type: "password", autocomplete: "current-password", id: "pw-old" });
    const np = h("input", { class: "input", type: "password", autocomplete: "new-password", id: "pw-new", placeholder: t("pwPh") });
    const np2 = h("input", { class: "input", type: "password", autocomplete: "new-password", id: "pw-new2" });
    const tfa = h("div", { class: "tfa" });
    const renderTfa = () => {
      if (S.user.totp) {
        tfa.replaceChildren(h("div", { class: "tfa-on" }, chip(t("tfaOn"), "ok"), h("p", { class: "gdesc" }, t("tfaOnText")), h("button", { class: "btn danger", onclick: async () => { const pw = await promptDlg(t("tfaDisable"), t("tfaDisablePrompt"), { type: "password", ok: t("tfaDisable") }); if (pw) api("totp/disable", { password: pw }).then(() => { S.user.totp = false; flash(); toast(t("tfaDisabled"), "ok"); renderTfa(); }).catch((e) => toast(e.message, "bad")); } }, t("tfaDisable"))));
      } else {
        tfa.replaceChildren(h("div", { class: "tfa-off" }, chip(t("tfaOff"), "warn"), h("p", { class: "gdesc" }, t("tfaOffText")), h("button", { class: "btn primary", onclick: async () => {
          const r = await api("totp/begin"); const code = h("input", { class: "input", placeholder: t("code2faPh"), inputMode: "numeric", autocomplete: "one-time-code", maxLength: 6 });
          const qr = qrcode(0, "M"); qr.addData(r.uri); qr.make();
          tfa.replaceChildren(h("div", { class: "tfa-setup" }, h("div", { class: "qr", html: qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }), role: "img", "aria-label": "QR" }), h("div", { class: "grow" }, h("p", { class: "gdesc" }, t("tfaScan")), h("code", { class: "secret" }, r.secret), h("div", { class: "copybox" }, code, h("button", { class: "btn primary", onclick: () => api("totp/enable", { code: code.value }).then(() => { S.user.totp = true; flash(); toast(t("tfaEnabled"), "ok"); renderTfa(); }).catch((e) => toast(e.message, "bad")) }, t("tfaEnable"))), h("button", { class: "btn ghost sm", onclick: renderTfa }, t("cancel")))));
        } }, icon("shield"), t("tfaSetup"))));
      }
    };
    renderTfa();
    el.append(
      group(t("pPassword"), t("pPasswordDesc"),
        h("form", { class: "pwform", onsubmit: async (e) => { e.preventDefault(); if (np.value !== np2.value) return toast(t("pwMismatch"), "bad"); try { await api("password", { old: old.value, password: np.value }); old.value = np.value = np2.value = ""; flash(); toast(t("pwChanged"), "ok"); } catch (er) { toast(er.message, "bad"); } } },
          field(t("currentPw"), old), field(t("newPw"), np), field(t("repeatPw"), np2), h("div", { class: "btnrow" }, h("button", { class: "btn primary", type: "submit" }, t("changePw"))))),
      group(t("pTfa"), t("pTfaDesc"), tfa));
    await linkSection(el, flash);
  },

  async sessions(el) {
    const list = h("div", { class: "sess" });
    const load = async () => {
      const { sessions } = await api("sessions");
      const others = sessions.filter((s) => !s.current);
      list.replaceChildren(
        ...sessions.map((s) => { const d = deviceOf(s.ua); return h("div", { class: "sessrow" + (s.current ? " cur" : "") }, h("span", { class: "dev" }, icon(d.kind)), h("div", { class: "grow" }, h("div", { class: "sname" }, d.label, h("span", { class: "chip " + (s.via === "link" ? "warn" : "") }, s.via === "link" ? t("viaLink") : t("viaPassword")), s.current ? chip(t("thisDevice"), "accent") : null), h("div", { class: "ssub" }, (s.lastIp || s.ip || "?") + " · " + t("lastActive") + " " + fmtAgo(s.last) + " · " + t("signedIn") + " " + fmtDT(s.created))),
          s.current ? null : h("button", { class: "btn sm danger", onclick: async () => { await api("sessions/revoke", { id: s.id }); toast(t("sessionRevoked"), "ok"); load(); } }, t("revoke"))); }),
        others.length ? h("div", { class: "btnrow" }, h("button", { class: "btn danger", onclick: async () => { if (await confirmDlg(t("revokeOthers"), t("revokeOthersConfirm"), t("revokeOthers"))) { await api("sessions/revoke", { id: "others" }); toast(t("sessionRevoked"), "ok"); load(); } } }, icon("logout"), t("revokeOthers"))) : h("p", { class: "gdesc" }, t("noOtherSessions")));
    };
    el.append(group(t("pSessions"), t("pSessionsDesc"), list)); await load();
  },

  async messaging(el) {
    const pf = prefs();
    el.append(
      group(t("pHistory"), t("pHistoryDesc"),
        setRow(t("historyDefault"), t("historyDefaultHint"), toggle(pf.historyDefault, (v) => pref({ historyDefault: v }), t("historyDefault"))),
        setRow(t("defaultTtl"), t("defaultTtlHint"), select([[0, t("keep")], [3600, t("ttl1h")], [86400, t("ttl1d")], [604800, t("ttl7d")]], pf.defaultTtl, (v) => pref({ defaultTtl: +v })))),
      group(t("pComposer"), null,
        setRow(t("enterToSend"), pf.enterToSend ? t("enterToSendOn") : t("enterToSendOff"), toggle(pf.enterToSend, (v) => pref({ enterToSend: v }, true), t("enterToSend"))),
        setRow(t("showPresence"), t("showPresenceHint"), toggle(pf.showPresence, (v) => pref({ showPresence: v }), t("showPresence")))));
  },

  async notifications(el) {
    const pf = prefs();
    const perm = "Notification" in window ? Notification.permission : "unsupported";
    const permChip = chip(perm === "granted" ? t("permGranted") : perm === "denied" ? t("permDenied") : perm === "unsupported" ? t("permUnsupported") : t("permAsk"), perm === "granted" ? "ok" : perm === "denied" ? "bad" : "");
    el.append(
      group(t("pSound"), null,
        setRow(t("soundOn"), t("soundHint"), h("div", { class: "inline" }, h("button", { class: "btn sm", onclick: beep }, t("soundTest")), toggle(pf.sound, (v) => pref({ sound: v }), t("soundOn"))))),
      group(t("pDesktop"), t("pDesktopDesc"),
        setRow(t("notifyOn"), null, h("div", { class: "inline" }, permChip, toggle(pf.notify && perm === "granted", async (v) => {
          if (v && "Notification" in window && Notification.permission !== "granted") { const r = await Notification.requestPermission(); if (r !== "granted") { toast(t("permDeniedToast"), "bad"); S.route(); return; } }
          await pref({ notify: v }, true);
        }, t("notifyOn")))),
        setRow(t("notifyPreview"), t("notifyPreviewHint"), toggle(pf.notifyPreview, (v) => pref({ notifyPreview: v }), t("notifyPreview")))));
  },

  async devices(el) {
    const { rooms } = await api("rooms"); S.rooms = rooms;
    const dv = deviceOf(navigator.userAgent);
    const have = rooms.filter((r) => S.keys[r.id]).length;
    const keyTable = table([t("room"), t("keyStatus"), ""], rooms.map((r) => [h("b", {}, r.kind === "self" ? t("myDevices") : r.name), S.keys[r.id] ? chip(t("keyHere"), "ok") : chip(t("keyMissing"), "warn"),
      S.keys[r.id] ? h("button", { class: "btn sm danger", onclick: async () => { if (await confirmDlg(t("removeKey"), t("removeKeyConfirm"), t("removeKey"))) { delete S.keys[r.id]; saveKeys(); flash(); S.route(); } } }, t("removeKey")) : ""]));
    const imp = h("textarea", { class: "input", rows: 3, placeholder: '{"roomId":"key"}' });
    el.append(
      group(t("pThisDevice"), null, setRow(dv.label, navigator.userAgent.slice(0, 80) + "…", h("div", { class: "inline" }, icon(dv.kind), chip(tn("keysHere", have), have ? "ok" : ""))), setRow(t("origin"), t("originHint"), h("code", { class: "pill" }, location.origin))),
      group(t("pKeys"), t("pKeysDesc"), keyTable,
        h("div", { class: "btnrow" }, h("button", { class: "btn", onclick: () => copy(JSON.stringify(S.keys), t("keysCopied")) }, icon("copy"), t("copyKeys")))),
      group(t("pImportKeys"), t("pImportKeysDesc"), imp, h("div", { class: "btnrow" }, h("button", { class: "btn primary", onclick: () => { try { const o = JSON.parse(imp.value); let n = 0; for (const [k, v] of Object.entries(o)) if (/^[\w-]{3,40}$/.test(k) && /^[\w-]{40,50}$/.test(v)) { S.keys[k] = v; n++; } if (!n) throw 0; saveKeys(); flash(); toast(tn("keysImported", n), "ok"); S.route(); } catch { toast(t("badKeysJson"), "bad"); } } }, icon("upload"), t("importKeys")))),
      group(t("pCli"), t("pCliDesc"), h("pre", { class: "cli" }, `curl -O ${location.origin}/nodebridge.mjs\nnode nodebridge.mjs login ${location.origin}\nnode nodebridge.mjs rooms\nnode nodebridge.mjs send <room> "hello"`)));
  },

  async files(el) {
    const pf = prefs(), lim = S.status.limits || {};
    const ex = await api("export");
    const used = ex.files.reduce((a, f) => a + f.size, 0), quota = (lim.userQuotaMB || 0) * 1048576;
    const nameOf = (id) => { const r = S.rooms.find((x) => x.id === id); return r ? (r.kind === "self" ? t("myDevices") : r.name) : id.slice(0, 6); };
    if (!S.rooms.length) S.rooms = (await api("rooms")).rooms;
    const flist = ex.files.length ? table([t("room"), t("size"), t("uploaded"), t("expires"), ""], ex.files.map((f) => [nameOf(f.roomId), fmtBytes(f.size), fmtDT(f.createdAt), f.expiresAt ? fmtDT(f.expiresAt) : t("never"), h("button", { class: "btn sm danger", "aria-label": t("delete"), onclick: async () => { if (await confirmDlg(t("deleteFile"), t("deleteFileConfirm"), t("delete"))) { await api("files/delete", { id: f.id }); S.route(); } } }, icon("trash"))])) : h("p", { class: "gdesc" }, t("noFiles"));
    const cap = lim.retentionDays ? tn("daysMax", lim.retentionDays) : t("noInstanceCap");
    el.append(
      group(t("pUsage"), null, h("div", { class: "usage" }, h("div", { class: "usage-n" }, fmtBytes(used), quota ? h("span", {}, " / " + fmtBytes(quota)) : null), quota ? h("div", { class: "meter" }, h("i", { style: `width:${Math.min(100, (used / quota) * 100)}%` })) : null, h("div", { class: "hint" }, tn("filesCount", ex.files.length) + (lim.maxFileMB ? " · " + t("maxFile") + " " + lim.maxFileMB + " MB" : "")))),
      group(t("pFileExpiry"), t("pFileExpiryDesc"), setRow(t("fileRetention"), t("fileRetentionHint") + " " + cap, numInput(pf.fileRetentionDays, (v) => pref({ fileRetentionDays: v }), { min: 0, max: 3650, suffix: t("days") }))),
      group(t("pPreview"), null,
        setRow(t("autoPreview"), t("autoPreviewHint"), toggle(pf.autoPreviewImages, (v) => pref({ autoPreviewImages: v }), t("autoPreview"))),
        setRow(t("autoPreviewMax"), null, numInput(pf.autoPreviewMaxMB, (v) => pref({ autoPreviewMaxMB: v }), { min: 1, max: 100, suffix: "MB" }))),
      group(t("pTransfer"), t("pTransferDesc"),
        setRow(t("uploadConc"), t("uploadConcHint"), numInput(pf.uploadConcurrency, (v) => pref({ uploadConcurrency: v }), { min: 1, max: 6 })),
        setRow(t("chunkSize"), t("chunkSizeHint"), select([[4, "4 MB"], [8, "8 MB"], [16, "16 MB"], [32, "32 MB"]], pf.chunkMB, (v) => pref({ chunkMB: +v }))),
        setRow(t("askSave"), t("askSaveHint"), toggle(pf.askSavePath, (v) => pref({ askSavePath: v }), t("askSave")))),
      group(t("pMyFiles"), t("pMyFilesDesc"), flist));
  },

  async data(el) {
    const withKeys = toggle(false, null, t("includeKeys"));
    el.append(
      group(t("pExport"), t("pExportDesc"),
        setRow(t("includeKeys"), t("includeKeysHint"), withKeys),
        h("div", { class: "btnrow" }, h("button", { class: "btn primary", onclick: async (e) => { e.currentTarget.disabled = true; try { const ex = await api("export"); const out = { app: "NodeBridge", exportedAt: new Date().toISOString(), ...ex, ...(withKeys.checked ? { roomKeys: S.keys } : {}) }; saveBlob(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }), `nodebridge-export-${new Date().toISOString().slice(0, 10)}.json`); flash(); toast(t("exported"), "ok"); } catch (er) { toast(er.message, "bad"); } e.currentTarget.disabled = false; } }, icon("download"), t("exportData")))),
      group(t("pWhatExport"), null, h("ul", { class: "plain" }, h("li", {}, t("exp1")), h("li", {}, t("exp2")), h("li", {}, t("exp3")), h("li", {}, t("exp4")))),
      group(t("pLocal"), t("pLocalDesc"), h("div", { class: "btnrow" }, h("button", { class: "btn danger", onclick: async () => { if (await confirmDlg(t("clearLocal"), t("clearLocalConfirm"), t("clearLocal"))) { localStorage.removeItem("nb.keys"); localStorage.removeItem("nb.prefs"); await signOut(); location.reload(); } } }, icon("trash"), t("clearLocal")))));
  },

  async instance(el) { await instanceForm(el); },
};

// Shared by the settings page and the admin console.
export async function instanceForm(el) {
  const o = await api("admin/overview"); const s = { ...o.settings };
  const set = (k) => (v) => { s[k] = typeof v === "string" && !isNaN(v) && v !== "" && k !== "instanceName" && k !== "defaultLang" ? +v : v; };
  const name = h("input", { class: "input", value: s.instanceName, maxLength: 40 }); name.addEventListener("input", () => (s.instanceName = name.value));
  el.append(
    group(t("pInstance"), t("pInstanceDesc"),
      setRow(t("instanceName"), t("instanceNameHint"), name),
      setRow(t("defaultLang"), t("defaultLangHint"), segmented([["zh", "中文"], ["en", "English"]], s.defaultLang, set("defaultLang"), t("defaultLang"))),
      setRow(t("storage"), null, chip(o.storage ? t("connected") : t("notConfigured"), o.storage ? "ok" : "bad"))),
    group(t("pAccess"), null,
      setRow(t("openReg"), t("openRegHint"), toggle(s.registrationOpen, set("registrationOpen"), t("openReg"))),
      setRow(t("sessionHours"), t("sessionHoursHint"), numInput(s.sessionHours, set("sessionHours"), { min: 1, max: 720, suffix: t("hours") })),
      setRow(t("roomLinks"), t("roomLinksHint"), segmented([["off", t("rlOff")], ["admins", t("rlAdmins")], ["owners", t("rlOwners")], ["all", t("rlAll")]], s.roomLinks, set("roomLinks"), t("roomLinks"))),
      setRow(t("guestEntry"), t("guestEntryHint"), toggle(s.guestEntry !== false, set("guestEntry"), t("guestEntry"))),
      setRow(t("guestHoursMax"), null, numInput(s.guestSessionHoursMax, set("guestSessionHoursMax"), { min: 1, max: 720, suffix: t("hours") })),
      setRow(t("linkMode"), t("linkModeHint"), segmented([["off", t("modeOff")], ["admins", t("modeAdmins")], ["all", t("modeAll")]], s.linkLogin, set("linkLogin"), t("linkMode"))),
      setRow(t("linkTotpBypass"), t("linkTotpBypassHint"), toggle(!!s.linkTotpBypass, set("linkTotpBypass"), t("linkTotpBypass"))),
      setRow(t("linkSessionHoursCap"), t("linkSessionHoursCapHint"), numInput(s.linkSessionHours, set("linkSessionHours"), { min: 1, max: 720, suffix: t("hours") })),
      setRow(t("historyDefaultNew"), t("historyDefaultNewHint"), toggle(s.historyDefault, set("historyDefault"), t("historyDefaultNew")))),
    group(t("pLimits"), t("pLimitsDesc"),
      setRow(t("maxFileSize"), t("maxFileSizeHint"), numInput(s.maxFileMB, set("maxFileMB"), { min: 1, max: 100000, suffix: "MB" })),
      setRow(t("userQuota"), t("userQuotaHint"), numInput(s.userQuotaMB, set("userQuotaMB"), { min: 1, max: 1000000, suffix: "MB" })),
      setRow(t("bucketCap"), t("bucketCapHint"), numInput(s.totalQuotaMB, set("totalQuotaMB"), { min: 1, max: 10000000, suffix: "MB" })),
      setRow(t("retention"), t("retentionHint"), numInput(s.retentionDays, set("retentionDays"), { min: 0, max: 3650, suffix: t("days") })),
      setRow(t("maxMessages"), t("maxMessagesHint"), numInput(s.maxMessages, set("maxMessages"), { min: 10, max: 100000 }))),
    h("div", { class: "btnrow sticky" },
      h("button", { class: "btn primary", onclick: async (e) => { e.currentTarget.disabled = true; try { await api("admin/settings", { settings: s }); S.status = await api("status"); flash(); toast(t("settingsSaved"), "ok"); } catch (er) { toast(er.message, "bad"); } e.currentTarget.disabled = false; } }, t("saveSettings")),
      h("button", { class: "btn", onclick: async () => { await api("admin/unlock"); toast(t("lockoutsCleared"), "ok"); } }, icon("refresh"), t("clearLockouts"))));
}
