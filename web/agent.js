// "Connect an agent": create a room-scoped agent token, show copy-ready setup and the AGENTS.md snippet.
import { t } from "./i18n.js";
import { h, icon, toast, copy, confirmDlg, field, select, chip, fmtDT } from "./ui.js";
import { S, api } from "./state.js";

const enc = new TextEncoder();
const b64u = (s) => btoa(String.fromCharCode(...enc.encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const agentString = (origin, token, key, name) => "nba1." + b64u(JSON.stringify({ u: origin, t: token, k: key, n: name }));

const codeBox = (text, id) => h("div", { class: "codebox" }, h("pre", { class: "mono", id }, text), h("button", { class: "btn sm", onclick: () => copy(text, t("copied")) }, icon("copy"), t("copy")));

function commands(os, origin, token, str) {
  if (os === "win") return [
    `New-Item -ItemType Directory -Force "$HOME\\.nodebridge-agent" | Out-Null`,
    `Invoke-WebRequest -Headers @{Authorization="Bearer ${token}"} -Uri ${origin}/agent/nba.mjs -OutFile "$HOME\\.nodebridge-agent\\nba.mjs"`,
    `Set-Content -Encoding ascii "$HOME\\.nodebridge-agent\\nba.cmd" "@echo off\`r\`nnode ""%~dp0nba.mjs"" %*"`,
    `& "$HOME\\.nodebridge-agent\\nba.cmd" join '${str}'`,
    `& "$HOME\\.nodebridge-agent\\nba.cmd" send "Hello from this computer"`,
  ].join("\n");
  return [
    `mkdir -p ~/.nodebridge-agent && curl -fsSL -H "Authorization: Bearer ${token}" ${origin}/agent/nba.mjs -o ~/.nodebridge-agent/nba.mjs`,
    `printf '#!/bin/sh\\nexec node "$HOME/.nodebridge-agent/nba.mjs" "$@"\\n' > ~/.nodebridge-agent/nba && chmod +x ~/.nodebridge-agent/nba`,
    `~/.nodebridge-agent/nba join '${str}'`,
    `~/.nodebridge-agent/nba send "Hello from this computer"`,
  ].join("\n");
}
const nbaPath = (os) => (os === "win" ? `& "$HOME\\.nodebridge-agent\\nba.cmd"` : "~/.nodebridge-agent/nba");
async function guideText(file, os) { const r = await fetch("/agent/" + file, { credentials: "same-origin" }); if (!r.ok) return ""; return (await r.text()).replaceAll("{{NBA}}", nbaPath(os)); }

export async function renderAgent(el) {
  const rooms = S.rooms.filter((r) => r.kind === "room" && r.canShare && S.keys[r.id]);
  const result = h("div", { class: "agentres" }), list = h("div", { class: "agentlist" });
  const nameI = h("input", { class: "input", id: "ag-name", value: "Codex", maxLength: 24 });
  const roomS = select(rooms.map((r) => [r.id, r.name]), rooms[0]?.id, () => {});
  const ttlS = select([[10080, t("shDays", { n: 7 })], [43200, t("agDays", { n: 30 })], [129600, t("agDays", { n: 90 })], [525600, t("agDays", { n: 365 })]], 43200, () => {});
  const loadList = async () => {
    const rows = [];
    for (const r of S.rooms.filter((x) => x.kind === "room")) {
      try { const { links } = await api("share/list", { roomId: r.id }); for (const l of links.filter((x) => x.agent && x.status === "active")) rows.push([r, l]); } catch {}
    }
    list.replaceChildren(h("h3", { class: "sub3" }, t("agActive")), ...(rows.length ? rows.map(([r, l]) => h("div", { class: "shrow" },
      h("div", { class: "grow" }, h("div", { class: "shtop" }, chip(t("agentBadge"), "accent"), h("b", {}, l.nick), h("span", { class: "muted" }, "· " + r.name)), h("div", { class: "muted small" }, `${t("shExpiresAt")} ${fmtDT(l.exp)} · ${t("lastUsed")} ${l.lastUsed ? fmtDT(l.lastUsed) : "-"}`)),
      h("button", { class: "btn sm danger", onclick: async () => { if (await confirmDlg(t("agRevokeTitle"), t("agRevokeText", { n: l.nick }), t("shRevoke"))) { await api("share/revoke", { id: l.id, kickGuests: true }); toast(t("shRevoked"), "ok"); loadList(); } } }, icon("logout"), t("agRevoke")))) : [h("p", { class: "gdesc" }, t("agNone"))]));
  };
  const create = async (btn) => {
    const rid = roomS.value, key = S.keys[rid];
    if (!rid || !key) { toast(t("noKeyHere"), "bad"); return; }
    btn.disabled = true;
    try {
      const nick = nameI.value.trim() || "Codex";
      const r = await api("share/create", { roomId: rid, agent: true, nick, ttl: +ttlS.value });
      const str = agentString(location.origin, r.token, key, nick);
      let os = /Win/i.test(navigator.platform) ? "win" : "unix";
      const show = async () => {
        const [snip, skill] = await Promise.all([guideText("AGENTS.snippet.md", os), guideText("SKILL.md", os)]);
        const seg = h("div", { class: "seg" }, ...[["unix", "macOS / Linux"], ["win", "Windows PowerShell"]].map(([k, l]) => h("button", { class: "btn sm" + (os === k ? " primary" : ""), onclick: () => { os = k; show(); } }, l)));
        result.replaceChildren(
          h("section", { class: "sgroup" }, h("h2", {}, t("agStep1")), h("p", { class: "dlg-text warn" }, icon("lock"), " ", t("agOnce")), codeBox(str, "ag-token")),
          h("section", { class: "sgroup" }, h("h2", {}, t("agStep2")), h("p", { class: "gdesc" }, t("agStep2d")), seg, codeBox(commands(os, location.origin, r.token, str), "ag-cmds")),
          h("section", { class: "sgroup" }, h("h2", {}, t("agStep3")), h("p", { class: "gdesc" }, t("agStep3d")), codeBox(snip, "ag-snip"), h("details", {}, h("summary", {}, t("agSkill")), codeBox(skill, "ag-skill"))));
      };
      await show(); loadList(); toast(t("agCreated"), "ok");
    } catch (e) { toast(e.message, "bad"); }
    btn.disabled = false;
  };
  el.append(
    h("section", { class: "sgroup" }, h("h2", {}, t("agTitle")), h("p", { class: "gdesc" }, t("agIntro")),
      rooms.length ? h("div", { class: "agentform" }, field(t("agRoom"), roomS), field(t("agName"), nameI, t("agNameHint")), field(t("shareValid"), ttlS),
        h("div", { class: "btnrow" }, h("button", { class: "btn primary", id: "ag-create", onclick: (e) => create(e.currentTarget) }, icon("key"), t("agCreate")))) : h("p", { class: "err" }, t("agNoRoom")),
      h("p", { class: "gdesc" }, icon("lock"), " ", t("agSec"))),
    result, list);
  loadList();
}
