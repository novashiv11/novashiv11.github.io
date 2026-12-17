// Kissa: universal search. Pure and deterministic: no DOM, no i18n, no network, no clock.
// An inverted index over every user text of every page (and character names/notes, photo captions), built in memory.
// Normalised for Latin (case, accents), Devanagari (nukta, chandrabindu), Arabic (tashkeel, tatweel, alef/yeh/teh-marbuta variants)
// and Hinglish spelling variants. Results carry snippets as plain text plus match ranges: show them with textContent.

import { entryTexts, parseRefs, refKey } from "./links.js";

const TOKEN_RE = /[\p{L}\p{M}\p{N}]+/gu;
const cache = new Map();

/** NFKC, lower-case, no Latin diacritics, Arabic tashkeel/tatweel (alef, yeh, teh-marbuta unified), Devanagari nukta/chandrabindu folded. */
export function normalise(s) {
  return String(s ?? "").normalize("NFKC").toLowerCase().normalize("NFD")
    .replace(/[̀-ͯ᪰-᫿᷀-᷿⃐-⃿︠-ً︯-ٰٟـ़‌‍]/g, "")
    .replace(/ँ/g, "ं")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .normalize("NFC");
}

const isLatin = (t) => /^[a-z0-9]+$/.test(t) && /[a-z]/.test(t);

/** Hinglish folding of ONE normalised Latin token: "accha" = "acha", "jhagda" = "jhagra", "wala" = "vala", "zindagi" = "jindagi". */
export function foldLatin(t) {
  let x = t.replace(/w/g, "v").replace(/z/g, "j")
    .replace(/chh/g, "ch").replace(/kh/g, "k").replace(/gh/g, "g").replace(/jh/g, "j").replace(/bh/g, "b").replace(/dh/g, "d").replace(/th/g, "t").replace(/ph/g, "f")
    .replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u")
    .replace(/(.)\1+/g, "$1");
  return x.replace(/(?<=[bcdfghjklmnpqstvxy])d(?=[aeiou])/g, "r"); // jhagda / jhagra (the two Hindi "d" sounds)
}

function tokenNorm(raw) {
  let r = cache.get(raw);
  if (r === undefined) {
    const n = normalise(raw);
    r = { n, f: isLatin(n) ? foldLatin(n) : null };
    if (cache.size > 200000) cache.clear();
    cache.set(raw, r);
  }
  return r;
}

// exact weight, folded weight per field; anything not listed counts as "other"
const FW = { title: [10, 6], rule: [8, 5], tags: [5, 3], "review.lesson": [4, 2.5], body: [3, 2], cast: [3, 2], caption: [3, 2] };
const OTHER = [2.5, 1.5];
const weights = (name) => FW[name] || OTHER;
const DAY = 86400000;
const dayNum = (d) => { const t = Date.parse(`${d || "1970-01-01"}T00:00:00Z`); return Number.isNaN(t) ? 0 : Math.floor(t / DAY); };

function open(e) {
  if (e.kind === "decision") return !e.review;
  if (e.kind === "question") return !(e.answer && e.answer.text);
  if (e.kind === "fight") return !(e.fight && e.fight.resolved);
  return false;
}

/**
 * Builds the index. `photos` (optional) are photo rows [{entryId, caption}]; an entry's own `photos: [{caption}]` also works.
 * Pages are found by every text field plus their characters' names and notes; characters are found by name, relation and note.
 */
