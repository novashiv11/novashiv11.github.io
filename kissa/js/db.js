// Kissa: on-device storage (IndexedDB). Nothing here ever leaves the device.
// Thin on purpose: every rule about the data lives in model.js (and is unit-tested there).
// Errors thrown to the UI are plain Errors with a friendly message (model.MESSAGES); the original is in `cause`.
// Validation errors from normalize* (Error("title"), Error("name")) pass through unchanged.

import { reencodeBytes } from "./photos.js";
import { toB64 } from "./seal.js";
import { MAX_PER_PAGE } from "./photoutil.js";
import { normalizeInbox, parseInboxRows, parseVoiceRows, audioType } from "./capture.js";
import { newId, normalizeEntry, normalizeCast, normalizeRule, normalizeSetting, parseBackup, storageErrorMessage, MESSAGES } from "./model.js";

export const DB_NAME = "kissa";
export const SCHEMA = 4; // 2: the `photos` store (pages keep `photoIds`); 3: the `rules` store ("Rules I live by"); 4: `inbox` (loose pages) and `voice` (voice notes)
export const DATA_STORES = ["entries", "cast", "settings", "rules", "inbox"];
export const STORES = [...DATA_STORES, "photos", "voice"];

/** A friendly Error for the UI (validation errors are returned as they are). */
function friendly(err, fallback) {
  if (err && (err.message === "title" || err.message === "name" || err.message === "text")) return err;
  const e = new Error(storageErrorMessage(err, fallback));
  e.cause = err;
  return e;
}

let dbp = null;
/** Bumped after every write to pages, characters or photos: derived data (the search index, the link graph) is rebuilt when it changes. */
export const rev = { n: 0 };
const WATCHED = new Set(["entries", "cast", "photos", "rules"]);

/** The one cached connection (opened on first use; reset if the browser closes it or another tab upgrades). */
export function open() {
  if (dbp) return dbp;
  const p = new Promise((resolve, reject) => {
    const fail = (err) => { if (dbp === p) dbp = null; reject(friendly(err, MESSAGES.read)); };
    let req;
    try {
      if (typeof indexedDB === "undefined" || !indexedDB) throw new Error("no-indexeddb");
      req = indexedDB.open(DB_NAME, SCHEMA);
    } catch (err) { Promise.resolve().then(() => fail(err)); return; }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("entries")) {
        const s = db.createObjectStore("entries", { keyPath: "id" });
        s.createIndex("date", "date");
        s.createIndex("kind", "kind");
      }
      if (!db.objectStoreNames.contains("cast")) db.createObjectStore("cast", { keyPath: "id" });
      if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings", { keyPath: "key" });
      // v2: photos {id, entryId, blob, thumb, w, h, caption, createdAt}. Existing stores and rows are left exactly as they are.
      if (!db.objectStoreNames.contains("photos")) db.createObjectStore("photos", { keyPath: "id" }).createIndex("entryId", "entryId");
      // v3: rules {id, text, sources, status, recall, ...}. Existing stores and rows are left exactly as they are.
      if (!db.objectStoreNames.contains("rules")) db.createObjectStore("rules", { keyPath: "id" });
      // v4: inbox {id, text, url, title, images: [raw Blob], receivedAt, src, notes} and voice {id, entryId, blob, mime, ms, createdAt}. sw.js makes the same stores when a share arrives first.
      if (!db.objectStoreNames.contains("inbox")) db.createObjectStore("inbox", { keyPath: "id" });
      if (!db.objectStoreNames.contains("voice")) db.createObjectStore("voice", { keyPath: "id" }).createIndex("entryId", "entryId");
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); if (dbp === p) dbp = null; };
      db.onclose = () => { if (dbp === p) dbp = null; };
      resolve(db);
    };
    req.onerror = () => fail(req.error);
    req.onblocked = () => fail(new Error("blocked"));
  });
  dbp = p;
  return p;
}

