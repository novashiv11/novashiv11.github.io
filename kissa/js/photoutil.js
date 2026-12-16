// Kissa: photo rules that need no browser (so they are unit-tested in node). Pure: bytes in, facts out.
// Photos are re-encoded on this phone before they are stored (see photos.js); these helpers check what comes back from a backup file
// and prove that a stored photo carries no metadata (no EXIF, so no GPS location).

import { fromB64 } from "./seal.js";

export const MAX_PER_PAGE = 4;              // photos on one page
export const MAX_INPUT = 25 * 1024 * 1024;  // a photo bigger than this (bytes) is refused
export const LONG_SIDE = 1600;              // stored photos are scaled to at most this on the long side
export const THUMB_SIDE = 320;              // and get a thumbnail this size
export const MAX_DIM = 4096;                // a backup's photo bigger than this (either side) is refused before it is decoded
export const MAX_CAPTION = 140;
export const MAX_RESTORE_BYTES = 12 * 1024 * 1024; // one photo inside a backup
export const PHOTO_BACKUP_BYTES = 300 * 1024 * 1024; // a backup file with photos may be this big (without photos: 20 MB)

const eq = (b, at, bytes) => bytes.every((v, i) => b[at + i] === v);

/** "jpeg", "png", "webp" from the first bytes (the magic numbers), or null: nothing else is ever accepted. */
export function sniff(b) {
  if (!b || b.length < 12) return null;
  if (eq(b, 0, [0xff, 0xd8, 0xff])) return "jpeg";
  if (eq(b, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (eq(b, 0, [0x52, 0x49, 0x46, 0x46]) && eq(b, 8, [0x57, 0x45, 0x42, 0x50])) return "webp";
  return null;
}
export const MIME = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

/** The marker bytes of a JPEG's segments, in order, up to the start of the scan (0xE1 = APP1 = EXIF/XMP, 0xED = APP13 = IPTC). */
export function jpegMarkers(b) {
  const out = [];
  if (sniff(b) !== "jpeg") return out;
  let i = 2;
  while (i + 3 < b.length) {
    if (b[i] !== 0xff) break;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    out.push(m);
    if (m === 0xda || m === 0xd9) break; // scan data / end: nothing but pixels follows
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) { i += 2; continue; } // markers without a length
    i += 2 + ((b[i + 2] << 8) | b[i + 3]);
  }
  return out;
}
/** True when a JPEG carries any metadata block: EXIF/XMP (APP1), IPTC (APP13) or a comment. */
export const hasMetadata = (b) => jpegMarkers(b).some((m) => m === 0xe1 || m === 0xed || m === 0xfe);
/** True when the bytes contain an EXIF block anywhere in the first 64 KB (a belt-and-braces check on top of the marker walk). */
export function hasExifText(b) {
  const n = Math.min(b.length, 65536);
  for (let i = 0; i + 5 < n; i++) if (b[i] === 0x45 && b[i + 1] === 0x78 && b[i + 2] === 0x69 && b[i + 3] === 0x66 && b[i + 4] === 0 && b[i + 5] === 0) return true; // "Exif\0\0"
  return false;
}

/** {w, h} read from the file header without decoding (so a huge image is refused cheaply), or null. */
export function dimsOf(b) {
  const kind = sniff(b);
  if (kind === "png") return b.length >= 24 ? { w: ((b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19]) >>> 0, h: ((b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23]) >>> 0 } : null;
  if (kind === "jpeg") {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8] };
      if (m === 0xda || m === 0xd9) return null;
      i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    }
    return null;
  }
  if (kind === "webp") {
    const tag = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (tag === "VP8X" && b.length >= 30) return { w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
    if (tag === "VP8L" && b.length >= 25) { const v = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24); return { w: 1 + (v & 0x3fff), h: 1 + ((v >> 14) & 0x3fff) }; }
    if (tag === "VP8 " && b.length >= 30) return { w: (b[26] | (b[27] << 8)) & 0x3fff, h: (b[28] | (b[29] << 8)) & 0x3fff };
  }
  return null;
}

/** Scale (w, h) down so the long side is at most `max` (never up). */
export function fit(w, h, max) {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

const ID = (v) => (typeof v === "string" && v.length <= 100 && /^[\w.~-]+$/.test(v) ? v : null);

/**
 * The photo rows of a backup file, checked: a valid id and page id, base64 that decodes to JPEG/PNG/WebP by its magic bytes,
 * dimensions in 1..MAX_DIM, a caption of at most 140 characters, at most 4 per page, and only for pages in `entryIds`.
 * Returns { rows: [{ id, entryId, bytes, mime, w, h, caption, createdAt }], skipped }.
 */
export function parsePhotoRows(arr, entryIds) {
  const rows = [], perPage = new Map(), seen = new Set();
  let skipped = 0;
  for (const raw of Array.isArray(arr) ? arr.slice(0, 4000) : []) {
    try {
      if (!raw || typeof raw !== "object") throw new Error("row");
      const id = ID(raw.id), entryId = ID(raw.entryId);
      if (!id || !entryId || seen.has(id) || !entryIds.has(entryId) || (perPage.get(entryId) || 0) >= MAX_PER_PAGE) throw new Error("ids");
      if (typeof raw.data !== "string" || raw.data.length > MAX_RESTORE_BYTES * 1.4) throw new Error("size");
      const bytes = fromB64(raw.data);
      if (bytes.length > MAX_RESTORE_BYTES) throw new Error("size");
      const kind = sniff(bytes), d = kind && dimsOf(bytes);
      if (!kind || !d || d.w < 1 || d.h < 1 || d.w > MAX_DIM || d.h > MAX_DIM) throw new Error("image");
      const cap = typeof raw.caption === "string" ? Array.from(raw.caption.trim()).slice(0, MAX_CAPTION).join("").trim() : "";
      const at = typeof raw.createdAt === "string" && !Number.isNaN(Date.parse(raw.createdAt)) ? new Date(raw.createdAt).toISOString() : null;
      seen.add(id); perPage.set(entryId, (perPage.get(entryId) || 0) + 1);
      rows.push({ id, entryId, bytes, mime: MIME[kind], w: d.w, h: d.h, caption: cap, createdAt: at });
    } catch { skipped++; }
  }
  return { rows, skipped };
}
