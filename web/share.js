// Room share links: "Share" dialog, people list (kick), and the page that opens a link.
import qrcode from "qrcode-generator";
import { t } from "./i18n.js";
import { h, icon, logo, toast, copy, dialog, confirmDlg, field, select, chip, fmtDT, avatar } from "./ui.js";
import { S, api, saveKeys, deviceOf } from "./state.js";

const check = (id, label, hint, checked = false) => {
  const i = h("input", { type: "checkbox", id, checked });
  return { i, row: h("label", { class: "chk", for: id }, i, h("span", {}, h("b", {}, label), hint ? h("em", {}, hint) : null)) };
};
const permLabel = (p) => t(p === "ro" ? "permRo" : p === "nofile" ? "permNoFile" : "permRw");

export function shareDialog(room, { invite } = {}) {
  const key = S.keys[room.id];
  const box = h("div", { class: "shareform" });
  const guest = check("sh-guest", t("shareGuestOpt"), t("shareGuestOptHint"));
  const ttl = select([[10, t("ttl10m")], [60, t("ttl1hr")], [1440, t("ttl24h")], [10080, t("shTtl7d")]], 60, () => {});
  const max = select([[1, t("shOnce")], [3, t("usesN", { n: 3 })], [10, t("usesN", { n: 10 })], [50, t("usesN", { n: 50 })], [1000, t("usesN", { n: 1000 })]], 1, () => {});
  const perm = select([["rw", t("permRw")], ["ro", t("permRo")], ["nofile", t("permNoFile")]], "rw", () => {});
  const sess = select([[1, t("hrs", { n: 1 })], [4, t("hrs", { n: 4 })], [12, t("hrs", { n: 12 })], [24, t("hrs", { n: 24 })], [168, t("shDays", { n: 7 })]], 12, () => {});
  const gopts = h("div", { class: "gopts hidden" }, field(t("sharePerm"), perm), field(t("shareSess"), sess, t("shareSessHint")));
  guest.i.addEventListener("change", () => gopts.classList.toggle("hidden", !guest.i.checked));
  const list = h("div", { class: "shlist" }), people = h("div", { class: "people" });
  const load = async () => {
    try {
      const { links } = await api("share/list", { roomId: room.id });
      list.replaceChildren(...(links.length ? links.map(linkRow) : [h("p", { class: "gdesc" }, t("shareNone"))]));
    } catch (e) { list.replaceChildren(h("p", { class: "err" }, e.message)); }
  };
  const linkRow = (l) => h("div", { class: "shrow" },
    h("div", { class: "grow" }, h("div", { class: "shtop" }, chip(t("shSt_" + l.status), l.status === "active" ? "ok" : l.status === "used" ? "" : "warn"), chip(l.guest ? t("shGuestOn") : t("shMembersOnly"), l.guest ? "accent" : ""), h("span", { class: "muted" }, "@" + l.by)),
      h("div", { class: "muted small" }, `${t("shUses")} ${l.uses}/${l.max} · ${l.guest ? permLabel(l.perm) + " · " : ""}${t("shExpiresAt")} ${fmtDT(l.exp)}`)),
    l.status === "active" ? h("button", { class: "btn sm danger", onclick: () => revokeDlg(l) }, t("shRevoke")) : null);
  const revokeDlg = (l) => {
    const kick = check("sh-kick", t("shRevokeKick"), null, false);
    dialog(t("shRevokeTitle"), h("div", {}, h("p", { class: "dlg-text" }, t("shRevokeText")), l.guest ? kick.row : null), [{ label: t("cancel") }, { label: t("shRevoke"), cls: "danger-solid", fn: async () => { await api("share/revoke", { id: l.id, kickGuests: kick.i.checked }); toast(t("shRevoked"), "ok"); load(); loadPeople(); } }]);
  };
  const loadPeople = () => peopleList(room, people);
  const create = async (btn) => {
    if (!key) { toast(t("noKeyHere"), "bad"); return; }
    btn.disabled = true;
    try {
      const r = await api("share/create", { roomId: room.id, ttl: +ttl.value, max: +max.value, guest: guest.i.checked, perm: perm.value, sessionHours: +sess.value });
      const url = `${location.origin}/#/s/${r.token}/${key}`;
      showShareLink(url, r.link);
      load();
    } catch (e) { toast(e.message, "bad"); }
    btn.disabled = false;
  };
  const cbtn = h("button", { class: "btn primary", id: "sh-create", onclick: (e) => create(e.currentTarget) }, icon("link"), t("shareCreateBtn"));
  box.append(h("p", { class: "dlg-text" }, t("shareIntro")), guest.row, field(t("shareValid"), ttl), field(t("shareUses"), max), gopts, h("div", { class: "btnrow" }, cbtn),
    h("h4", { class: "sub3" }, t("shareActive")), list, h("h4", { class: "sub3" }, t("people")), people,
    invite ? h("div", { class: "btnrow" }, h("button", { class: "btn sm ghost", onclick: () => invite(room) }, icon("key"), t("shareOldInvite"))) : null,
    h("div", { class: "btnrow" }, h("a", { class: "btn sm ghost", href: "#/settings/agent", onclick: () => document.querySelectorAll("dialog").forEach((d) => d.remove()) }, icon("server"), t("agConnect"))));
  const d = dialog(t("shareRoom") + " · " + room.name, box, [{ label: t("close"), cls: "primary" }], { cls: "wide" });
  load(); loadPeople();
  return d;
}

