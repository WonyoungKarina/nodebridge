// One-time login links: creation dialog, list, and the redeem page.
import qrcode from "qrcode-generator";
import { t } from "./i18n.js";
import { h, icon, logo, toast, copy, dialog, confirmDlg, field, select, chip, fmtDT, table } from "./ui.js";
import { S, api, saveKeys } from "./state.js";
import { b64e, b64d } from "./crypto.js";

const te = new TextEncoder(), td = new TextDecoder();
const check = (id, label, hint, checked = false) => {
  const i = h("input", { type: "checkbox", id, checked });
  return { i, row: h("label", { class: "chk", for: id }, i, h("span", {}, h("b", {}, label), hint ? h("em", {}, hint) : null)) };
};

export function linkDialog(onDone) {
  const optIn = check("lk-optin", t("linkOptIn"), t("linkOptInHint"));
  const ttl = select([[10, t("ttl10m")], [60, t("ttl1hr")], [1440, t("ttl24h")]], 10, () => {});
  const sh = select([[1, t("hrs", { n: 1 })], [4, t("hrs", { n: 4 })], [12, t("hrs", { n: 12 })]], 1, () => {});
  const skip = S.user.totp && S.user.linkTotpBypass ? check("lk-skip", t("linkSkipTotp"), t("linkSkipTotpHint")) : null;
  const keys = check("lk-keys", t("linkKeys"), t("linkKeysWarn"));
  keys.row.classList.add("warnrow");
  const pw = h("input", { class: "input", type: "password", autocomplete: "current-password", id: "lk-pw" });
  const body = h("div", { class: "linkform" }, optIn.row, field(t("linkTtl"), ttl), field(t("linkSessHours"), sh, t("linkSessHoursHint")), skip?.row, keys.row, field(t("linkConfirmPw"), pw));
  dialog(t("linkNewTitle"), body, [{ label: t("cancel") }, { label: t("linkCreateBtn"), cls: "primary", fn: async () => {
    if (!optIn.i.checked) { toast(t("linkOptIn"), "bad"); return false; }
    const r = await api("link/create", { ttl: +ttl.value, sessionHours: +sh.value, allow: true, skipTotp: !!skip?.i.checked, password: pw.value });
    let url = `${location.origin}/#/link/${r.token}`;
    if (keys.i.checked && Object.keys(S.keys).length) url += "?k=" + b64e(te.encode(JSON.stringify(S.keys)));
    showLink(url, r.link, onDone);
  } }]);
}

function showLink(url, link, onDone) {
  let qrEl;
  try { const qr = qrcode(0, "L"); qr.addData(url); qr.make(); qrEl = h("div", { class: "qr big", html: qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }), role: "img", "aria-label": "QR" }); }
  catch { qrEl = h("p", { class: "gdesc" }, t("linkQrTooBig")); }
  const inp = h("input", { class: "input mono", readOnly: true, value: url, "aria-label": t("linkReadyTitle"), id: "lk-url" });
  dialog(t("linkReadyTitle"), h("div", { class: "linkready" }, h("p", { class: "dlg-text warn" }, icon("lock"), " ", t("linkOnce")), h("div", { class: "copybox" }, inp, h("button", { class: "btn primary", onclick: () => copy(url, t("linkCopied")) }, icon("copy"), t("copy"))), h("p", { class: "gdesc" }, t("linkQr")), qrEl),
    [{ label: t("done"), cls: "primary", fn: async () => { onDone?.(); } }]);
}