/** Run `fn(tx)` in one transaction; resolves with fn's result on `oncomplete`, rejects with a friendly Error. */
async function run(stores, mode, fn) {
  const db = await open();
  const fallback = mode === "readwrite" ? MESSAGES.save : MESSAGES.read;
  return new Promise((resolve, reject) => {
    let tx, out;
    try { tx = db.transaction(stores, mode); } catch (err) { dbp = null; reject(friendly(err, fallback)); return; }
    const dirty = mode === "readwrite" && [].concat(stores).some((s) => WATCHED.has(s));
    if (dirty) rev.n++; // bumped before and after, so a read racing the write never keeps a stale copy
    tx.oncomplete = () => { if (dirty) rev.n++; resolve(out); };
    tx.onerror = () => reject(friendly(tx.error, fallback));
    tx.onabort = () => reject(friendly(tx.error || new Error("aborted"), fallback));
    try { out = fn(tx); } catch (err) { try { tx.abort(); } catch { /* already done */ } reject(friendly(err, fallback)); }
  });
}

/** Fill `box[key]` with the request's result when it succeeds. */
function into(req, box, key) { req.onsuccess = () => { box[key] = req.result; }; }

/** {entryId, caption} of every photo with a caption (no blobs kept), for search. */
export async function captions() {
  const out = [];
  await run("photos", "readonly", (tx) => {
    const rq = tx.objectStore("photos").openCursor();
    rq.onsuccess = () => { const c = rq.result; if (!c) return; if (c.value.caption) out.push({ entryId: c.value.entryId, caption: c.value.caption }); c.continue(); };
  });
  return out;
}

/** Every row in a store. */
export async function all(store) {
  const box = {};
  await run(store, "readonly", (tx) => into(tx.objectStore(store).getAll(), box, "v"));
  return box.v || [];
}

/** One row by id (or key), or null. */
export async function get(store, id) {
  const box = {};
  await run(store, "readonly", (tx) => into(tx.objectStore(store).get(id), box, "v"));
  return box.v ?? null;
}

/** Save a row (entries and cast are normalized first) and return what was stored. */
export async function put(store, obj) {
  let row;
  try {
    row = store === "entries" ? normalizeEntry(obj) : store === "cast" ? normalizeCast(obj) : store === "settings" ? normalizeSetting(obj) : store === "rules" ? normalizeRule(obj) : store === "inbox" ? normalizeInbox(obj, newId()) : obj;
  } catch (err) { throw friendly(err, MESSAGES.save); }
  if (!row) throw new Error(MESSAGES.save);
  await run(store, "readwrite", (tx) => { tx.objectStore(store).put(row); });
  return row;
}

/** Delete one row by id. */
export async function del(store, id) {
  if (store === "entries") { await delEntry(id); return; }
  await run(store, "readwrite", (tx) => { tx.objectStore(store).delete(id); });
}

/** Delete a page together with its photos and voice notes (blobs included), in one transaction. */
async function delEntry(id) {
  await run(["entries", "photos", "voice"], "readwrite", (tx) => {
    tx.objectStore("entries").delete(id);
    for (const s of ["photos", "voice"]) {
      const ix = tx.objectStore(s).index("entryId").openKeyCursor(IDBKeyRange.only(id));
      ix.onsuccess = () => { const c = ix.result; if (!c) return; tx.objectStore(s).delete(c.primaryKey); c.continue(); };
    }
  });
}

/** Delete everything in every store, in one transaction. */
export async function clearAll() {
  await run(STORES, "readwrite", (tx) => { STORES.forEach((s) => tx.objectStore(s).clear()); });
}

/** A setting's value, or `fallback` if it isn't set. */
export async function getSetting(key, fallback = null) {
  const row = await get("settings", key);
  return row && row.value !== undefined ? row.value : fallback;
}

/** Save a setting (theme is coerced to system|light|dark). */
export async function setSetting(key, value) {
  const row = await put("settings", { key, value });
  return row.value;
}

