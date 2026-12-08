// Minimal AWS SigV4 for Filebase (S3 compatible). No SDK needed.
import { createHmac, createHash } from "node:crypto";

const HOST = process.env.S3_HOST || "s3.filebase.com";
const REGION = process.env.S3_REGION || "us-east-1";
const hmac = (k, d) => createHmac("sha256", k).update(d).digest();
const sha = (d) => createHash("sha256").update(d).digest("hex");
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
const encPath = (p) => p.split("/").map(enc).join("/");

export function s3Config() {
  const ak = process.env.FILEBASE_KEY, sk = process.env.FILEBASE_SECRET, bucket = process.env.FILEBASE_BUCKET;
  return ak && sk && bucket ? { ak, sk, bucket } : null;
}
function signingKey(sk, date) {
  return hmac(hmac(hmac(hmac("AWS4" + sk, date), REGION), "s3"), "aws4_request");
}
function stamp() {
  const d = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amz: d, date: d.slice(0, 8) };
}
export function presign(method, key, expires = 900) {
  const c = s3Config();
  if (!c) throw new Error("storage_not_configured");
  const { amz, date } = stamp();
  const path = "/" + enc(c.bucket) + "/" + encPath(key);
  const scope = `${date}/${REGION}/s3/aws4_request`;
  const q = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${c.ak}/${scope}`,
    "X-Amz-Date": amz,
    "X-Amz-Expires": String(expires),
    "X-Amz-SignedHeaders": "host",
  };
  const qs = Object.keys(q).sort().map((k) => `${enc(k)}=${enc(q[k])}`).join("&");
  const canon = [method, path, qs, `host:${HOST}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const sts = ["AWS4-HMAC-SHA256", amz, scope, sha(canon)].join("\n");
  const sig = createHmac("sha256", signingKey(c.sk, date)).update(sts).digest("hex");
  return `https://${HOST}${path}?${qs}&X-Amz-Signature=${sig}`;
}
async function signedRequest(method, key, query = "") {
  const c = s3Config();
  if (!c) throw new Error("storage_not_configured");
  const { amz, date } = stamp();
  const path = "/" + enc(c.bucket) + (key ? "/" + encPath(key) : "");
  const payload = sha("");
  const headers = { host: HOST, "x-amz-content-sha256": payload, "x-amz-date": amz };
  const names = Object.keys(headers).sort();
  const canon = [method, path, query, names.map((n) => `${n}:${headers[n]}\n`).join(""), names.join(";"), payload].join("\n");
  const scope = `${date}/${REGION}/s3/aws4_request`;
  const sts = ["AWS4-HMAC-SHA256", amz, scope, sha(canon)].join("\n");
  const sig = createHmac("sha256", signingKey(c.sk, date)).update(sts).digest("hex");
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${c.ak}/${scope}, SignedHeaders=${names.join(";")}, Signature=${sig}`;
  delete headers.host;
  return fetch(`https://${HOST}${path}${query ? "?" + query : ""}`, { method, headers });
}
export const deleteObject = async (key) => {
  const r = await signedRequest("DELETE", key);
  return r.status < 300 || r.status === 404;
};
export const headBucket = async () => (await signedRequest("GET", "", "list-type=2&max-keys=1")).status;