export function buildIndex(entries, cast, photos = [], rules = []) {
  const castById = new Map((cast || []).filter((c) => c && c.id).map((c) => [c.id, c]));
  const caps = new Map();
  for (const p of photos || []) if (p && p.entryId) { if (!caps.has(p.entryId)) caps.set(p.entryId, []); if (p.caption) caps.get(p.entryId).push(p.caption); }
  const docs = [], exact = new Map(), folded = new Map();
  const add = (map, tok, packed) => {
    const a = map.get(tok);
    if (!a) map.set(tok, [packed]); else if (a[a.length - 1] !== packed) a.push(packed);
  };
  const index = (doc, fields) => {
    const di = docs.length;
    doc.fields = fields;
    docs.push(doc);
    fields.forEach((f, fi) => {
      const packed = di * 32 + fi;
      for (const m of f.text.matchAll(TOKEN_RE)) {
        const { n, f: fo } = tokenNorm(m[0]);
        if (!n) continue;
        add(exact, n, packed);
        if (fo) add(folded, fo, packed);
      }
    });
  };
  for (const e of entries || []) {
    if (!e || e.id === undefined || e.id === null) continue;
    const fields = entryTexts(e).slice(0, 14);
    if (Array.isArray(e.tags) && e.tags.length) fields.push({ field: "tags", text: e.tags.join(" ") });
    const capText = [...(caps.get(e.id) || []), ...(Array.isArray(e.photos) ? e.photos.map((p) => p && p.caption).filter(Boolean) : [])];
    if (capText.length) fields.push({ field: "caption", text: capText.join("\n") });
    const people = (e.castIds || []).map((id) => castById.get(id)).filter(Boolean);
    if (people.length) fields.push({ field: "cast", text: people.map((c) => [c.name, c.note].filter(Boolean).join(" ")).join("\n") });
    const themes = new Set();
    for (const t of e.tags || []) if (typeof t === "string") themes.add(refKey(t.replace(/^\s*#+/, "")));
    for (const f of fields) if (f.field !== "tags" && f.field !== "cast" && f.field !== "caption") for (const r of parseRefs(f.text)) if (r.type === "theme") themes.add(refKey(r.label));
    index({
      type: "entry", id: e.id, kind: e.kind, date: e.date || "", day: dayNum(e.date), feel: typeof e.feel === "number" ? e.feel : null,
      castIds: new Set(e.castIds || []), themes, hasPhoto: !!((e.photoIds && e.photoIds.length) || capText.length || caps.has(e.id)), open: open(e),
    }, fields.map((f) => ({ name: f.field, text: f.text })));
  }
  for (const c of castById.values()) {
    const fields = [{ name: "title", text: c.name || "" }, { name: "body", text: [c.relation, c.note].filter(Boolean).join("\n") }, { name: "remember", text: (c.remember || []).join("\n") }, { name: "days", text: (c.days || []).map((d) => d.label).filter(Boolean).join("\n") }].filter((f) => f.text);
    if (fields.length) index({ type: "cast", id: c.id, kind: null, date: "", day: 0, feel: null, castIds: new Set([c.id]), themes: new Set(), hasPhoto: false, open: false }, fields);
  }
  for (const r of rules || []) { // "Rules I live by": found like characters, never by entry-only filters
    if (r && r.id && r.text) index({ type: "rule", id: r.id, kind: null, date: "", day: 0, feel: null, castIds: new Set(), themes: new Set(), hasPhoto: false, open: false }, [{ name: "rule", text: r.text }]);
  }
  const maxDay = docs.reduce((m, d) => (d.day > m ? d.day : m), 0);
  const sorted = (map) => [...map.keys()].sort();
  return { docs, exact, folded, exactKeys: sorted(exact), foldedKeys: sorted(folded), maxDay };
}

function prefixRange(keys, p) {
  let lo = 0, hi = keys.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (keys[mid] < p) lo = mid + 1; else hi = mid; }
  const out = [];
  for (let i = lo; i < keys.length && keys[i].startsWith(p) && out.length < 400; i++) out.push(keys[i]);
  return out;
}

function passes(d, f) {
  if (!f) return true;
  const entryOnly = f.kinds?.length || f.themes?.length || f.feel || f.from || f.to || f.hasPhoto || f.openLoop;
  if (d.type !== "entry" && entryOnly) return false;
  if (f.kinds?.length && !f.kinds.includes(d.kind)) return false;
  if (f.castIds?.length && !f.castIds.every((id) => d.castIds.has(id))) return false;
  if (f.themes?.length && !f.themes.every((t) => d.themes.has(refKey(String(t).replace(/^\s*#+/, ""))))) return false;
  if (f.feel && (d.feel === null || d.feel < f.feel[0] || d.feel > f.feel[1])) return false;
  if (f.from && d.date < f.from) return false;
  if (f.to && d.date > f.to) return false;
  if (f.hasPhoto && !d.hasPhoto) return false;
  if (f.openLoop && !d.open) return false;
  return true;
}

function snippetOf(text, qs) {
  const flat = text.replace(/[\r\n\t]/g, " ");
  const hits = [];
  for (const m of flat.matchAll(TOKEN_RE)) {
    const { n, f } = tokenNorm(m[0]);
    if (qs.some((q) => n === q.n || (q.f && f === q.f) || (q.prefix && (n.startsWith(q.n) || (q.f && f && f.startsWith(q.f)))))) hits.push([m.index, m.index + m[0].length]);
  }
  const first = hits.length ? hits[0][0] : 0;
  let a = Math.max(0, first - 40);
  if (a > 0) { const sp = flat.indexOf(" ", a); if (sp >= 0 && sp < first) a = sp + 1; } // start on a whole word
  const b = Math.min(flat.length, a + 160);
  const lead = a > 0 ? "…" : "";
  return {
    text: lead + flat.slice(a, b) + (b < flat.length ? "…" : ""),
    ranges: hits.filter(([s, e]) => s >= a && e <= b).map(([s, e]) => [s - a + lead.length, e - a + lead.length]),
  };
}

/**
 * Searches the index. q: words, all must match (the last may be a prefix). filters: {kinds, castIds, themes, feel:[min,max], from, to,
 * hasPhoto, openLoop}. With an empty q, the filtered pages come newest first. Returns [{id, type, score, field, snippet:{text, ranges}}].
 * Ranking: exact title > folded title > other fields; a gentle boost for recent pages; ties newest, then id.
 */
export function query(index, q, filters = null, limit = 50) {
  if (!index) return [];
  const raw = Array.from(String(q ?? "").matchAll(TOKEN_RE), (m) => m[0]);
  const qs = raw.map((r, i) => ({ ...tokenNorm(r), prefix: i === raw.length - 1 })).filter((t) => t.n);
  if (!qs.length && String(q ?? "").trim()) return []; // only punctuation: nothing to find
  const { docs } = index;
  const hits = new Map(); // doc index -> {score, field, fi}
  if (!qs.length) {
    docs.forEach((d, di) => { if (d.type === "entry" && passes(d, filters)) hits.set(di, { score: 0, fi: 0 }); });
  } else {
    let acc = null;
    for (const t of qs) {
      const best = new Map();
      const take = (arr, col, mult) => {
        for (const p of arr) {
          const di = p >> 5, fi = p & 31;
          if (acc && !acc.has(di)) continue;
          const s = weights(docs[di].fields[fi].name)[col] * mult;
          const cur = best.get(di);
          if (!cur || s > cur.score) best.set(di, { score: s, fi });
        }
      };
      const ex = index.exact.get(t.n); if (ex) take(ex, 0, 1);
      if (t.f) { const fo = index.folded.get(t.f); if (fo) take(fo, 1, 1); }
      if (t.prefix && t.n.length >= 2) {
        for (const k of prefixRange(index.exactKeys, t.n)) if (k !== t.n) take(index.exact.get(k), 0, 0.6);
        if (t.f && t.f.length >= 2) for (const k of prefixRange(index.foldedKeys, t.f)) if (k !== t.f) take(index.folded.get(k), 1, 0.5);
      }
      if (!acc) acc = new Map([...best].filter(([di]) => passes(docs[di], filters)));
      else {
        const next = new Map();
        for (const [di, h] of acc) { const b = best.get(di); if (b) next.set(di, { score: h.score + b.score, fi: h.score >= b.score ? h.fi : b.fi }); }
        acc = next;
      }
      if (!acc.size) return [];
    }
    for (const [di, h] of acc) hits.set(di, h);
  }
  const rows = [];
  for (const [di, h] of hits) {
    const d = docs[di];
    const age = d.type === "entry" ? Math.max(0, index.maxDay - d.day) : 3650;
    rows.push({ di, d, score: Math.round((h.score + (qs.length ? 2 * Math.pow(0.5, age / 180) : 0)) * 1e6) / 1e6, fi: h.fi });
  }
  rows.sort((a, b) => b.score - a.score || (b.d.date < a.d.date ? -1 : b.d.date > a.d.date ? 1 : 0) || (a.d.id < b.d.id ? -1 : a.d.id > b.d.id ? 1 : 0));
  return rows.slice(0, Math.max(0, limit)).map(({ d, score, fi }) => {
    const f = d.fields[fi] || d.fields[0] || { name: "title", text: "" };
    return { id: d.id, type: d.type, score, field: f.name, snippet: snippetOf(f.text, qs) };
  });
}
