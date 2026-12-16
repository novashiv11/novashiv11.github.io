// Kissa: the link graph and the search index, built lazily on first use and cached in memory.
// They are rebuilt only when pages, characters or photo captions were written (db.rev), never per keystroke.
import * as db from "./db.js";
import { store } from "./core.js";
import { buildGraph, refKey } from "./links.js";
import { buildIndex } from "./search.js";

const stamp = () => `${db.rev.n}|${store.entries.length}|${store.cast.length}|${store.rules.length}`;
let gKey = "", G = null, T = null;
let iKey = "", I = null, building = null;

/** {backlinks, themes, themeNames, mentions, unresolved}; same object until something is written. */
export function graph() {
  const k = stamp();
  if (G && gKey === k) return G;
  G = buildGraph(store.entries, store.cast); gKey = k; T = null;
  return G;
}
/** refKey(label) -> {type:"entry"|"cast", id}. A character wins over a page of the same name; the newest page wins a duplicated title. */
export function targets() {
  graph();
  if (T) return T;
  T = new Map();
  for (const e of [...store.entries].sort((a, b) => (b.date || "").localeCompare(a.date || "") || String(a.id).localeCompare(String(b.id)))) { const k = refKey(e.title); if (k && !T.has(k)) T.set(k, { type: "entry", id: e.id }); }
  for (const c of [...store.cast].sort((a, b) => String(a.id).localeCompare(String(b.id)))) { const k = refKey(c.name); if (k && (!T.has(k) || T.get(k).type === "entry")) T.set(k, { type: "cast", id: c.id }); }
  return T;
}
/** The search index (async: photo captions are read once). Concurrent callers share one build. */
export async function searchIndex() {
  for (let tries = 0; tries < 3; tries++) {
    const k = stamp();
    if (I && iKey === k) return I;
    if (!building) building = (async () => { const caps = await db.captions().catch(() => []); I = buildIndex(store.entries, store.cast, caps, store.rules); iKey = k; })().finally(() => { building = null; });
    await building;
  }
  return I;
}