/** Remove a cast member and its id from every entry's castIds, in one transaction. */
export async function deleteCast(id) {
  const now = new Date().toISOString();
  await run(["cast", "entries"], "readwrite", (tx) => {
    tx.objectStore("cast").delete(id);
    tx.objectStore("entries").openCursor().onsuccess = (e) => {
      const c = e.target.result;
      if (!c) return;
      const entry = c.value;
      if (Array.isArray(entry.castIds) && entry.castIds.includes(id)) {
        c.update({ ...entry, castIds: entry.castIds.filter((x) => x !== id), updatedAt: now });
      }
      c.continue();
    };
  });
}

// ---------- photos ----------

/** Save photo rows {id, entryId, blob, thumb, w, h, caption, createdAt} in one transaction (all or none). */
export async function putPhotos(rows) {
  await run("photos", "readwrite", (tx) => { for (const r of rows) tx.objectStore("photos").put(r); });
}
/** One photo row (with its blobs), or null. */
export const getPhoto = (id) => get("photos", id);
/** The photos of a page, in the page's own photoIds order. */
export async function photosOf(entry) {
  const ids = (entry && entry.photoIds) || [];
  const rows = await Promise.all(ids.map((id) => get("photos", id).catch(() => null)));
  return rows.filter(Boolean);
}
/** Delete photos by id (their blobs go with the rows). */
export async function delPhotos(ids) {
  if (!ids.length) return;
  await run("photos", "readwrite", (tx) => { for (const id of ids) tx.objectStore("photos").delete(id); });
}
/** {count, bytes} of every stored photo (full size plus thumbnail), for Backstage and the backup size estimate. */
export async function photoStats() {
  let count = 0, bytes = 0;
  await run("photos", "readonly", (tx) => {
    const req = tx.objectStore("photos").openCursor();
    req.onsuccess = () => { const c = req.result; if (!c) return; count++; bytes += (c.value.blob ? c.value.blob.size : 0) + (c.value.thumb ? c.value.thumb.size : 0); c.continue(); };
  });
  return { count, bytes };
}
/** Remove photos whose page no longer exists (left behind by a save that was interrupted). Returns how many were removed. */
export async function gcPhotos() {
  const ids = new Set((await all("entries")).map((e) => e.id));
  const orphans = (await all("photos")).filter((p) => !ids.has(p.entryId)).map((p) => p.id);
  await delPhotos(orphans);
  const lost = (await all("voice")).filter((v) => !ids.has(v.entryId)).map((v) => v.id);
  if (lost.length) await run("voice", "readwrite", (tx) => { for (const id of lost) tx.objectStore("voice").delete(id); });
  return orphans.length + lost.length;
}

// ---------- loose pages and voice notes ----------

/** How many rows a store holds (no blobs read). */
export async function count(store) {
  const box = {};
  await run(store, "readonly", (tx) => into(tx.objectStore(store).count(), box, "v"));
  return box.v || 0;
}
/** Loose pages, oldest first. */
export async function inboxItems() { return (await all("inbox")).sort((a, b) => String(a.receivedAt).localeCompare(String(b.receivedAt))); }
/** A page's voice notes, oldest first. */
export async function voiceOf(entryId) {
  const box = {};
  await run("voice", "readonly", (tx) => into(tx.objectStore("voice").index("entryId").getAll(IDBKeyRange.only(entryId)), box, "v"));
  return (box.v || []).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
}
/** {count, bytes} of every voice note, for Backstage and the backup size estimate. */
export async function voiceStats() {
  let n = 0, bytes = 0;
  await run("voice", "readonly", (tx) => {
    const rq = tx.objectStore("voice").openCursor();
    rq.onsuccess = () => { const c = rq.result; if (!c) return; n++; bytes += c.value.blob ? c.value.blob.size : 0; c.continue(); };
  });
  return { count: n, bytes };
}

