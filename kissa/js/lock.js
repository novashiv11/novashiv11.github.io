// Lock Kissa: pure helpers (no DOM, no storage). A PIN is kept only as a PBKDF2-SHA256 hash + salt; phone unlock is a WebAuthn
// credential whose public key we keep and whose assertions we verify here with WebCrypto. The lock keeps out someone holding
// your unlocked phone; it is not on-device encryption of your pages.
import { toB64, fromB64 } from "./seal.js";

export const PIN_ITER = 310000;
export const AFTER_MINUTES = [1, 5, 15];
const subtle = () => { const s = globalThis.crypto && globalThis.crypto.subtle; if (!s) throw new Error("no-crypto"); return s; };
const enc = new TextEncoder();

export const toB64u = (bytes) => toB64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const fromB64u = (s) => fromB64(String(s).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(s).length + 3) % 4));
export const sha256 = async (bytes) => new Uint8Array(await subtle().digest("SHA-256", bytes));
export const newChallenge = () => toB64u(globalThis.crypto.getRandomValues(new Uint8Array(32)));

// ---------- PIN ----------
export const validPin = (p) => typeof p === "string" && /^\d{4,8}$/.test(p);
async function derive(pin, salt, iter) {
  const base = await subtle().importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await subtle().deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, base, 256));
}
/** {v, iter, salt, hash} (base64): all that is stored of a PIN. */
export async function pinHash(pin, { iter = PIN_ITER } = {}) {
  if (!validPin(pin)) throw new Error("bad-pin");
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return { v: 1, iter, salt: toB64(salt), hash: toB64(await derive(pin, salt, iter)) };
}
export async function pinCheck(pin, rec) {
  if (!validPin(pin) || !rec || typeof rec.hash !== "string" || !Number.isInteger(rec.iter) || rec.iter < 1000 || rec.iter > 5000000) return false;
  let want, salt; try { want = fromB64(rec.hash); salt = fromB64(rec.salt); } catch { return false; }
  const got = await derive(pin, salt, rec.iter);
  if (got.length !== want.length) return false;
  let diff = 0; for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i];
  return diff === 0;
}

/** Seconds to wait after `fails` wrong tries in a row: nothing for 4, then 30 s after the 5th, doubling at every 5 more (cap one day). */
export function waitSeconds(fails) {
  if (!(fails >= 5)) return 0;
  return Math.min(30 * 2 ** (Math.floor(fails / 5) - 1), 86400);
}

/** True when the book was left (hidden) for `minutes` or more. No record of leaving means the book was just opened: lock. */
export function shouldLock(lastHidden, now, minutes) {
  if (typeof lastHidden !== "number") return true;
  return now - lastHidden >= minutes * 60000;
}

// ---------- WebAuthn ----------
/** authenticatorData: rpIdHash(32) | flags(1) | counter(4) | ... */
export function parseAuthData(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 37) throw new Error("bad-authdata");
  const f = bytes[32];
  return { rpIdHash: bytes.slice(0, 32), up: !!(f & 1), uv: !!(f & 4), counter: new DataView(bytes.buffer, bytes.byteOffset + 33, 4).getUint32(0) };
}
/** ECDSA signatures arrive DER-encoded; WebCrypto wants raw r||s. */
export function derToRaw(der, size = 32) {
  let i = 0;
  if (der[i++] !== 0x30) throw new Error("bad-der");
  let len = der[i++]; if (len & 0x80) { i += len & 0x7f; }
  const part = () => {
    if (der[i++] !== 0x02) throw new Error("bad-der");
    const n = der[i++]; let v = der.slice(i, i + n); i += n;
    while (v.length > size && v[0] === 0) v = v.slice(1);
    if (v.length > size) throw new Error("bad-der");
    const out = new Uint8Array(size); out.set(v, size - v.length); return out;
  };
  const r = part(), s = part();
  const out = new Uint8Array(size * 2); out.set(r, 0); out.set(s, size); return out;
}
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Check a navigator.credentials.get() result against the stored public key {alg: -7|-257, spki: base64}.
 * assertion fields are base64url. Resolves true, or throws Error with a short code.
 */
export async function verifyAssertion({ key, assertion, challenge, origin, rpId }) {
  if (!key || (key.alg !== -7 && key.alg !== -257)) throw new Error("bad-key");
  const authData = fromB64u(assertion.authenticatorData), clientBytes = fromB64u(assertion.clientDataJSON);
  let client; try { client = JSON.parse(new TextDecoder().decode(clientBytes)); } catch { throw new Error("bad-client"); }
  if (client.type !== "webauthn.get") throw new Error("bad-type");
  if (client.challenge !== challenge) throw new Error("bad-challenge");
  if (client.origin !== origin) throw new Error("bad-origin");
  const a = parseAuthData(authData);
  if (!same(a.rpIdHash, await sha256(enc.encode(rpId)))) throw new Error("bad-rp");
  if (!a.up || !a.uv) throw new Error("no-uv");
  const data = new Uint8Array(authData.length + 32); data.set(authData, 0); data.set(await sha256(clientBytes), authData.length);
  const sig = fromB64u(assertion.signature), spki = fromB64(key.spki);
  let ok;
  if (key.alg === -7) {
    const k = await subtle().importKey("spki", spki, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    ok = await subtle().verify({ name: "ECDSA", hash: "SHA-256" }, k, derToRaw(sig), data);
  } else {
    const k = await subtle().importKey("spki", spki, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    ok = await subtle().verify({ name: "RSASSA-PKCS1-v1_5" }, k, sig, data);
  }
  if (!ok) throw new Error("bad-signature");
  return true;
}
