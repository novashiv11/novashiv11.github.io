import { test } from "node:test";
import assert from "node:assert/strict";
import * as U from "../js/photoutil.js";
import * as M from "../js/model.js";
import { toB64 } from "../js/seal.js";

const seg = (marker, body) => [0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 255, ...body];
const exifGps = [...Buffer.from("Exif\0\0"), 0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x25, 0x88, 4, 0, 1, 0, 0, 0, 26, 0, 0, 0]; // an EXIF block that names a GPS IFD
const jpeg = ({ app1 = false, w = 640, h = 480 } = {}) => Uint8Array.from([0xff, 0xd8, ...seg(0xe0, [...Buffer.from("JFIF\0"), 1, 1, 0, 0, 1, 0, 1, 0, 0]), ...(app1 ? seg(0xe1, exifGps) : []),
  ...seg(0xc0, [8, h >> 8, h & 255, w >> 8, w & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]), ...seg(0xda, [3, 1, 0, 2, 0x11, 3, 0x11, 0, 0x3f, 0]), 1, 2, 3, 0xff, 0xd9]);
const png = (w, h) => { const b = new Uint8Array(33); b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]); new DataView(b.buffer).setUint32(16, w); new DataView(b.buffer).setUint32(20, h); return b; };
const webpX = (w, h) => { const b = new Uint8Array(30); b.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58, 10, 0, 0, 0, 0, 0, 0, 0]); const a = w - 1, c = h - 1; b.set([a & 255, (a >> 8) & 255, (a >> 16) & 255, c & 255, (c >> 8) & 255, (c >> 16) & 255], 24); return b; };

test("sniff: only JPEG, PNG and WebP, by their first bytes", () => {
  assert.equal(U.sniff(jpeg()), "jpeg"); assert.equal(U.sniff(png(2, 2)), "png"); assert.equal(U.sniff(webpX(2, 2)), "webp");
  assert.equal(U.sniff(Uint8Array.from(Buffer.from("GIF89a-------------"))), null);
  assert.equal(U.sniff(Uint8Array.from(Buffer.from("<svg xmlns=...></svg>"))), null);
  assert.equal(U.sniff(new Uint8Array(4)), null); assert.equal(U.sniff(null), null);
});

test("jpegMarkers / hasMetadata: an APP1 (EXIF with GPS) block is found, and a clean JPEG has none", () => {
  assert.deepEqual(U.jpegMarkers(jpeg()), [0xe0, 0xc0, 0xda]);
  assert.deepEqual(U.jpegMarkers(jpeg({ app1: true })), [0xe0, 0xe1, 0xc0, 0xda]);
  assert.equal(U.hasMetadata(jpeg({ app1: true })), true); assert.equal(U.hasMetadata(jpeg()), false);
  assert.equal(U.hasExifText(jpeg({ app1: true })), true); assert.equal(U.hasExifText(jpeg()), false);
  assert.deepEqual(U.jpegMarkers(png(1, 1)), []);
});

test("dimsOf: read from the header for each format", () => {
  assert.deepEqual(U.dimsOf(jpeg({ w: 640, h: 480 })), { w: 640, h: 480 });
  assert.deepEqual(U.dimsOf(jpeg({ app1: true, w: 100, h: 3000 })), { w: 100, h: 3000 });
  assert.deepEqual(U.dimsOf(png(800, 600)), { w: 800, h: 600 });
  assert.deepEqual(U.dimsOf(webpX(1024, 768)), { w: 1024, h: 768 });
  assert.equal(U.dimsOf(new Uint8Array(40)), null);
});

test("fit: long side at most the limit, never enlarged", () => {
  assert.deepEqual(U.fit(4000, 3000, 1600), { w: 1600, h: 1200 });
  assert.deepEqual(U.fit(3000, 4000, 1600), { w: 1200, h: 1600 });
  assert.deepEqual(U.fit(800, 600, 1600), { w: 800, h: 600 });
  assert.deepEqual(U.fit(1, 5000, 320), { w: 1, h: 320 });
});

const row = (id, entryId, bytes, extra = {}) => ({ id, entryId, data: toB64(bytes), caption: "c", ...extra });
test("parsePhotoRows: magic bytes, dimensions, ids, caption, 4 per page, known pages only", () => {
  const E = new Set(["e1", "e2"]);
  const ok = U.parsePhotoRows([row("p1", "e1", jpeg()), row("p2", "e1", png(800, 600)), row("p3", "e2", webpX(10, 10), { caption: "x".repeat(300) })], E);
  assert.equal(ok.rows.length, 3); assert.equal(ok.skipped, 0);
  assert.equal(ok.rows[0].mime, "image/jpeg"); assert.equal(ok.rows[1].w, 800); assert.equal(ok.rows[2].caption.length, 140);
  const bad = U.parsePhotoRows([
    row("a", "e1", Uint8Array.from(Buffer.from("this is not an image at all"))), // wrong magic
    row("b", "e1", jpeg({ w: 5000, h: 100 })), row("c", "e1", png(10, 4097)), // too big a side
    row("d", "nope", jpeg()), row("e", "e1", jpeg(), { data: "%%%not base64" }), row("../x", "e1", jpeg()), null, "str",
    row("p1", "e1", jpeg()), row("p1", "e1", jpeg()), // a duplicate id
  ], E);
  assert.equal(bad.rows.length, 1); assert.equal(bad.rows[0].id, "p1"); assert.equal(bad.skipped, 9);
  const many = U.parsePhotoRows(Array.from({ length: 6 }, (_, i) => row(`m${i}`, "e1", jpeg())), E);
  assert.equal(many.rows.length, 4); assert.equal(many.skipped, 2);
  assert.deepEqual(U.parsePhotoRows(undefined, E), { rows: [], skipped: 0 });
});

test("normalizeEntry: photoIds are a list of at most 4 clean, unique ids; absent when empty", () => {
  const base = { title: "T", kind: "event" };
  assert.equal("photoIds" in M.normalizeEntry({ ...base }), false);
  assert.deepEqual(M.normalizeEntry({ ...base, photoIds: ["a", "b", "a", "c", "d", "e", "f"] }).photoIds, ["a", "b", "c", "d"]);
  assert.deepEqual(M.normalizeEntry({ ...base, photoIds: ["ok", "", null, 5, "has space", "../x", "fine-1"] }).photoIds, ["ok", "fine-1"]);
  assert.equal("photoIds" in M.normalizeEntry({ ...base, photoIds: "abc" }), false);
});

test("parseBackup: schema 2 is read, schema 4 is refused, photos for unknown pages and bad bytes are skipped", () => {
  const e = { id: "e1", title: "T", kind: "event", date: "2026-01-02", photoIds: ["p1", "p9"] };
  const b = M.parseBackup({ app: "kissa", schema: 2, entries: [e], cast: [], settings: [], photos: [row("p1", "e1", jpeg()), row("p2", "zz", jpeg()), row("p3", "e1", new Uint8Array(40))] });
  assert.equal(b.photos.length, 1); assert.equal(b.photos[0].id, "p1"); assert.equal(b.skipped, 2);
  assert.throws(() => M.parseBackup({ app: "kissa", schema: 4, entries: [] }), /newer-schema/);
  assert.equal(M.parseBackup({ app: "kissa", schema: 1, entries: [e] }).photos.length, 0);
  assert.ok(M.BACKUP_LIMITS.photoBytes >= 300 * 1024 * 1024);
});