/** Everything, as a backup object ready for JSON.stringify. */
export async function exportBackup({ photos = false } = {}) {
  const box = {};
  const ss = photos ? STORES : DATA_STORES; // blobs are only read when they go into the file; `photos` means photos, voice notes and the photos of loose pages
  await run(ss, "readonly", (tx) => ss.forEach((s) => into(tx.objectStore(s).getAll(), box, s)));
  const rules = box.rules || []; // a file with rules says schema 3, so an older Kissa refuses it instead of silently dropping them
  const loose = [];
  for (const it of box.inbox || []) { // loose pages always travel (text and links); their photos only with the photos choice
    const images = photos ? await Promise.all((it.images || []).map(async (b) => ({ mime: b.type || "", data: toB64(new Uint8Array(await b.arrayBuffer())) }))) : [];
    if (it.text || it.url || it.title || images.length) loose.push({ id: it.id, text: it.text, url: it.url, title: it.title, receivedAt: it.receivedAt, src: it.src, notes: it.notes, images });
  }
  const out = { app: "kissa", schema: loose.length || (box.voice || []).length ? 4 : rules.length ? 3 : photos ? 2 : 1, exportedAt: new Date().toISOString(), cast: box.cast || [], settings: box.settings || [] };
  if (rules.length) out.rules = rules;
  if (loose.length) out.inbox = loose;
  if (!photos) { // without photos the file is the old format exactly: no photo links either
    out.entries = (box.entries || []).map((e) => { const { photoIds, ...rest } = e; return rest; });
    return out;
  }
  out.entries = box.entries || [];
  const have = new Set((box.photos || []).map((p) => p.id));
  out.entries = out.entries.map((e) => (e.photoIds ? { ...e, photoIds: e.photoIds.filter((id) => have.has(id)) } : e));
  out.photos = [];
  for (const p of box.photos || []) {
    out.photos.push({ id: p.id, entryId: p.entryId, caption: p.caption || "", w: p.w, h: p.h, createdAt: p.createdAt, mime: "image/jpeg", data: toB64(new Uint8Array(await p.blob.arrayBuffer())) });
  }
  const kept = new Set(out.entries.map((e) => e.id));
  const voice = [];
  for (const v of box.voice || []) if (kept.has(v.entryId)) voice.push({ id: v.id, entryId: v.entryId, ms: v.ms, mime: v.mime, createdAt: v.createdAt, data: toB64(new Uint8Array(await v.blob.arrayBuffer())) });
  if (voice.length) out.voice = voice;
  return out;
}

/** What a backup would weigh, in bytes: without photos (rows only) and with them (photos as base64 inside the file). */
export async function backupEstimate() {
  const { count, bytes } = await (async () => { let c = 0, b = 0; await run("photos", "readonly", (tx) => { const rq = tx.objectStore("photos").openCursor(); rq.onsuccess = () => { const cur = rq.result; if (!cur) return; c++; b += cur.value.blob ? cur.value.blob.size : 0; cur.continue(); }; }); return { count: c, bytes: b }; })();
  const inbox = await all("inbox"), raw = inbox.reduce((n, i) => n + (i.images || []).reduce((m, b) => m + b.size, 0), 0), shots = inbox.reduce((n, i) => n + (i.images || []).length, 0);
  const vs = await voiceStats();
  const rows = JSON.stringify({ e: await all("entries"), c: await all("cast"), r: await all("rules"), i: inbox.map((i) => ({ ...i, images: [] })) }).length;
  return { plain: rows + 2048, withPhotos: rows + 2048 + Math.ceil(((bytes + raw + vs.bytes) * 4) / 3), count, voice: vs.count, shots, media: count + vs.count + shots };
}

/**
 * Load a backup object. Every row is validated by model.parseBackup (non-Kissa files are refused, bad rows are
 * skipped and counted). "merge" (default): same id → the file's copy wins. "replace": clear every store, then write,
 * all in ONE transaction, so a failure (e.g. storage full) leaves the database as it was.
 * Returns {entries, cast, skipped}: rows written and rows skipped.
 */
