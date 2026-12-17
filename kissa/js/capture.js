// Kissa 2.3 "Capture anywhere": the rules for loose pages (the inbox) and voice notes. Pure (no DOM, no storage), so node tests can use it.
// A loose page is {id, text, url, title, images: [Blob], receivedAt, src: "share"|"note", notes: {big, extra, cut}}. Its photos stay RAW
// (as shared) until the page is filed; they are then re-encoded like any 2.0 photo (EXIF and GPS dropped) and the raw blob is deleted.
// A voice note is {id, entryId, blob, mime, ms, createdAt}.

import { sniff, dimsOf, MAX_PER_PAGE, MAX_INPUT, MAX_DIM, MAX_RESTORE_BYTES, MIME } from "./photoutil.js";
import { fromB64 } from "./seal.js";

/** Limits. sw.js repeats the share ones in its own `LIM` (a classic script cannot import this); tests/capture.test.mjs keeps them equal. */
export const INBOX = { max: 100, text: 4000, title: 140, url: 2000, images: MAX_PER_PAGE, image: MAX_INPUT };
export const VOICE = { ms: 5 * 60 * 1000, minMs: 1000, bytes: 8 * 1024 * 1024, perPage: 10 };
export const AUDIO_MIME = ["audio/webm", "audio/mp4", "audio/ogg"];

const ID = (v) => (typeof v === "string" && v.length <= 100 && /^[\w.~-]+$/.test(v) ? v : null);
const clip = (v, n) => (typeof v === "string" ? Array.from(v.replace(/\u0000/g, "").trim()).slice(0, n).join("").trim() : "");
const iso = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);
const num = (v, max) => (Number.isFinite(v) && v >= 0 ? Math.min(Math.floor(v), max) : 0);

/** A clean loose page; throws Error("empty") when it holds nothing. `images` are kept as given (Blobs): they are checked when filed. */
export function normalizeInbox(raw, id, now = new Date()) {
  const r = raw && typeof raw === "object" ? raw : {};
  const text = clip(r.text, INBOX.text), url = clip(r.url, INBOX.url), title = clip(r.title, INBOX.title);
  const images = (Array.isArray(r.images) ? r.images : []).filter((b) => b && typeof b === "object" && typeof b.size === "number" && b.size <= INBOX.image).slice(0, INBOX.images);
  if (!text && !url && !title && !images.length) throw new Error("empty");
  const n = r.notes && typeof r.notes === "object" ? r.notes : {};
  return { id: ID(r.id) || id, text, url, title, images, receivedAt: iso(r.receivedAt) || new Date(now).toISOString(), src: r.src === "share" ? "share" : "note", notes: { big: num(n.big, 99), extra: num(n.extra, 99), cut: !!n.cut } };
}

/** The page title a loose page starts with: its title, else the first line of its text, else its link ("" when it only holds photos). */
export const titleOf = (it) => clip(it.title || String(it.text || "").split(/\n/).find((l) => l.trim()) || it.url || "", 140);
/** The page body a loose page starts with: the text, then the link on its own line (never more than a page body holds). */
export const bodyOf = (it) => clip([it.text, it.url].filter(Boolean).join("\n"), 4000);
/** "[[Name]]" for a character (brackets inside the name would end the link early). */
export const linkTo = (name) => `[[${String(name).replace(/[[\]]/g, "")}]]`;

// ---------- backup rows ----------

const AUDIO_MAGIC = (b) => (b.length > 12 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 ? "audio/webm" : b.length > 12 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 ? "audio/mp4" : b.length > 12 && b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53 ? "audio/ogg" : null);
const b64len = (n) => Math.ceil((n * 4) / 3) + 4;

/**
 * Loose pages of a backup file, checked: safe id, text clamped, images only if they are JPEG/PNG/WebP by magic bytes and sane in size
 * (up to 4 each), and at most INBOX.max rows. Returns { rows: [{..., images: [{bytes, mime}]}], skipped }.
 */
export function parseInboxRows(arr) {
  const rows = [], seen = new Set();
  let skipped = 0;
  for (const raw of Array.isArray(arr) ? arr.slice(0, 1000) : []) {
    try {
      const id = raw && typeof raw === "object" ? ID(raw.id) : null;
      if (!id || seen.has(id) || rows.length >= INBOX.max) throw new Error("row");
      const images = [];
      for (const im of Array.isArray(raw.images) ? raw.images.slice(0, INBOX.images) : []) {
        try {
          if (!im || typeof im.data !== "string" || im.data.length > b64len(MAX_RESTORE_BYTES)) throw new Error("size");
          const bytes = fromB64(im.data), kind = sniff(bytes), d = kind && dimsOf(bytes);
          if (!kind || !d || bytes.length > MAX_RESTORE_BYTES || d.w < 1 || d.h < 1 || d.w > MAX_DIM || d.h > MAX_DIM) throw new Error("image");
          images.push({ bytes, mime: MIME[kind] });
        } catch { skipped++; }
      }
      const row = normalizeInbox({ ...raw, images: [] }, id); // text, link, title, dates and notes get the same clean-up as a new loose page
      seen.add(id); rows.push({ ...row, images });
    } catch { skipped++; }
  }
  return { rows, skipped };
}

/** Voice notes of a backup file, checked: safe ids, a page in `entryIds`, audio by magic bytes (WebM, MP4 or Ogg), at most 8 MB, 5 minutes, 10 per page. */
export function parseVoiceRows(arr, entryIds) {
  const rows = [], perPage = new Map(), seen = new Set();
  let skipped = 0;
  for (const raw of Array.isArray(arr) ? arr.slice(0, 2000) : []) {
    try {
      if (!raw || typeof raw !== "object") throw new Error("row");
      const id = ID(raw.id), entryId = ID(raw.entryId);
      if (!id || !entryId || seen.has(id) || !entryIds.has(entryId) || (perPage.get(entryId) || 0) >= VOICE.perPage) throw new Error("ids");
      if (typeof raw.data !== "string" || raw.data.length > b64len(VOICE.bytes)) throw new Error("size");
      const bytes = fromB64(raw.data), mime = AUDIO_MAGIC(bytes);
      if (!mime || bytes.length > VOICE.bytes) throw new Error("audio");
      seen.add(id); perPage.set(entryId, (perPage.get(entryId) || 0) + 1);
      rows.push({ id, entryId, bytes, mime, ms: Math.max(1, num(raw.ms, VOICE.ms)), createdAt: iso(raw.createdAt) });
    } catch { skipped++; }
  }
  return { rows, skipped };
}

// ---------- voice notes ----------

/** The recording format to ask for: WebM/Opus where it exists, MP4 (Safari), else "" (the browser's own choice). null when MediaRecorder is missing. */
export function pickMime(rec = globalThis.MediaRecorder) {
  if (typeof rec !== "function") return null;
  const ok = (m) => { try { return !rec.isTypeSupported || rec.isTypeSupported(m); } catch { return false; } };
  return ["audio/webm;codecs=opus", "audio/mp4"].find(ok) || "";
}
/** "1:23" for 83000 ms (rounded down to whole seconds). */
export const fmtLen = (ms) => { const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
/** The plain type of a recorder's mime ("audio/webm;codecs=opus" -> "audio/webm"), only ever one of AUDIO_MIME. */
export const audioType = (m) => AUDIO_MIME.find((x) => String(m || "").toLowerCase().startsWith(x)) || "audio/webm";
