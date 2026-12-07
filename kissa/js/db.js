// Kissa: on-device storage (IndexedDB). Nothing here ever leaves the device.
// Thin on purpose: every rule about the data lives in model.js (and is unit-tested there).
// Errors thrown to the UI are plain Errors with a friendly message (model.MESSAGES); the original is in `cause`.
// Validation errors from normalize* (Error("title"), Error("name")) pass through unchanged.

import { normalizeEntry, normalizeCast, normalizeSetting, parseBackup, newerRows, storageErrorMessage, MESSAGES } from "./model.js";

export const DB_NAME = "kissa";
export const SCHEMA = 1;
export const STORES = ["entries", "cast", "settings"];

/** A friendly Error for the UI (validation errors are returned as they are). */
function friendly(err, fallback) {
  if (err && (err.message === "title" || err.message === "name")) return err;
  const e = new Error(storageErrorMessage(err, fallback));
  e.cause = err;
  return e;
}

let dbp = null;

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
    tx.oncomplete = () => resolve(out);
    tx.onerror = () => reject(friendly(tx.error, fallback));
    tx.onabort = () => reject(friendly(tx.error || new Error("aborted"), fallback));
    try { out = fn(tx); } catch (err) { try { tx.abort(); } catch { /* already done */ } reject(friendly(err, fallback)); }
  });
}

/** Fill `box[key]` with the request's result when it succeeds. */
function into(req, box, key) { req.onsuccess = () => { box[key] = req.result; }; }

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
    row = store === "entries" ? normalizeEntry(obj) : store === "cast" ? normalizeCast(obj) : store === "settings" ? normalizeSetting(obj) : obj;
  } catch (err) { throw friendly(err, MESSAGES.save); }
  if (!row) throw new Error(MESSAGES.save);
  await run(store, "readwrite", (tx) => { tx.objectStore(store).put(row); });
  return row;
}

/** Delete one row by id. */
export async function del(store, id) {
  await run(store, "readwrite", (tx) => { tx.objectStore(store).delete(id); });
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

/** Everything, as a backup object ready for JSON.stringify. */
export async function exportBackup() {
  const box = {};
  await run(STORES, "readonly", (tx) => STORES.forEach((s) => into(tx.objectStore(s).getAll(), box, s)));
  return { app: "kissa", schema: SCHEMA, exportedAt: new Date().toISOString(), entries: box.entries || [], cast: box.cast || [], settings: box.settings || [] };
}

/**
 * Load a backup object. Every row is validated by model.parseBackup (non-Kissa files are refused).
 * "replace": clear, then write everything, in one transaction. "merge" (default): add new rows and replace
 * rows only where the file's copy is newer (by updatedAt). Returns how many rows were written.
 */
export async function importBackup(obj, { mode = "merge" } = {}) {
  let data;
  try { data = parseBackup(obj); } catch (err) { throw friendly(err, MESSAGES.notKissa); }
  const counts = { entries: 0, cast: 0, skipped: data.skipped };
  await run(STORES, "readwrite", (tx) => {
    const write = (store, rows) => {
      const os = tx.objectStore(store);
      rows.forEach((r) => os.put(r));
      if (store in counts) counts[store] = rows.length;
    };
    if (mode === "replace") {
      STORES.forEach((s) => tx.objectStore(s).clear());
      write("entries", data.entries); write("cast", data.cast); write("settings", data.settings);
      return;
    }
    for (const s of ["entries", "cast"]) {
      tx.objectStore(s).getAll().onsuccess = (e) => write(s, newerRows(e.target.result, data[s]));
    }
    write("settings", data.settings);
  });
  return counts;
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
