import test from "node:test";
import assert from "node:assert/strict";
import * as S from "../js/seal.js";

const sample = { app: "kissa", schema: 1, entries: [{ title: "Tea at dawn ☕", date: "2026-01-02" }], cast: [], settings: [] };
const fast = { iter: 2000 };

test("round trip, and the file is the documented shape", async () => {
  const text = await S.seal(sample, "correct horse battery", fast);
  const f = JSON.parse(text);
  assert.equal(f.format, "kissa-sealed"); assert.equal(f.v, 1);
  assert.equal(f.kdf.name, "PBKDF2-SHA256"); assert.equal(f.kdf.iter, 2000);
  assert.equal(S.fromB64(f.kdf.salt).length, 16); assert.equal(S.fromB64(f.iv).length, 12);
  assert.ok(!text.includes("Tea at dawn"), "plaintext leaked");
  assert.deepEqual(await S.open(text, "correct horse battery"), sample);
});
test("default work factor is at least 310k", () => assert.ok(S.ITER >= 310000));
test("two seals of the same book differ (fresh salt and iv)", async () => {
  assert.notEqual(await S.seal(sample, "same pass 1", fast), await S.seal(sample, "same pass 1", fast));
});
test("wrong passphrase", async () => {
  const text = await S.seal(sample, "right one 123", fast);
  await assert.rejects(S.open(text, "wrong one 123"), /bad-pass/);
  await assert.rejects(S.open(text, ""), /need-pass/);
});
test("tampered data, iv or header", async () => {
  const f = JSON.parse(await S.seal(sample, "right one 123", fast));
  const flip = (b64, i) => { const b = S.fromB64(b64); b[i] ^= 1; return S.toB64(b); };
  await assert.rejects(S.open(JSON.stringify({ ...f, data: flip(f.data, 3) }), "right one 123"), /bad-pass/);
  await assert.rejects(S.open(JSON.stringify({ ...f, iv: flip(f.iv, 0) }), "right one 123"), /bad-pass/);
  await assert.rejects(S.open(JSON.stringify({ ...f, kdf: { ...f.kdf, salt: flip(f.kdf.salt, 0) } }), "right one 123"), /bad-pass/);
  await assert.rejects(S.open(JSON.stringify({ ...f, kdf: { ...f.kdf, iter: 2001 } }), "right one 123"), /bad-pass/);
  await assert.rejects(S.open(JSON.stringify({ ...f, kdf: { ...f.kdf, iter: 1e12 } }), "right one 123"), /bad-file/);
  await assert.rejects(S.open(JSON.stringify({ ...f, data: "AAAA" }), "right one 123"), /bad-file/);
});
test("unicode passphrase (and NFC/NFD are the same passphrase)", async () => {
  const text = await S.seal(sample, "pässwörd 密码 🔑 chaí", fast);
  assert.deepEqual(await S.open(text, "pässwörd 密码 🔑 chaí"), sample);
  assert.deepEqual(await S.open(text, "pässwörd 密码 🔑 chaí"), sample);
});
test("plain files pass straight through; junk is refused", async () => {
  assert.deepEqual(await S.open(JSON.stringify(sample), ""), sample);
  await assert.rejects(S.open("not json", "x"), /not-json/);
  assert.equal(S.isSealed(sample), false);
});
test("size cap applies before decrypting", async () => {
  const text = await S.seal(sample, "right one 123", fast);
  await assert.rejects(S.open(text, "right one 123", { maxBytes: 10 }), /too-big/);
});
test("big books survive base64 chunking", async () => {
  const big = { ...sample, entries: Array.from({ length: 4000 }, (_, i) => ({ title: `Page ${i}`, body: "x".repeat(200) })) };
  assert.equal((await S.open(await S.seal(big, "right one 123", fast), "right one 123")).entries.length, 4000);
});
test("strength hint", () => {
  assert.equal(S.strength("short"), 0);
  assert.equal(S.strength("aaaaaaaa"), 1);
  assert.ok(S.strength("three little words") >= 2);
  assert.equal(S.strength("a long passphrase of many words"), 3);
});
