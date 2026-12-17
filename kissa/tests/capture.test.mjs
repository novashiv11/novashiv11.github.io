// 2.3: loose pages (inbox), voice notes, the share target wiring. Pure checks; the real service worker is exercised in e2e.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as C from "../js/capture.js";
import * as M from "../js/model.js";
import { toB64 } from "../js/seal.js";

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const png = (w, h) => { const b = new Uint8Array(33); b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]); new DataView(b.buffer).setUint32(16, w); new DataView(b.buffer).setUint32(20, h); return b; };
const webm = () => Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

test("sw.js repeats the inbox limits exactly, and the manifest declares the share target", () => {
  const lim = JSON.parse(read("sw.js").match(/const LIM = (\{[^}]+\})/)[1].replace(/(\w+):/g, '"$1":'));
  assert.deepEqual(lim, { max: C.INBOX.max, text: C.INBOX.text, title: C.INBOX.title, url: C.INBOX.url, images: C.INBOX.images, image: C.INBOX.image });
  const st = JSON.parse(read("manifest.webmanifest")).share_target;
  assert.equal(st.action, "./share"); assert.equal(st.method, "POST"); assert.equal(st.enctype, "multipart/form-data");
  assert.deepEqual(Object.keys(st.params).sort(), ["files", "text", "title", "url"]);
  assert.deepEqual(st.params.files, [{ name: "files", accept: ["image/*"] }]);
});

test("sw.js makes the same stores as db.js, never calls the network for a share, and the precache lists the new files", async () => {
  const sw = read("sw.js"), db = read("js/db.js");
  for (const s of ["entries", "cast", "settings", "photos", "rules", "inbox", "voice"]) { assert.ok(sw.includes(`"${s}"`), s); assert.ok(db.includes(`"${s}"`), s); }
  assert.match(sw, /indexedDB\.open\("kissa", 4\)/); assert.match(db, /SCHEMA = 4/);
  const share = sw.slice(sw.indexOf("async function takeShare"), sw.indexOf('self.addEventListener("fetch"'));
  assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(share), "takeShare touches the network");
  for (const f of ["js/capture.js", "js/views/inbox.js", "js/views/voicebox.js"]) { assert.ok(sw.includes(`"${f}"`), f); assert.ok(fs.existsSync(new URL(`../${f}`, import.meta.url))); }
  assert.match(read("index.html"), /media-src 'self' blob:;/);
});

test("normalizeInbox: clamps, drops nothing-rows, keeps only small blobs, safe ids", () => {
  assert.throws(() => C.normalizeInbox({ text: "   " }, "x1"), /empty/);
  const r = C.normalizeInbox({ id: "../evil", text: "t".repeat(9000), url: "https://example.com/" + "u".repeat(5000), title: "T".repeat(500), src: "wizard", images: [new Blob(["a"]), "junk", null], receivedAt: "nope", notes: { big: 5000, cut: 1 } }, "fresh1");
  assert.equal(r.id, "fresh1"); assert.equal(r.text.length, 4000); assert.equal(r.url.length, 2000); assert.equal(r.title.length, 140);
  assert.equal(r.src, "note"); assert.equal(r.images.length, 1); assert.equal(r.notes.big, 99); assert.equal(r.notes.cut, true);
  assert.ok(!Number.isNaN(Date.parse(r.receivedAt)));
});

test("titleOf / bodyOf / linkTo", () => {
  assert.equal(C.titleOf({ title: "A title", text: "x" }), "A title");
  assert.equal(C.titleOf({ text: "\n\nFirst line\nsecond" }), "First line");
  assert.equal(C.titleOf({ url: "https://example.com/a" }), "https://example.com/a");
  assert.equal(C.titleOf({}), "");
  assert.equal(C.bodyOf({ text: "hello", url: "https://example.com" }), "hello\nhttps://example.com");
  assert.ok(C.bodyOf({ text: "x".repeat(5000), url: "u" }).length <= 4000);
  assert.equal(C.linkTo("Sam [x]"), "[[Sam x]]");
});

