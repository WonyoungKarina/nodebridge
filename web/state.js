// Shared app state and API client.
import { tErr } from "./i18n.js";

export const S = {
  user: null, status: null, rooms: [], room: null,
  keys: JSON.parse(localStorage.getItem("nb.keys") || "{}"),
  msgs: [], es: null, online: [], cryptoKey: null, seq: 0, route: () => {},
};
export const saveKeys = () => localStorage.setItem("nb.keys", JSON.stringify(S.keys));

export async function api(name, body = {}) {
  let r;
  try { r = await fetch("/api/" + name, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); }
  catch { throw Object.assign(new Error(tErr("network")), { code: "network" }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = Object.assign(new Error(tErr(j.code, j.message)), { code: j.code });
    if (r.status === 401 && S.user) { S.user = null; location.hash = "#/login"; S.route(); }
    throw e;
  }
  return j;
}

// Parse a user-agent into a short device label.
export function deviceOf(ua) {
  ua = String(ua || "");
  let os = /Windows/i.test(ua) ? "Windows" : /Android/i.test(ua) ? "Android" : /iPhone|iPad|iOS/i.test(ua) ? "iOS" : /Mac OS X|Macintosh/i.test(ua) ? "macOS" : /Linux|X11/i.test(ua) ? "Linux" : "";
  let br = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\/|CriOS/.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
  if (/^node|undici|curl|nodebridge/i.test(ua) || !ua) { br = "CLI"; }
  const label = [br, os].filter(Boolean).join(" · ") || "Unknown";
  return { label, kind: os === "Android" || os === "iOS" ? "phone" : br === "CLI" ? "server" : "monitor" };
}
