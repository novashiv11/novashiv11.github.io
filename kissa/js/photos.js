// Kissa: photos, processed on this phone only. A picked photo is decoded (turned upright by its own orientation), scaled to at most
// 1600 px, and written out again as a fresh JPEG: that re-encode drops every metadata block, including the GPS location.
// A 320 px thumbnail is made the same way. Nothing is uploaded; the canvas only ever holds pixels from the photo itself.

import { sniff, dimsOf, MAX_INPUT, LONG_SIDE, THUMB_SIDE, MAX_DIM, MAX_RESTORE_BYTES, MIME, fit } from "./photoutil.js";

export const gate = { locked: false }; // app.js sets it: while the book is locked no picture is ever turned into a URL

const QUALITY = 0.8, THUMB_QUALITY = 0.72;

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas"); c.width = w; c.height = h; return c;
}
const toJpeg = (canvas, q) => (canvas.convertToBlob ? canvas.convertToBlob({ type: "image/jpeg", quality: q })
  : new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("unreadable"))), "image/jpeg", q)));

async function decode(blob) {
  if (typeof createImageBitmap !== "function") throw new Error("unreadable");
  try { return await createImageBitmap(blob, { imageOrientation: "from-image" }); } // upright, whatever the camera's rotation tag said
  catch (e) { if (e && e.name === "InvalidStateError") throw new Error("unreadable"); }
  try { return await createImageBitmap(blob); } catch { throw new Error("unreadable"); }
}

async function draw(bmp, max, q) {
  const { w, h } = fit(bmp.width, bmp.height, max);
  const c = makeCanvas(w, h), g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); // JPEG has no transparency: a see-through PNG gets white, not black
  g.imageSmoothingQuality = "high";
  g.drawImage(bmp, 0, 0, w, h);
  return { blob: await toJpeg(c, q), w, h };
}

/**
 * A picked file -> { blob, thumb, w, h } (both JPEG, no metadata). Throws Error with message:
 * "too-big" (over 25 MB), "not-image" (not a picture), "unreadable" (this browser can't decode it, e.g. HEIC).
 */
export async function processFile(file) {
  if (!file || file.size > MAX_INPUT) throw new Error("too-big");
  if (file.type && !/^image\//.test(file.type)) throw new Error("not-image");
  const bmp = await decode(file);
  try {
    const full = await draw(bmp, LONG_SIDE, QUALITY), thumb = await draw(bmp, THUMB_SIDE, THUMB_QUALITY);
    return { blob: full.blob, thumb: thumb.blob, w: full.w, h: full.h };
  } finally { try { bmp.close(); } catch { /* ignore */ } }
}

/**
 * A photo from a backup file: only JPEG/PNG/WebP by magic bytes, size and dimensions checked from the header (before any decoding),
 * then re-encoded exactly like a new photo. Throws on anything else.
 */
export async function reencodeBytes(bytes) {
  const kind = sniff(bytes), d = kind && dimsOf(bytes);
  if (!kind || !d || bytes.length > MAX_RESTORE_BYTES || d.w < 1 || d.h < 1 || d.w > MAX_DIM || d.h > MAX_DIM) throw new Error("not-image");
  return processFile(new Blob([bytes], { type: MIME[kind] }));
}

// ---------- object URLs: made only on demand, never while locked, all revoked when the screen changes ----------

const urls = new Set(), byKey = new Map();
/** The URL of one stored picture ("thumb" or "blob"), made once per screen; null while locked or when the picture is gone. */
export async function urlOfPhoto(getRow, id, which) {
  const k = `${id}:${which}`;
  if (byKey.has(k)) return byKey.get(k);
  if (gate.locked) return null;
  const row = await getRow(id);
  if (gate.locked || !row || !row[which]) return null;
  const u = urlFor(row[which]); if (u) byKey.set(k, u);
  return u;
}
/** An object URL for a stored picture, or null while the book is locked. */
export function urlFor(blob) {
  if (gate.locked || !blob) return null;
  const u = URL.createObjectURL(blob); urls.add(u); return u;
}
/** Revoke every URL made so far (called whenever the screen changes or the book locks). */
export function revokeAll() { for (const u of urls) URL.revokeObjectURL(u); urls.clear(); byKey.clear(); }
