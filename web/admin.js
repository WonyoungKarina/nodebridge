// Admin console: #/admin/<tab>
import { t, tn } from "./i18n.js";
import { h, icon, logo, toast, copy, dialog, confirmDlg, promptDlg, field, select, chip, fmtBytes, fmtDT, table, avatar } from "./ui.js";
import { S, api } from "./state.js";
import { deviceOf } from "./state.js";
import { instanceForm } from "./settings.js";

const TABS = [["overview", "aOverview", "home"], ["users", "aUsers", "users"], ["invites", "aInvites", "mail"], ["rooms", "aRooms", "box"], ["files", "aFiles", "file"], ["sessions", "aSessionsTab", "monitor"], ["audit", "aAudit", "list"], ["settings", "aSettings", "sliders"]];
const again = () => S.route();

export async function renderAdmin(tab) {
  const body = h("div", { class: "admin-body" });
  const nav = h("nav", { class: "admin-nav", "aria-label": t("adminConsole") },
    h("a", { class: "backlink", href: "#/" }, icon("back"), t("backToChat")),
    h("div", { class: "snav-title" }, logo(), h("h1", {}, t("adminConsole"))),
    h("ul", {}, ...TABS.map(([k, l, i]) => h("li", {}, h("a", { href: "#/admin/" + k, class: k === tab ? "on" : "", "aria-current": k === tab ? "page" : null }, icon(i), h("span", {}, t(l)))))),
    h("div", { class: "snav-foot" }, h("a", { class: "btn ghost sm", href: "#/settings" }, icon("sliders"), t("settings"))));
  document.getElementById("app").replaceChildren(h("div", { class: "admin" }, nav, h("main", { class: "scontent" }, body)));
  const fn = { overview: adOverview, users: adUsers, invites: adInvites, rooms: adRooms, files: adFiles, sessions: adSessions, audit: adAudit, settings: adSettings }[tab] || adOverview;
  try { await fn(body); } catch (e) { body.append(h("p", { class: "err" }, e.message)); }
}
const head = (title, sub, ...right) => h("header", { class: "ahead" }, h("div", { class: "grow" }, h("h1", {}, title), sub ? h("p", {}, sub) : null), ...right);
const empty = (text) => h("div", { class: "emptybox" }, text);

async function adOverview(b) {
  const o = await api("admin/overview");
  const pct = Math.min(100, (o.bytes / (o.totalQuotaMB * 1048576)) * 100);
  const stat = ([l, n, warn]) => h("div", { class: "stat" + (warn && n ? " warn" : "") }, h("dt", {}, l), h("dd", {}, String(n)));
  b.append(head(t("aOverview"), t("aOverviewSub")),
    h("dl", { class: "stats" }, ...[[t("stUsers"), o.users], [t("stRooms"), o.rooms], [t("stFiles"), o.files], [t("stLogins"), o.logins24h], [t("stFailed"), o.failedLogins24h, true], [t("stLocked"), o.locked, true]].map(stat)),
    h("section", { class: "sgroup" }, h("div", { class: "gline" }, h("h2", {}, t("storageBucket")), chip(o.storage ? t("connected") : t("notConfigured"), o.storage ? "ok" : "bad")),
      h("div", { class: "usage" }, h("div", { class: "usage-n" }, fmtBytes(o.bytes), h("span", {}, " / " + o.totalQuotaMB + " MB")), h("div", { class: "meter" }, h("i", { style: `width:${pct}%` })))),
    h("section", { class: "sgroup" }, h("h2", {}, t("limitsInForce")),
      h("p", { class: "gdesc" }, t("limitsLine", { file: o.settings.maxFileMB, quota: o.settings.userQuotaMB, days: o.settings.retentionDays || t("never"), msgs: o.settings.maxMessages, reg: o.settings.registrationOpen ? t("regOpen") : t("regInvite") })),
      h("div", { class: "btnrow" }, h("button", { class: "btn", onclick: async () => { await api("admin/unlock"); toast(t("lockoutsCleared"), "ok"); again(); } }, icon("refresh"), t("clearLockouts")), h("a", { class: "btn", href: "#/admin/settings" }, icon("sliders"), t("editLimits")))));
}