function showShareLink(url, link) {
  let qrEl;
  try { const qr = qrcode(0, "L"); qr.addData(url); qr.make(); qrEl = h("div", { class: "qr big", html: qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }), role: "img", "aria-label": "QR" }); }
  catch { qrEl = h("p", { class: "gdesc" }, t("linkQrTooBig")); }
  const inp = h("input", { class: "input mono", readOnly: true, value: url, "aria-label": t("shareReadyTitle"), id: "sh-url", onfocus: (e) => e.target.select() });
  dialog(t("shareReadyTitle"), h("div", { class: "linkready" },
    h("p", { class: "dlg-text warn" }, icon("lock"), " ", t("shareOnce")),
    h("div", { class: "copybox" }, inp, h("button", { class: "btn primary", id: "sh-copy", onclick: () => copy(url, t("linkCopied")) }, icon("copy"), t("copy"))),
    h("p", { class: "gdesc" }, `${link.guest ? t("shGuestOn") + " · " + permLabel(link.perm) : t("shMembersOnly")} · ${link.max === 1 ? t("shOnce") : t("usesN", { n: link.max })} · ${t("shExpiresAt")} ${fmtDT(link.exp)}`),
    h("p", { class: "gdesc" }, t("shareQr")), qrEl), [{ label: t("done"), cls: "primary" }]);
}

// People in a room, with Kick for owners/admins.
export async function peopleList(room, box) {
  let ppl;
  try { ppl = (await api("rooms/members", { roomId: room.id })).members; } catch (e) { box.replaceChildren(h("p", { class: "err" }, e.message)); return; }
  const manage = room.canManage;
  box.replaceChildren(...ppl.map((p) => {
    const kick = manage && !p.owner && !p.admin && p.id !== S.user.id ? h("button", { class: "btn sm danger", onclick: () => kickDlg(room, p, () => peopleList(room, box)) }, icon("logout"), t("kick")) : null;
    return h("div", { class: "prow" + (p.guest ? " isguest" : "") },
      avatar(p.name, "sm"),
      h("div", { class: "grow" }, h("div", { class: "pname" }, h("b", {}, p.name), p.agent ? chip(t("agentBadge"), "accent") : p.guest ? chip(t("guestBadge"), "warn") : null, p.owner ? chip(t("ownerBadge"), "accent") : p.admin ? chip(t("admin"), "accent") : null),
        p.guest && manage ? h("div", { class: "muted small" }, `${deviceOf(p.ua).label} · ${p.ip || "?"} · ${t("lastUsed")} ${fmtDT(p.last)} · ${t("viaLinkG")} ${String(p.linkId || "").slice(0, 6)} · ${permLabel(p.perm)}`) : null),
      kick);
  }));
}
function kickDlg(room, p, done) {
  const ban = check("kk-ban", t("kickBan"), null, !!p.agent);
  dialog(p.guest ? t("kickGuestTitle") : t("removeMember"), h("div", {}, h("p", { class: "dlg-text" }, p.guest ? t("kickGuestText", { n: p.name }) : t("removeMemberText", { n: p.name })), p.guest && p.linkId ? ban.row : null),
    [{ label: t("cancel") }, { label: p.guest ? t("kick") : t("removeMember"), cls: "danger-solid", fn: async () => { await api("rooms/kick", { roomId: room.id, uid: p.id, ban: ban.i.checked }); toast(t("kicked"), "ok"); done(); } }]);
}

