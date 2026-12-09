import test from "node:test";
import assert from "node:assert/strict";
import * as L from "../js/lock.js";

const subtle = globalThis.crypto.subtle, enc = new TextEncoder();

test("PIN: only a salted hash is produced, and it checks", async () => {
  const rec = await L.pinHash("4821", { iter: 2000 });
  assert.deepEqual(Object.keys(rec).sort(), ["hash", "iter", "salt", "v"]);
  assert.ok(!JSON.stringify(rec).includes("4821"));
  assert.ok(await L.pinCheck("4821", rec));
  assert.ok(!(await L.pinCheck("4822", rec)));
  assert.ok(!(await L.pinCheck("abcd", rec)));
  const again = await L.pinHash("4821", { iter: 2000 });
  assert.notEqual(rec.salt, again.salt); assert.notEqual(rec.hash, again.hash);
  assert.ok(!(await L.pinCheck("4821", { ...rec, hash: again.hash })));
  assert.ok(!(await L.pinCheck("4821", null)));
});
test("PIN: default work factor is 310k; shape is 4 to 8 digits", async () => {
  assert.equal(L.PIN_ITER, 310000);
  for (const ok of ["1234", "12345678", "0000"]) assert.ok(L.validPin(ok));
  for (const no of ["123", "123456789", "12a4", "", " 1234", 1234]) assert.ok(!L.validPin(no));
  await assert.rejects(L.pinHash("12"), /bad-pin/);
});
test("backoff: free for 4 tries, then 30 s, doubling every 5", () => {
  assert.deepEqual([0, 1, 4].map(L.waitSeconds), [0, 0, 0]);
  assert.equal(L.waitSeconds(5), 30); assert.equal(L.waitSeconds(9), 30);
  assert.equal(L.waitSeconds(10), 60); assert.equal(L.waitSeconds(15), 120); assert.equal(L.waitSeconds(1000), 86400);
});
test("shouldLock: after N minutes away, and on a fresh open", () => {
  assert.equal(L.shouldLock(1000, 1000 + 59999, 1), false);
  assert.equal(L.shouldLock(1000, 1000 + 60000, 1), true);
  assert.equal(L.shouldLock(0, 14 * 60000, 15), false);
  assert.equal(L.shouldLock(0, 15 * 60000, 15), true);
  assert.equal(L.shouldLock(null, 5, 5), true);
});
test("base64url round trip", () => {
  const b = new Uint8Array([251, 255, 0, 1, 2, 250]);
  assert.deepEqual(L.fromB64u(L.toB64u(b)), b);
  assert.ok(!/[+/=]/.test(L.toB64u(b)));
});

// DER-encode a raw r||s signature (what an authenticator sends)
function rawToDer(raw) {
  const int = (v) => { let i = 0; while (i < v.length - 1 && v[i] === 0) i++; v = v.slice(i); if (v[0] & 0x80) v = Uint8Array.from([0, ...v]); return [2, v.length, ...v]; };
  const body = [...int(raw.slice(0, 32)), ...int(raw.slice(32))];
  return Uint8Array.from([0x30, body.length, ...body]);
}
async function authenticate({ alg = -7, rpId = "kissa.test", origin = "https://kissa.test", flags = 0x05, type = "webauthn.get", challenge, tamper } = {}) {
  const gen = alg === -7
    ? await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])
    : await subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const spki = new Uint8Array(await subtle.exportKey("spki", gen.publicKey));
  const authData = new Uint8Array(37); authData.set(new Uint8Array(await subtle.digest("SHA-256", enc.encode(rpId))), 0); authData[32] = flags; authData[36] = 7;
  const ch = challenge ?? L.newChallenge();
  const client = enc.encode(JSON.stringify({ type, challenge: ch, origin, crossOrigin: false }));
  const data = new Uint8Array([...authData, ...new Uint8Array(await subtle.digest("SHA-256", client))]);
  let sig = new Uint8Array(await subtle.sign(alg === -7 ? { name: "ECDSA", hash: "SHA-256" } : { name: "RSASSA-PKCS1-v1_5" }, gen.privateKey, data));
  if (alg === -7) sig = rawToDer(sig);
  if (tamper === "sig") sig[sig.length - 1] ^= 1;
  return { key: { alg, spki: Buffer.from(spki).toString("base64") }, challenge: ch,
    assertion: { authenticatorData: L.toB64u(authData), clientDataJSON: L.toB64u(client), signature: L.toB64u(sig) }, origin: "https://kissa.test", rpId: "kissa.test" };
}
test("WebAuthn ES256 assertion verifies", async () => assert.ok(await L.verifyAssertion(await authenticate())));
test("WebAuthn RS256 assertion verifies", async () => assert.ok(await L.verifyAssertion(await authenticate({ alg: -257 }))));
test("WebAuthn refuses: bad signature, wrong challenge/origin/rp/type, missing UV or UP", async () => {
  await assert.rejects(L.verifyAssertion(await authenticate({ tamper: "sig" })), /bad-signature/);
  const a = await authenticate();
  await assert.rejects(L.verifyAssertion({ ...a, challenge: L.newChallenge() }), /bad-challenge/);
  await assert.rejects(L.verifyAssertion({ ...a, origin: "https://evil.test" }), /bad-origin/);
  await assert.rejects(L.verifyAssertion({ ...a, rpId: "other.test" }), /bad-rp/);
  await assert.rejects(L.verifyAssertion(await authenticate({ type: "webauthn.create" })), /bad-type/);
  await assert.rejects(L.verifyAssertion(await authenticate({ flags: 0x01 })), /no-uv/);
  await assert.rejects(L.verifyAssertion(await authenticate({ flags: 0x04 })), /no-uv/);
  const b = await authenticate();
  await assert.rejects(L.verifyAssertion({ ...b, key: (await authenticate()).key }), /bad-signature/);
});
test("DER to raw handles short and padded integers", () => {
  const raw = new Uint8Array(64).fill(0x81); raw[0] = 0; raw[1] = 5; raw[32] = 0x80;
  assert.deepEqual(L.derToRaw(rawToDer(raw)), raw);
});
test("parseAuthData reads flags and counter", () => {
  const b = new Uint8Array(37); b[32] = 5; b[36] = 9;
  const p = L.parseAuthData(b); assert.ok(p.up && p.uv); assert.equal(p.counter, 9);
  assert.throws(() => L.parseAuthData(new Uint8Array(10)));
});