async function adUsers(b) {
  const { users } = await api("admin/users");
  const mk = () => {
    const u = h("input", { class: "input", autocomplete: "off" }), n = h("input", { class: "input" }), p = h("input", { class: "input", type: "text", autocomplete: "off", placeholder: t("pwPh") });
    const r = select([["member", t("member")], ["admin", t("admin")]], "member", () => {});
    dialog(t("newUser"), h("div", {}, field(t("username"), u), field(t("displayName"), n), field(t("tempPw"), p), field(t("role"), r)), [{ label: t("cancel") }, { label: t("create"), cls: "primary", fn: async () => { await api("admin/user/create", { username: u.value, name: n.value, password: p.value, role: r.value }); again(); } }]);
  };
  const act = (label, fn, cls = "") => h("button", { class: "btn sm " + cls, onclick: async () => { try { await fn(); } catch (e) { toast(e.message, "bad"); } again(); } }, label);
  b.append(head(t("aUsers"), tn("accounts", users.length), h("button", { class: "btn primary", onclick: mk }, icon("plus"), t("newUser"))),
    table([t("user"), t("role"), t("status"), t("sessionsCol"), t("storageCol"), t("lastLogin"), ""], users.map((u) => [
      h("div", { class: "usercell" }, avatar(u.name), h("div", {}, h("b", {}, u.name), h("div", { class: "muted mono" }, "@" + u.username))),
      chip(u.role === "admin" ? t("admin") : t("member"), u.role === "admin" ? "accent" : ""), chip(u.disabled ? t("disabled") : t("active"), u.disabled ? "bad" : "ok"), String(u.sessions), fmtBytes(u.bytes), fmtDT(u.lastLogin),
      h("div", { class: "btnrow tight" },
        act(u.disabled ? t("enable") : t("disable"), () => api("admin/user/update", { id: u.id, disabled: !u.disabled })),
        act(u.role === "admin" ? t("makeMember") : t("makeAdmin"), () => api("admin/user/update", { id: u.id, role: u.role === "admin" ? "member" : "admin" })),
        h("button", { class: "btn sm", onclick: async () => { const p = await promptDlg(t("resetPw") + " @" + u.username, t("newPw"), { type: "text", ok: t("resetPw") }); if (p) api("admin/user/update", { id: u.id, password: p, unlock: true }).then(() => { toast(t("pwReset"), "ok"); again(); }).catch((e) => toast(e.message, "bad")); } }, t("resetPw")),
        u.sessions ? act(t("signOutAll"), () => api("admin/user/update", { id: u.id, revokeSessions: true })) : null,
        u.totp ? act(t("reset2fa"), () => api("admin/user/update", { id: u.id, resetTotp: true })) : null,
        h("button", { class: "btn sm danger", "aria-label": t("delete"), onclick: async () => { if (await confirmDlg(t("deleteUser"), t("deleteUserConfirm", { u: "@" + u.username }), t("delete"))) { await api("admin/user/delete", { id: u.id }).catch((e) => toast(e.message, "bad")); again(); } } }, icon("trash")))])));
}

async function adInvites(b) {
  const { invites } = await api("admin/invites");
  const create = () => {
    const role = select([["member", t("member")], ["admin", t("admin")]], "member", () => {});
    const max = h("input", { class: "input", type: "number", value: 1, min: 1, max: 100 }), days = h("input", { class: "input", type: "number", value: 7, min: 1, max: 90 });
    dialog(t("newInvite"), h("div", {}, field(t("role"), role), field(t("maxUses"), max), field(t("validDays"), days)), [{ label: t("cancel") }, { label: t("create"), cls: "primary", fn: async () => {
      const { invite } = await api("admin/invite/create", { role: role.value, max: +max.value, days: +days.value });
      const link = `${location.origin}/#/register?code=${invite.code}`;
      dialog(t("inviteReady"), h("div", {}, h("p", { class: "dlg-text" }, t("inviteReadyText", { n: invite.max })), h("div", { class: "copybox" }, h("input", { class: "input", readOnly: true, value: link, "aria-label": t("inviteLink") }), h("button", { class: "btn primary", onclick: () => copy(link, t("linkCopied")) }, t("copy")))), [{ label: t("done"), cls: "primary", fn: async () => { again(); } }]);
    } }]);
  };
  b.append(head(t("aInvites"), t("aInvitesSub"), h("button", { class: "btn primary", onclick: create }, icon("plus"), t("newInvite"))),
    invites.length ? table([t("code"), t("role"), t("uses"), t("expires"), t("by"), ""], invites.map((i) => [h("code", { class: "pill" }, i.code), i.role === "admin" ? t("admin") : t("member"), `${i.uses}/${i.max}`, fmtDT(i.expires), i.by, h("div", { class: "btnrow tight" }, h("button", { class: "btn sm", onclick: () => copy(`${location.origin}/#/register?code=${i.code}`, t("linkCopied")) }, icon("copy"), t("link")), h("button", { class: "btn sm danger", onclick: async () => { await api("admin/invite/revoke", { code: i.code }); again(); } }, t("revoke")))])) : empty(t("noInvites")));
}