export async function importBackup(obj, { mode = "merge" } = {}) {
  let data;
  try { data = parseBackup(obj); } catch (err) { throw friendly(err, MESSAGES.notKissa); }
  // "Replace" with a file that holds no usable page or character would only wipe the book: refuse it instead.
  const loose = parseInboxRows(obj.inbox), sounds = parseVoiceRows(obj.voice, new Set(data.entries.map((e) => e.id)));
  if (mode === "replace" && !data.entries.length && !data.cast.length && !data.rules.length && !loose.rows.length && (data.skipped || !Array.isArray(obj.entries))) throw friendly(new Error("not-kissa"), MESSAGES.notKissa);
  // Photos: re-encode every one (async work, so before the transaction opens). One that can't be read is skipped and counted.
  let skipped = data.skipped + loose.skipped + sounds.skipped;
  const photos = [];
  for (const p of data.photos) {
    try { const r = await reencodeBytes(p.bytes); photos.push({ id: p.id, entryId: p.entryId, blob: r.blob, thumb: r.thumb, w: r.w, h: r.h, caption: p.caption, createdAt: p.createdAt || new Date().toISOString() }); }
    catch { skipped++; }
  }
  // A page keeps only photo links that point at a stored picture (this file's, or in "merge" the ones already in the book).
  const have = new Set(photos.map((p) => p.id));
  const before = mode === "merge" ? new Map((await all("entries")).map((e) => [e.id, e])) : new Map();
  const stored = mode === "merge" ? new Set((await all("photos")).map((p) => p.id)) : new Set();
  const entries = data.entries.map((e) => {
    const old = before.get(e.id);
    const ids = [...new Set([...(e.photoIds || []).filter((id) => have.has(id)), ...((old && old.photoIds) || []).filter((id) => stored.has(id))])].slice(0, MAX_PER_PAGE);
    const { photoIds, ...rest } = e;
    return ids.length ? { ...rest, photoIds: ids } : rest;
  });
  // Loose pages and voice notes become Blobs here (their type comes from the magic bytes, never from the file). Loose-page photos stay raw until filed.
  const inboxRows = loose.rows.map((r) => ({ ...r, images: r.images.map((i) => new Blob([i.bytes], { type: i.mime })) }));
  const voiceRows = sounds.rows.map((r) => ({ id: r.id, entryId: r.entryId, blob: new Blob([r.bytes], { type: audioType(r.mime) }), mime: audioType(r.mime), ms: r.ms, createdAt: r.createdAt || new Date().toISOString() }));
  await run(STORES, "readwrite", (tx) => {
    if (mode === "replace") STORES.forEach((s) => tx.objectStore(s).clear());
    entries.forEach((r) => tx.objectStore("entries").put(r));
    data.cast.forEach((r) => tx.objectStore("cast").put(r));
    data.rules.forEach((r) => tx.objectStore("rules").put(r));
    data.settings.forEach((r) => tx.objectStore("settings").put(r));
    photos.forEach((r) => tx.objectStore("photos").put(r));
    inboxRows.forEach((r) => tx.objectStore("inbox").put(r));
    voiceRows.forEach((r) => tx.objectStore("voice").put(r));
  });
  return { entries: data.entries.length, cast: data.cast.length, rules: data.rules.length, photos: photos.length, inbox: inboxRows.length, voice: voiceRows.length, skipped };
}

// ---------- storage health ----------

/** Ask the browser to keep Kissa's data when space runs low; true if it will. */
export async function persist() {
  try {
    const st = navigator.storage;
    if (!st || !st.persist) return false;
    if (st.persisted && (await st.persisted())) return true;
    return await st.persist();
  } catch { return false; }
}

/** True if the browser has promised to keep Kissa's data. */
export async function isPersisted() {
  try {
    const st = navigator.storage;
    return !!(st && st.persisted && (await st.persisted()));
  } catch { return false; }
}

/** {usage, quota} in bytes, or null if the browser can't say. */
export async function estimate() {
  try {
    const st = navigator.storage;
    if (!st || !st.estimate) return null;
    const { usage = 0, quota = 0 } = await st.estimate();
    return { usage, quota };
  } catch { return null; }
}
