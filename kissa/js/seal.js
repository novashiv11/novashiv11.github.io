// Sealed backups: PBKDF2-SHA256 -> AES-GCM 256, WebCrypto only. Pure (no DOM, no storage): the passphrase lives in a variable and nowhere else.
// File: JSON {format:"kissa-sealed", v:1, kdf:{name:"PBKDF2-SHA256", iter, salt}, iv, data} with salt, iv and data in base64.
export const FORMAT = "kissa-sealed";
export const ITER = 310000;
export const MIN_LENGTH = 8;
const MAX_ITER = 5000000, AAD = new TextEncoder().encode("kissa-sealed:1");

const subtle = () => { const s = globalThis.crypto && globalThis.crypto.subtle; if (!s) throw new Error("no-crypto"); return s; };

export function toB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export function fromB64(str) {
  const bin = atob(String(str));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function keyFor(pass, salt, iter) {
  const base = await subtle().importKey("raw", new TextEncoder().encode(String(pass).normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  return subtle().deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

/** True when `x` (an object) is a sealed Kissa file. */
export const isSealed = (x) => !!x && typeof x === "object" && x.format === FORMAT;

/** A rough 0..3 strength: 0 too short, 1 weak, 2 fair, 3 strong. Only a hint; the minimum length is the rule. */
export function strength(pass) {
  const p = String(pass || "");
  if (p.length < MIN_LENGTH) return 0;
  const kinds = [/[a-zß-ɏͰ-￿]/, /[A-Z]/, /\d/, /[^\p{L}\p{N}]/u].filter((r) => r.test(p)).length;
  const words = p.trim().split(/\s+/).length;
  if (p.length >= 16 || (p.length >= 12 && (kinds >= 3 || words >= 3))) return 3;
  if (p.length >= 11 || kinds >= 3 || words >= 2) return 2;
  return 1;
}

/** Seal a plain backup object with a passphrase. Returns the file's text. */
export async function seal(obj, pass, { iter = ITER } = {}) {
  if (typeof pass !== "string" || !pass) throw new Error("no-pass");
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16)), iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(pass, salt, iter);
  const data = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv, additionalData: AAD }, key, new TextEncoder().encode(JSON.stringify(obj))));
  return JSON.stringify({ format: FORMAT, v: 1, kdf: { name: "PBKDF2-SHA256", iter, salt: toB64(salt) }, iv: toB64(iv), data: toB64(data) });
}

/**
 * Read a backup file's text. A plain file comes straight back as an object (no passphrase needed).
 * A sealed one is decrypted: errors are "not-json", "bad-file", "need-pass", "bad-pass" (wrong passphrase or damaged file), "too-big".
 */
export async function open(text, pass, { maxBytes = Infinity } = {}) {
  let o;
  try { o = JSON.parse(text); } catch { throw new Error("not-json"); }
  if (!isSealed(o)) return o;
  const k = o.kdf;
  if (o.v !== 1 || !k || k.name !== "PBKDF2-SHA256" || !Number.isInteger(k.iter) || k.iter < 1000 || k.iter > MAX_ITER || typeof o.data !== "string") throw new Error("bad-file");
  let salt, iv, data;
  try { salt = fromB64(k.salt); iv = fromB64(o.iv); data = fromB64(o.data); } catch { throw new Error("bad-file"); }
  if (salt.length !== 16 || iv.length !== 12 || data.length < 16) throw new Error("bad-file");
  if (data.length - 16 > maxBytes) throw new Error("too-big");
  if (typeof pass !== "string" || !pass) throw new Error("need-pass");
  let plain;
  try { plain = await subtle().decrypt({ name: "AES-GCM", iv, additionalData: AAD }, await keyFor(pass, salt, k.iter), data); } catch { throw new Error("bad-pass"); }
  try { return JSON.parse(new TextDecoder().decode(plain)); } catch { throw new Error("bad-file"); }
}