async function adRooms(b) {
  const { rooms } = await api("admin/rooms");
  b.append(head(t("aRooms"), tn("roomsCount", rooms.length) + " " + t("metaOnly")),
    rooms.length ? table([t("room"), t("owner"), t("members"), t("filesCol"), t("history"), t("created"), ""], rooms.map((r) => [h("b", {}, r.name), "@" + r.owner, r.members.join(", "), String(r.files), r.history ? t("on") : t("off"), fmtDT(r.createdAt),
      h("div", { class: "btnrow tight" }, h("button", { class: "btn sm", onclick: async () => { if (await confirmDlg(t("clearMessages"), t("clearConfirm"), t("clearMessages"))) { await api("admin/room/clear", { roomId: r.id }); toast(t("cleared"), "ok"); } } }, t("clear")), h("button", { class: "btn sm danger", "aria-label": t("delete"), onclick: async () => { if (await confirmDlg(t("deleteRoom"), t("deleteRoomConfirm", { r: r.name }), t("delete"))) { await api("admin/room/delete", { roomId: r.id }); again(); } } }, icon("trash")))])) : empty(t("noRooms")));
}

async function adFiles(b) {
  const { files } = await api("admin/files");
  const total = files.reduce((a, f) => a + f.size, 0);
  b.append(head(t("aFiles"), tn("filesCount", files.length) + " · " + fmtBytes(total) + ". " + t("filesNote")),
    files.length ? table([t("fileId"), t("uploader"), t("room"), t("size"), t("uploaded"), t("expires"), t("status"), ""], files.map((f) => [h("code", { class: "pill" }, f.id), "@" + f.by, f.room, fmtBytes(f.size), fmtDT(f.createdAt), f.expiresAt ? fmtDT(f.expiresAt) : t("never"), chip(f.ready ? t("ready") : t("pending"), f.ready ? "ok" : "warn"),
      h("button", { class: "btn sm danger", onclick: async () => { if (await confirmDlg(t("deleteFile"), t("deleteFileAdminConfirm"), t("delete"))) { await api("admin/file/delete", { id: f.id }); again(); } } }, icon("trash"), t("delete"))])) : empty(t("noFiles")));
}

