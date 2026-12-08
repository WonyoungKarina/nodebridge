// Small DOM toolkit: element helper, icons, dialogs, toasts, formatting.
import { t, locale, prefs } from "./i18n.js";

export const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "html") e.innerHTML = v;
    else if (k === "style" && typeof v === "string") e.style.cssText = v;
    else if (k in e && k !== "list" && k !== "form") { try { e[k] = v; } catch { e.setAttribute(k, v); } }
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat(9)) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
};

// One stroke family (2px, round caps) for every icon.
const ICONS = {
  send: ["m22 2-7 20-4-9-9-4Z", "M22 2 11 13"],
  clip: ["m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"],
  code: ["m16 18 6-6-6-6", "m8 6-6 6 6 6"],
  plus: ["M5 12h14", "M12 5v14"],
  sun: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z", "M12 2v2", "M12 20v2", "m4.93 4.93 1.41 1.41", "m17.66 17.66 1.41 1.41", "M2 12h2", "M20 12h2", "m6.34 17.66-1.41 1.41", "m19.07 4.93-1.41 1.41"],
  moon: ["M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"],
  lock: ["M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z", "M7 11V7a5 5 0 0 1 10 0v4"],
  copy: ["M8 8h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z", "M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"],
  link: ["M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71", "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"],
  trash: ["M3 6h18", "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6", "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"],
  download: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "m7 10 5 5 5-5", "M12 15V3"],
  upload: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "m17 8-5-5-5 5", "M12 3v12"],
  menu: ["M4 6h16", "M4 12h16", "M4 18h16"],
  logout: ["M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4", "m16 17 5-5-5-5", "M21 12H9"],
  shield: ["M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"],
  users: ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", "M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z", "M22 21v-2a4 4 0 0 0-3-3.87", "M16 3.13a4 4 0 0 1 0 7.75"],
  user: ["M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2", "M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"],
  mail: ["M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z", "m22 7-10 6L2 7"],
  box: ["M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z", "m3.3 7 8.7 5 8.7-5", "M12 22V12"],
  file: ["M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z", "M14 2v4a2 2 0 0 0 2 2h4"],
  list: ["M8 6h13", "M8 12h13", "M8 18h13", "M3 6h.01", "M3 12h.01", "M3 18h.01"],
  sliders: ["M21 4h-7", "M10 4H3", "M21 12h-9", "M8 12H3", "M21 20h-5", "M12 20H3", "M14 2v4", "M8 10v4", "M16 18v4"],
  home: ["M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8", "M3 10a2 2 0 0 1 .71-1.53l7-6a2 2 0 0 1 2.58 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"],
  x: ["M18 6 6 18", "m6 6 12 12"],
  eye: ["M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"],
  refresh: ["M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8", "M21 3v5h-5", "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16", "M8 16H3v5"],
  key: ["m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4", "m21 2-9.6 9.6", "M7.5 10a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z"],
  check: ["M20 6 9 17l-5-5"],
  sidebar: ["M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z", "M9 3v18"],
  checks: ["m9 11 3 3L22 4", "M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"],
  chevR: ["m9 18 6-6-6-6"],
  back: ["m12 19-7-7 7-7", "M19 12H5"],
  globe: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z", "M2 12h20", "M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"],
  bell: ["M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9", "M10.3 21a1.94 1.94 0 0 0 3.4 0"],
  monitor: ["M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z", "M8 21h8", "M12 17v4"],
  phone: ["M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z", "M12 18h.01"],
  db: ["M12 3c4.97 0 9 1.34 9 3s-4.03 3-9 3-9-1.34-9-3 4.03-3 9-3Z", "M3 6v12c0 1.66 4.03 3 9 3s9-1.34 9-3V6", "M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3"],
  clock: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z", "M12 6v6l4 2"],
  server: ["M4 2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z", "M4 14h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2Z", "M6 6h.01", "M6 18h.01"],
  brush: ["m9.06 11.9 8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08", "M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02Z"],
};
export function icon(n, cls = "") {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "icon " + cls); s.setAttribute("aria-hidden", "true");
  for (const d of ICONS[n] || []) { const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); s.append(p); }
  return s;
}
export const logo = () => h("span", { class: "logo", html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h4m10 0h4M7 18a5 5 0 0 1 10 0"/><circle cx="3.5" cy="18" r="1.2"/><circle cx="20.5" cy="18" r="1.2"/><path d="M12 6v7"/></svg>' });

// ---------- formatting ----------
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export function fmtBytes(n) { if (n < 1024) return n + " B"; const u = ["KB", "MB", "GB", "TB"]; let i = -1; do { n /= 1024; i++; } while (n >= 1024 && i < 3); return n.toFixed(n >= 100 ? 0 : 1) + " " + u[i]; }
const h12 = () => prefs().timeFormat === "12";
export const fmtTime = (ts) => new Date(ts).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit", hour12: h12() });
export const fmtDay = (ts) => { const d = new Date(ts), n = new Date(); return d.toDateString() === n.toDateString() ? t("today") : d.toLocaleDateString(locale(), { weekday: "long", month: "short", day: "numeric" }); };
export const fmtDT = (ts) => ts ? new Date(ts).toLocaleString(locale(), { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: h12() }) : t("never");
export function fmtAgo(ts) {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  const rtf = new Intl.RelativeTimeFormat(locale(), { numeric: "auto" });
  if (s < 60) return rtf.format(0, "second");
  if (s < 3600) return rtf.format(-Math.floor(s / 60), "minute");
  if (s < 86400) return rtf.format(-Math.floor(s / 3600), "hour");
  return rtf.format(-Math.floor(s / 86400), "day");
}
const hueOf = (s) => { let x = 0; for (const ch of String(s)) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return x % 360; };
export const initials = (s) => { s = String(s || "?").trim(); const m = s.match(/[\u3400-\u9fff]/); return m ? m[0] : s.slice(0, 2).toUpperCase(); };
export const avatar = (name, size = "") => h("span", { class: "av " + size, style: `--hue:${hueOf(name)}`, "aria-hidden": "true" }, initials(name));

// ---------- toasts ----------
export function toast(msg, kind = "") {
  let box = document.querySelector(".toasts");
  if (!box) { box = h("div", { class: "toasts", role: "status", "aria-live": "polite" }); document.body.append(box); }
  const el = h("div", { class: "toast " + kind }, kind === "ok" ? icon("check") : null, h("span", {}, msg)); box.append(el);
  setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 220); }, 3800);
}
export async function copy(text, label) {
  try { await navigator.clipboard.writeText(text); } catch { const ta = h("textarea", { value: text }); document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
  toast(label || t("copied"), "ok");
}
export function saveBlob(blob, name) { const a = h("a", { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }

// ---------- dialogs (native <dialog>: focus trap, Escape, backdrop) ----------
export function dialog(title, body, actions = [], opts = {}) {
  const dlg = h("dialog", { class: "dlg " + (opts.cls || ""), "aria-label": title });
  const close = () => { try { dlg.close(); } catch {} dlg.remove(); };
  const btns = actions.map((a) => {
    const b = h("button", { class: "btn " + (a.cls || ""), type: "button" }, a.label);
    b.addEventListener("click", async () => {
      if (!a.fn) return close();
      b.disabled = true;
      try { const r = await a.fn(); if (r !== false) close(); } catch (er) { toast(er.message, "bad"); }
      b.disabled = false;
    });
    return b;
  });
  dlg.append(h("div", { class: "dlg-head" }, h("h3", {}, title), h("button", { class: "iconbtn", type: "button", "aria-label": t("close"), onclick: close }, icon("x"))), h("div", { class: "dlg-body" }, body), btns.length ? h("div", { class: "dlg-foot" }, ...btns) : null);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg); dlg.showModal();
  const first = dlg.querySelector("input:not([readonly]),textarea,select"); if (first) first.focus();
  dlg.closeIt = close;
  return dlg;
}
export const confirmDlg = (title, text, okLabel, danger = true) => new Promise((resolve) => {
  let done = false; const fin = (v) => { if (!done) { done = true; resolve(v); } };
  const d = dialog(title, h("p", { class: "dlg-text" }, text), [
    { label: t("cancel"), fn: async () => { fin(false); } },
    { label: okLabel || t("confirm"), cls: danger ? "danger-solid" : "primary", fn: async () => { fin(true); } }]);
  d.addEventListener("close", () => fin(false));
});
export const promptDlg = (title, label, { type = "text", placeholder = "", ok } = {}) => new Promise((resolve) => {
  const inp = h("input", { class: "input", type, placeholder, autocomplete: "off" });
  let done = false; const fin = (v) => { if (!done) { done = true; resolve(v); } };
  const d = dialog(title, h("div", {}, h("label", { class: "f" }, label), inp), [
    { label: t("cancel"), fn: async () => { fin(null); } },
    { label: ok || t("confirm"), cls: "primary", fn: async () => { if (!inp.value) return false; fin(inp.value); } }]);
  d.addEventListener("close", () => fin(null));
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") d.querySelector(".btn.primary")?.click(); });
});

// ---------- form controls ----------
export const field = (label, input, hint) => h("div", { class: "fld" }, h("label", { class: "f" }, label), input, hint ? h("div", { class: "hint" }, hint) : null);
export const toggle = (checked, onchange, label) => {
  const b = h("button", { class: "switch", type: "button", role: "switch", "aria-checked": String(!!checked), "aria-label": label || "" }, h("i"));
  b.addEventListener("click", () => { const v = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", String(v)); onchange?.(v); });
  Object.defineProperty(b, "checked", { get: () => b.getAttribute("aria-checked") === "true", set: (v) => b.setAttribute("aria-checked", String(!!v)) });
  return b;
};
export const segmented = (options, value, onchange, label) => {
  const wrap = h("div", { class: "seg", role: "radiogroup", "aria-label": label || "" });
  const draw = (v) => wrap.querySelectorAll("button").forEach((b) => { const on = b.dataset.v === String(v); b.setAttribute("aria-checked", String(on)); b.tabIndex = on ? 0 : -1; });
  for (const [v, l, ic] of options) wrap.append(h("button", { type: "button", role: "radio", "data-v": String(v), onclick: () => { draw(v); onchange(v); } }, ic ? icon(ic) : null, l));
  draw(value); return wrap;
};
export const select = (options, value, onchange) => {
  const s = h("select", { class: "select" }, ...options.map(([v, l]) => h("option", { value: String(v), selected: String(v) === String(value) }, l)));
  s.addEventListener("change", () => onchange(s.value)); return s;
};
export const numInput = (value, onchange, { min = 0, max = 1e6, step = 1, suffix } = {}) => {
  const i = h("input", { class: "input num", type: "number", min, max, step, value });
  i.addEventListener("change", () => { let v = Number(i.value); if (!Number.isFinite(v)) v = min; v = Math.max(min, Math.min(max, v)); i.value = v; onchange(v); });
  return suffix ? h("span", { class: "withsuffix" }, i, h("span", { class: "sfx" }, suffix)) : i;
};
export const chip = (text, kind = "") => h("span", { class: "chip " + kind }, text);
export const table = (cols, rows) => h("div", { class: "tblwrap" }, h("table", { class: "tbl" }, h("thead", {}, h("tr", {}, ...cols.map((c) => h("th", { scope: "col" }, c)))), h("tbody", {}, ...rows.map((r) => h("tr", {}, ...r.map((c, i) => h("td", { "data-l": cols[i] }, c)))))));