// ---- opening a link: #/s/<token>/<roomKey> ----
let pending = null; // lives in memory only once the URL has been cleaned
try { const sp = sessionStorage.getItem("nb.sharepend"); if (sp) pending = JSON.parse(sp); } catch {}
export function takeShareFromHash(rest) {
  const [token, key] = rest.split("/");
  pending = { token: token || "", key: (key || "").split("?")[0] };
  history.replaceState(null, "", location.pathname + location.search + "#/s");
}
export function resumeShare() { // after signing in from the link page
  const sp = sessionStorage.getItem("nb.sharepend"); sessionStorage.removeItem("nb.sharepend");
  if (!sp) return false;
  try { pending = JSON.parse(sp); } catch { return false; }
  return true;
}
const TOK = /^[A-Za-z0-9_-]{43}$/, KEY = /^[\w-]{40,50}$/;
export async function renderShare(done) {
  const app = document.getElementById("app");
  const card = (...k) => app.replaceChildren(h("div", { class: "auth" }, h("div", { class: "auth-card sharecard" }, h("div", { class: "auth-logo" }, logo()), ...k)));
  const fail = () => { pending = null; card(h("h1", {}, t("sFailTitle")), h("p", { class: "sub" }, t("sFailText")), h("a", { class: "btn primary block", href: "#/login" }, t("goSignIn"))); };
  if (!pending) { location.hash = "#/"; return; }
  const p = pending;
  if (!TOK.test(p.token)) return fail();
  if (!KEY.test(p.key)) { pending = null; card(h("h1", {}, t("sFailTitle")), h("p", { class: "sub" }, t("sBadKey")), h("a", { class: "btn primary block", href: "#/login" }, t("goSignIn"))); return; }
  card(h("h1", {}, t("linkOpening")));
  let info;
  try { info = await api("share/peek", { token: p.token }); } catch (e) { return fail(); }
  const enter = (roomId) => { S.keys[roomId] = p.key; saveKeys(); pending = null; sessionStorage.removeItem("nb.sharepend"); location.hash = "#/r/" + roomId; toast(t("joinedRoom"), "ok"); done(); };
  const meta = h("p", { class: "gdesc" }, `${info.guest ? permLabel(info.perm) + " · " : ""}${info.max === 1 ? t("shOnce") : t("usesN", { n: info.max })} · ${t("shExpiresAt")} ${fmtDT(info.exp)}`);
  const head = [h("h1", {}, t("sTitle", { room: info.roomName })), h("p", { class: "sub" }, t("sSub", { by: info.by })), meta];
  const err = h("div", { class: "err", role: "alert" });
  const signIn = h("button", { class: "btn ghost block", type: "button", onclick: () => { sessionStorage.setItem("nb.sharepend", JSON.stringify(p)); pending = null; location.hash = "#/login"; } }, t("sSignIn"));
  if (S.user?.guest && S.user.guest.roomId === info.roomId) {
    card(...head, h("p", { class: "sub" }, t("sAlready")), h("button", { class: "btn primary block", onclick: () => { S.keys[info.roomId] = p.key; saveKeys(); pending = null; location.hash = "#/r/" + info.roomId; done(); } }, t("sOpenRoom")));
    return;
  }
  if (S.user && !S.user.guest) {
    const btn = h("button", { class: "btn primary block", id: "s-join", onclick: async () => { btn.disabled = true; try { const r = await api("share/redeem", { token: p.token }); enter(r.roomId); } catch (e) { err.textContent = e.message; btn.disabled = false; } } }, t("sJoinAs", { u: S.user.username }));
    card(...head, btn, err, h("a", { class: "btn ghost block", href: "#/", onclick: () => { pending = null; } }, t("cancel")));
    return;
  }
  if (!info.guest) { card(...head, h("p", { class: "sub" }, t("sMembersOnly")), signIn); return; }
  const nick = h("input", { class: "input", id: "s-nick", maxLength: 24, autocomplete: "nickname", placeholder: t("sNickPh"), "aria-label": t("sNick") });
  let busy = false;
  const go = async (e) => {
    e?.preventDefault(); if (busy) return;
    if (!nick.value.trim()) { err.textContent = t("sNickReq"); nick.focus(); return; }
    busy = true; err.textContent = "";
    try {
      const r = await api("share/redeem", { token: p.token, nickname: nick.value });
      S.user = (await api("me")).user;
      enter(r.roomId);
    } catch (er) { err.textContent = er.message; if (er.code === "bad_link") fail(); }
    busy = false;
  };
  card(...head, h("form", { onsubmit: go }, field(t("sNick"), nick), h("p", { class: "gdesc" }, icon("lock"), " ", t("sGuestNote")), err, h("button", { class: "btn primary block", type: "submit", id: "s-enter" }, t("sEnterGuest"))), signIn);
  nick.focus();
}