const permLabelA = (p) => t(p === "ro" ? "permRoShort" : p === "nofile" ? "permNoFile" : "permRw");
async function adSessions(b) {
  const { users } = await api("admin/sessions");
  const total = users.reduce((a, u) => a + u.sessions.length, 0);
  const kick = (u, s) => h("button", { class: "btn sm danger", onclick: async () => { if (await confirmDlg(t("kick"), t("kickConfirm"), t("kick"))) { try { await api("admin/session/kick", { uid: u.id, sid: s.id }); toast(t("kicked"), "ok"); } catch (e) { toast(e.message, "bad"); } again(); } } }, icon("logout"), t("kick"));
  const blocks = users.map((u) => h("section", { class: "sgroup usersess" + (u.guest ? " isguest" : "") },
    h("div", { class: "gline" }, h("div", { class: "usercell" }, avatar(u.name), h("div", {}, h("b", {}, u.name), h("div", { class: "muted mono" }, u.guest ? t("guestTag") + " · " + u.guestRoom : "@" + u.username))), u.agent ? chip(t("agentBadge"), "accent") : u.guest ? chip(t("guestBadge"), "warn") : chip(u.role === "admin" ? t("admin") : t("member"), u.role === "admin" ? "accent" : ""), u.guest ? null : chip(u.disabled ? t("disabled") : t("active"), u.disabled ? "bad" : "ok"),
      h("div", { class: "grow" }),
      h("div", { class: "btnrow tight" },
        u.sessions.length || u.links.length ? h("button", { class: "btn sm danger", onclick: async () => { if (await confirmDlg(t("kickAll") + " @" + u.username, t("kickAllConfirm"), t("kickAll"))) { await api("admin/session/kick", { uid: u.id }); toast(t("kicked"), "ok"); again(); } } }, t("kickAll")) : null,
        u.guest ? null : h("button", { class: "btn sm", onclick: async () => { try { await api("admin/user/update", { id: u.id, disabled: !u.disabled }); } catch (e) { toast(e.message, "bad"); } again(); } }, u.disabled ? t("enable") : t("disable")))),
    u.sessions.length ? table([t("device"), t("via"), "IP", t("lastUsed"), t("signedIn"), t("expiresIn"), ""], u.sessions.map((s) => [h("span", {}, deviceOf(s.ua).label), chip(s.via === "room-link" ? t("viaRoomLink") : s.via === "link" ? t("viaLink") : t("viaPassword"), s.via === "link" || s.via === "room-link" ? "warn" : ""), h("span", { class: "mono" }, s.lastIp || s.ip || "?"), fmtDT(s.last), fmtDT(s.created), fmtDT(s.exp), kick(u, s)])) : h("p", { class: "gdesc" }, t("noSessions")),
    u.links.length ? h("div", {}, h("h3", { class: "sub3" }, t("pendingLinks")), table([t("linkCreated"), t("linkExpires"), "2FA", ""], u.links.map((l) => [fmtDT(l.created), fmtDT(l.exp), l.totp === "skip" ? t("linkTotpSkip") : t("linkTotpReq"), h("button", { class: "btn sm danger", onclick: async () => { await api("admin/link/revoke", { uid: u.id, id: l.id }); toast(t("linkRevoked"), "ok"); again(); } }, t("revokeLink"))]))) : null));
  const { shares } = await api("admin/shares");
  const linkSec = h("section", { class: "sgroup" }, h("h2", {}, t("aLinksTitle")), h("p", { class: "gdesc" }, t("aLinksSub")),
    shares.length ? table([t("colRoom"), t("colBy"), t("status"), t("shUses"), t("sharePerm"), t("shExpiresAt"), ""], shares.map((l) => [l.roomName, "@" + l.by, chip(t("shSt_" + l.status), l.status === "active" ? "ok" : "warn"), `${l.uses}/${l.max}`, l.guest ? permLabelA(l.perm) : t("shMembersOnly"), fmtDT(l.exp),
      l.status === "active" ? h("button", { class: "btn sm danger", onclick: async () => { if (await confirmDlg(t("shRevokeTitle"), t("shRevokeText"), t("shRevoke"))) { await api("share/revoke", { id: l.id, kickGuests: false }); toast(t("shRevoked"), "ok"); again(); } } }, t("shRevoke")) : ""])) : h("p", { class: "gdesc" }, t("aNoLinks")));
  b.append(head(t("aSessionsTab"), t("aSessionsSub") + " · " + total, h("button", { class: "btn", onclick: again }, icon("refresh"), t("refresh"))), linkSec, ...blocks);
}

async function adAudit(b) {
  const q = h("input", { class: "input", type: "search", placeholder: t("filterPh"), "aria-label": t("filterPh"), value: sessionStorage.getItem("nb.aq") || "" });
  const wrap = h("div", {});
  const load = async () => {
    sessionStorage.setItem("nb.aq", q.value);
    const { audit } = await api("admin/audit", { q: q.value });
    wrap.replaceChildren(audit.length ? table([t("time"), t("who"), t("action"), t("detail"), "IP"], audit.map((a) => [fmtDT(a.ts), a.who, chip(a.action, /failed/.test(a.action) ? "bad" : /delete|expire|revoke|kick/.test(a.action) ? "warn" : ""), a.detail, h("span", { class: "mono muted" }, a.ip || "")])) : empty(t("noMatches")));
  };
  q.addEventListener("input", () => { clearTimeout(q._t); q._t = setTimeout(load, 250); });
  b.append(head(t("aAudit"), t("auditSub"), h("button", { class: "btn", onclick: load }, icon("refresh"), t("refresh"))), h("div", { class: "toolbar" }, q), wrap);
  await load();
}

async function adSettings(b) {
  b.append(head(t("aSettings"), t("aSettingsSub")));
  const box = h("div", { class: "scols" }); b.append(box);
  await instanceForm(box);
}