test("parseInboxRows: hostile rows are skipped and counted, images need real magic bytes", () => {
  const good = { id: "l1", text: "<img src=x onerror=alert(1)>", url: "javascript:alert(1)", receivedAt: "2026-06-01T10:00:00.000Z", src: "share", images: [{ data: toB64(png(10, 10)) }, { data: toB64(new TextEncoder().encode("<svg onload=alert(1)>......")) }, { data: toB64(png(9000, 9000)) }] };
  const { rows, skipped } = C.parseInboxRows([good, { id: "l1", text: "dup" }, { id: "has space", text: "x" }, { id: "l2" }, "junk", null, { id: "l3", title: "ok" }]);
  assert.deepEqual(rows.map((r) => r.id), ["l1", "l3"]);
  assert.equal(rows[0].images.length, 1); assert.equal(rows[0].images[0].mime, "image/png");
  assert.equal(rows[0].text, "<img src=x onerror=alert(1)>"); // kept as plain text; the UI only ever uses textContent
  assert.equal(skipped, 7); // 2 bad images, a duplicate, a bad id, an empty row, junk, null
  assert.equal(C.parseInboxRows(Array.from({ length: 300 }, (_, i) => ({ id: `r${i}`, text: "t" }))).rows.length, C.INBOX.max);
});

test("parseVoiceRows: audio by magic bytes only, page must exist, caps hold", () => {
  const ok = { id: "v1", entryId: "e1", ms: 83000, data: toB64(webm()), createdAt: "2026-06-01T10:00:00.000Z" };
  const { rows, skipped } = C.parseVoiceRows([ok, { ...ok, id: "v2", data: toB64(new TextEncoder().encode("<html><script>alert(1)</script>")) }, { ...ok, id: "v3", entryId: "nope" }, { ...ok, id: "../x" }, { ...ok, id: "v5", ms: 99e9 }, "junk"], new Set(["e1"]));
  assert.deepEqual(rows.map((r) => [r.id, r.mime, r.ms]), [["v1", "audio/webm", 83000], ["v5", "audio/webm", C.VOICE.ms]]);
  assert.equal(skipped, 4);
  const many = C.parseVoiceRows(Array.from({ length: 30 }, (_, i) => ({ ...ok, id: `m${i}` })), new Set(["e1"]));
  assert.equal(many.rows.length, C.VOICE.perPage);
  assert.equal(C.parseVoiceRows([{ ...ok, data: "A".repeat(C.VOICE.bytes * 2) }], new Set(["e1"])).skipped, 1);
});

test("pickMime prefers WebM/Opus, then MP4 (Safari), and is null without MediaRecorder; fmtLen", () => {
  const rec = (types) => Object.assign(function () {}, { isTypeSupported: (m) => types.includes(m) });
  assert.equal(C.pickMime(rec(["audio/webm;codecs=opus", "audio/mp4"])), "audio/webm;codecs=opus");
  assert.equal(C.pickMime(rec(["audio/mp4"])), "audio/mp4");
  assert.equal(C.pickMime(rec([])), "");
  assert.equal(C.pickMime(undefined), null);
  assert.equal(C.fmtLen(83000), "1:23"); assert.equal(C.fmtLen(300000), "5:00"); assert.equal(C.fmtLen(-5), "0:00");
  assert.equal(C.audioType("audio/webm;codecs=opus"), "audio/webm"); assert.equal(C.audioType("text/html"), "audio/webm");
});

test("backups: schema 4 is read, schema 5 is refused (an older Kissa refuses 4 the same way)", () => {
  assert.doesNotThrow(() => M.parseBackup({ app: "kissa", schema: 4, entries: [] }));
  assert.throws(() => M.parseBackup({ app: "kissa", schema: 5, entries: [] }), /newer-schema/);
});