export async function linkSection(box, flash) {
  try { const m = await api("me"); if (m.user) S.user = { ...S.user, ...m.user }; } catch {}
  const mode = S.user.linkAllowed, off = S.user.linkOptOut;
  const list = h("div", { class: "linklist" });
  const load = async () => {
    const r = await api("link/list");
    S.user.linkAllowed = r.allowed; S.user.linkOptOut = r.optOut;
    list.replaceChildren(r.links.length ? table([t("linkCreated"), t("linkExpires"), t("linkStatus_unused").length ? t("status") : "", "2FA", ""], r.links.map((l) => [fmtDT(l.created), fmtDT(l.exp),
      chip(t("linkStatus_" + l.status) + (l.status === "used" ? " · " + fmtDT(l.used) : ""), l.status === "unused" ? "ok" : l.status === "used" ? "" : "warn"), l.totp === "skip" ? t("linkTotpSkip") : t("linkTotpReq"),
      l.status === "unused" ? h("button", { class: "btn sm danger", onclick: async () => { if (await confirmDlg(t("revokeLink"), t("linkRevokeConfirm"), t("revokeLink"))) { await api("link/revoke", { id: l.id }); toast(t("linkRevoked"), "ok"); load(); } } }, t("revokeLink")) : ""])) : h("p", { class: "gdesc" }, t("noLinks")));
  };
  const enabledNow = !off;
  const tg = h("input", { type: "checkbox", id: "lk-acct", checked: enabledNow, onchange: async () => { try { await api("link/pref", { enabled: tg.checked }); flash(); S.route(); } catch (e) { toast(e.message, "bad"); } } });
  const acct = h("label", { class: "chk", for: "lk-acct" }, tg, h("span", {}, h("b", {}, t("linkAccountToggle")), h("em", {}, t("linkAccountToggleHint"))));
  const canCreate = S.user.linkAllowed && S.user.via !== "link";
  box.append(h("section", { class: "sgroup" }, h("h2", {}, t("pLink")), h("p", { class: "gdesc" }, t("pLinkDesc")),
    h("div", { class: "rows" }, acct,
      !S.user.linkAllowed && enabledNow ? h("p", { class: "gdesc" }, t("linkOffInstance")) : null,
      S.user.via === "link" ? h("p", { class: "gdesc" }, t("pLinkSessionNote")) : null,
      h("div", { class: "btnrow" }, h("button", { class: "btn primary", id: "lk-new", disabled: !canCreate, onclick: () => linkDialog(load) }, icon("link"), t("linkNew"))), list)));
  if (S.user.linkAllowed || !enabledNow) await load();
}

// ---- redeem page (#/link/<token>?k=<keys>) ----
let pending = null; // token lives only in memory once the URL is cleaned
export function takeLinkFromHash(rest) {
  const [tok, qs] = rest.split("?");
  pending = { token: tok, keys: new URLSearchParams(qs || "").get("k") };
  history.replaceState(null, "", location.pathname + location.search + "#/link");
}
export async function renderLink(done) {
  const app = document.getElementById("app");
  const card = (...k) => app.replaceChildren(h("div", { class: "auth" }, h("div", { class: "auth-card" }, h("div", { class: "auth-logo" }, logo()), ...k)));
  if (!pending) { location.hash = "#/"; return; }
  const run = async (code) => {
    const p = pending;
    card(h("h1", {}, t("linkOpening")));
    try {
      const r = await api("link/redeem", { token: p.token, code });
      if (r.needTotp) return askCode();
      pending = null;
      S.user = (await api("me")).user;
      if (p.keys) { try { const o = JSON.parse(td.decode(b64d(p.keys))); let n = 0; for (const [k, v] of Object.entries(o)) if (/^[\w-]{3,40}$/.test(k) && /^[\w-]{40,50}$/.test(v)) { S.keys[k] = v; n++; } if (n) { saveKeys(); toast(t("linkKeysImported"), "ok"); } } catch {} }
      toast(t("linkSignedIn"), "ok");
      location.hash = "#/"; done();
    } catch (e) {
      if (e.code === "bad_code") { toast(e.message, "bad"); return askCode(); }
      pending = null;
      card(h("h1", {}, t("linkFailTitle")), h("p", { class: "sub" }, t("linkFailText")), h("a", { class: "btn primary block", href: "#/login" }, t("goSignIn")));
    }
  };
  const askCode = () => {
    const c = h("input", { class: "input", inputMode: "numeric", autocomplete: "one-time-code", maxLength: 6, id: "lk-code", autofocus: true });
    card(h("h1", {}, t("linkTotpTitle")), h("p", { class: "sub" }, t("linkTotpText")), h("form", { onsubmit: (e) => { e.preventDefault(); run(c.value); } }, c, h("button", { class: "btn primary block", type: "submit" }, t("linkContinue"))));
    c.focus();
  };
  if (S.user) {
    card(h("h1", {}, t("linkSwitchTitle")), h("p", { class: "sub" }, t("linkSwitchText")), h("button", { class: "btn primary block", onclick: () => run() }, t("linkSwitchBtn")), h("a", { class: "btn ghost block", href: "#/", onclick: () => { pending = null; } }, t("cancel")));
  } else run();
}
