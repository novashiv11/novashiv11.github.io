// Kissa: links, themes, backlinks and related pages. Pure and deterministic: no DOM, no i18n, no network, no clock, no randomness.
// Text is only ever read, never turned into HTML: the UI shows snippets with textContent.

const TAG_CHAR = /[\p{L}\p{M}\p{N}_-]/u;
const WORD_CHAR = /[\p{L}\p{M}\p{N}_]/u;
const MAX_LABEL = 140;

/** Case- and space-insensitive key of a link label or theme ("My  Job" = "my job" = "myjob"). */
export const refKey = (s) => String(s || "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");

/** [start, end) spans of URLs in the text (http(s)://, www.), so refs inside them are ignored. */
function urlSpans(text) {
  const out = [];
  if (!/(?:https?:\/\/|www\.)/i.test(text)) return out;
  const re = /(?:https?:\/\/|www\.)[^\s<>"]+/gi;
  let m;
  while ((m = re.exec(text))) out.push([m.index, m.index + m[0].length]);
  return out;
}

/**
 * Finds `[[Title or name]]` links and `#theme` tokens. Returns spans {type:"link"|"theme", raw, start, end, label} in text order.
 * Links: no newline inside, nested `[[` restarts at the inner one, unclosed `[[` is plain text, label 1..140 chars.
 * Themes: `#` at the start or after a non-word character, then Unicode letters/marks/numbers/_/-, 1..40 chars, not only digits,
 * not inside a URL or a link. A tag longer than 40 is not a tag. Offsets are UTF-16 indexes into `text`.
 */
export function parseRefs(text) {
  const s = typeof text === "string" ? text : "";
  if (!s || (s.indexOf("[[") < 0 && s.indexOf("#") < 0)) return [];
  const urls = urlSpans(s);
  const inUrl = (i) => urls.some(([a, b]) => i >= a && i < b);
  const spans = [];
  let i = 0;
  while ((i = s.indexOf("[[", i)) >= 0) {
    if (inUrl(i)) { i += 2; continue; }
    const close = s.indexOf("]]", i + 2);
    if (close < 0) break;
    const inner = s.slice(i + 2, close);
    const nested = inner.lastIndexOf("[[");
    if (nested >= 0) { i = i + 2 + nested; continue; }
    const label = inner.trim();
    if (inner.includes("\n") || !label || Array.from(label).length > MAX_LABEL) { i += 2; continue; }
    spans.push({ type: "link", raw: s.slice(i, close + 2), start: i, end: close + 2, label });
    i = close + 2;
  }
  const covered = (p) => spans.some((x) => p >= x.start && p < x.end);
  i = 0;
  while ((i = s.indexOf("#", i)) >= 0) {
    const at = i;
    i++;
    if (inUrl(at) || covered(at)) continue;
    if (at > 0) {
      const prev = Array.from(s.slice(Math.max(0, at - 2), at)).pop();
      if (WORD_CHAR.test(prev) || prev === "#" || prev === "&" || prev === "/") continue;
    }
    let j = at + 1;
    while (j < s.length) {
      const cp = String.fromCodePoint(s.codePointAt(j));
      if (!TAG_CHAR.test(cp)) break;
      j += cp.length;
    }
    const label = s.slice(at + 1, j).replace(/[-_]+$/, "");
    const end = at + 1 + label.length;
    if (!label || Array.from(label).length > 40 || /^\d+$/.test(label)) continue;
    if (covered(at)) continue;
    spans.push({ type: "theme", raw: s.slice(at, end), start: at, end, label });
  }
  return spans.sort((a, b) => a.start - b.start);
}

/** Every user text of an entry as [{field, text}] (empty ones left out). Shared with search.js. */
export function entryTexts(e) {
  const out = [];
  const add = (field, v) => { if (typeof v === "string" && v.trim()) out.push({ field, text: v }); };
  if (!e) return out;
  add("title", e.title); add("body", e.body); add("reframe", e.reframe);
  if (Array.isArray(e.pros)) add("pros", e.pros.join("\n"));
  if (Array.isArray(e.cons)) add("cons", e.cons.join("\n"));
  const d = e.decision;
  if (d) for (const k of ["options", "chose", "why", "expect"]) add(`decision.${k}`, d[k]);
  const f = e.fight;
  if (f) for (const k of ["about", "myPart", "howResolved"]) add(`fight.${k}`, f[k]);
  if (e.belief) { add("belief.before", e.belief.before); add("belief.after", e.belief.after); }
  if (e.review) { add("review.what", e.review.what); add("review.lesson", e.review.lesson); }
  if (e.answer) add("answer", e.answer.text);
  return out;
}

const byDateAsc = (a, b) => (a.date || "").localeCompare(b.date || "") || String(a.id).localeCompare(String(b.id));
const byDateDesc = (a, b) => (b.date || "").localeCompare(a.date || "") || String(a.id).localeCompare(String(b.id));
const clean = (list) => (Array.isArray(list) ? list : []).filter((x) => x && x.id !== undefined && x.id !== null);

function snippetAround(text, start, end) {
  let a = Math.max(0, start - 40); const b = Math.min(text.length, end + 60);
  if (a > 0) { const sp = text.slice(a, start).search(/\s/); if (sp >= 0) a += sp + 1; } // start on a whole word
  return (a > 0 ? "…" : "") + text.slice(a, b).replace(/\s+/g, " ").trim() + (b < text.length ? "…" : "");
}

function targetIndex(entries, cast) {
  const map = new Map();
  for (const e of [...entries].sort(byDateDesc)) { // newest page wins for a duplicated title
    const k = refKey(e.title);
    if (k && !map.has(k)) map.set(k, { type: "entry", id: e.id });
  }
  for (const c of [...cast].sort((a, b) => String(a.id).localeCompare(String(b.id)))) { // a character wins over a page of the same name
    const k = refKey(c.name);
    if (k && (!map.has(k) || map.get(k).type === "entry")) map.set(k, { type: "cast", id: c.id });
  }
  return map;
}

/**
 * Maps every [[label]] in the entries' text to a page or character id (case- and space-insensitive).
 * Returns { resolved: [{fromId, field, label, start, end, snippet, target: {type:"entry"|"cast", id}}], unresolved: [{fromId, field, label, start, end, snippet}] }.
 */
export function resolveLinks(entries, cast) {
  const es = clean(entries).sort(byDateAsc), cs = clean(cast);
  const idx = targetIndex(es, cs);
  const resolved = [], unresolved = [];
  for (const e of es) {
    for (const { field, text } of entryTexts(e)) {
      for (const r of parseRefs(text)) {
        if (r.type !== "link") continue;
        const row = { fromId: e.id, field, label: r.label, start: r.start, end: r.end, snippet: snippetAround(text, r.start, r.end) };
        const target = idx.get(refKey(r.label));
        if (target) resolved.push({ ...row, target }); else unresolved.push(row);
      }
    }
  }
  return { resolved, unresolved };
}

/** Theme occurrences per entry: Map(entryId -> Map(key -> display)) from the tags field and #tokens in the text. */
function entryThemes(entries) {
  const out = new Map();
  for (const e of entries) {
    const m = new Map();
    const put = (label) => { const k = refKey(label); if (k && !m.has(k)) m.set(k, label); };
    for (const t of Array.isArray(e.tags) ? e.tags : []) if (typeof t === "string") put(t.replace(/^\s*#+/, "").trim());
    for (const { text } of entryTexts(e)) for (const r of parseRefs(text)) if (r.type === "theme") put(r.label);
    out.set(e.id, m);
  }
  return out;
}

/**
 * The link graph. Returns
 *  backlinks: Map(targetId -> [{fromId, field, snippet}]) for pages and characters linked with [[...]] (self-links left out),
 *  themes: Map(themeKey -> [entryIds, oldest first]); themeNames: Map(themeKey -> display form of its first use, oldest page first),
 *  mentions: Map(castId -> [{fromId, via: "castIds"|"link"}]), unresolved: [{fromId, field, label}].
 */
export function buildGraph(entries, cast) {
  const es = clean(entries).sort(byDateAsc), cs = clean(cast);
  const { resolved, unresolved } = resolveLinks(es, cs);
  const backlinks = new Map(), mentions = new Map(), themes = new Map(), themeNames = new Map();
  const push = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  for (const r of resolved) {
    if (r.target.id === r.fromId) continue;
    push(backlinks, r.target.id, { fromId: r.fromId, field: r.field, snippet: r.snippet });
    if (r.target.type === "cast") push(mentions, r.target.id, { fromId: r.fromId, via: "link" });
  }
  const live = new Set(cs.map((c) => c.id));
  for (const e of es) for (const id of new Set(e.castIds || [])) if (live.has(id)) push(mentions, id, { fromId: e.id, via: "castIds" });
  for (const [id, list] of mentions) { // one row per page and way
    const seen = new Set();
    mentions.set(id, list.filter((x) => { const k = `${x.fromId}|${x.via}`; if (seen.has(k)) return false; seen.add(k); return true; }));
  }
  for (const [id, m] of entryThemes(es)) {
    for (const [k, label] of m) {
      if (!themeNames.has(k)) themeNames.set(k, label);
      push(themes, k, id);
    }
  }
  return { backlinks, themes, themeNames, mentions, unresolved: unresolved.map(({ fromId, field, label }) => ({ fromId, field, label })) };
}

const WORD_RE = /[\p{L}\p{M}\p{N}]+/gu;
function wordSet(e) {
  const out = new Set();
  for (const { field, text } of entryTexts(e)) {
    if (field === "pros" || field === "cons") continue;
    let t = text;
    for (const r of parseRefs(text).filter((x) => x.type === "theme").reverse()) t = t.slice(0, r.start) + " " + t.slice(r.end); // themes score on their own
    for (const w of t.normalize("NFKC").toLowerCase().match(WORD_RE) || []) if (Array.from(w).length >= 4 && !/^\d+$/.test(w)) out.add(w);
  }
  return out;
}

/**
 * The `n` pages most related to `entryId`: shared characters x3, shared themes x2, shared rare words x1 (each word weighs
 * ln(1 + N/df), so common words count little). Ties: newest date, then id. Returns [{id, score, cast, themes, words}].
 */
export function related(entryId, entries, cast, n = 5) {
  const es = clean(entries).sort(byDateAsc);
  const me = es.find((e) => e.id === entryId);
  if (!me) return [];
  const live = new Set(clean(cast).map((c) => c.id));
  const themes = entryThemes(es);
  const words = new Map(es.map((e) => [e.id, wordSet(e)]));
  const df = new Map();
  for (const ws of words.values()) for (const w of ws) df.set(w, (df.get(w) || 0) + 1);
  const myCast = new Set((me.castIds || []).filter((id) => live.has(id)));
  const myThemes = themes.get(me.id), myWords = words.get(me.id);
  const rows = [];
  for (const e of es) {
    if (e.id === me.id) continue;
    const sc = (e.castIds || []).filter((id, i, a) => myCast.has(id) && a.indexOf(id) === i);
    const st = [...themes.get(e.id).keys()].filter((k) => myThemes.has(k));
    const sw = [...words.get(e.id)].filter((w) => myWords.has(w)).sort();
    const idf = sw.reduce((t, w) => t + Math.log(1 + es.length / df.get(w)), 0);
    const score = Math.round((sc.length * 3 + st.length * 2 + idf) * 1e6) / 1e6;
    if (score > 0) rows.push({ id: e.id, date: e.date, score, cast: sc, themes: st, words: sw });
  }
  rows.sort((a, b) => b.score - a.score || byDateDesc(a, b));
  return rows.slice(0, Math.max(0, n)).map(({ date, ...r }) => r);
}

/** Average feel per month of the pages that have a feel: [{month "YYYY-MM", avg (1 decimal), n}], oldest first. Used by theme pages and the people book. */
export function feelByMonthOf(list) {
  const months = new Map();
  for (const e of list) {
    if (typeof e.feel !== "number") continue;
    const m = (e.date || "").slice(0, 7);
    if (!months.has(m)) months.set(m, []);
    months.get(m).push(e.feel);
  }
  return [...months].sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, f]) => ({ month, avg: Math.round((f.reduce((a, b) => a + b, 0) / f.length) * 10) / 10, n: f.length }));
}

/**
 * One theme page: { tag (display form), key, count, first, last, feelByMonth [{month, avg, n}], kinds {kind: n},
 * decisions [{id, title, date, result}], lessons [{id, title, date, lesson}], entryIds (oldest first) }.
 */
export function themeSummary(tag, entries) {
  const key = refKey(String(tag || "").replace(/^\s*#+/, ""));
  const es = clean(entries).sort(byDateAsc);
  const themes = entryThemes(es);
  const mine = es.filter((e) => themes.get(e.id).has(key));
  const display = mine.length ? themes.get(mine[0].id).get(key) : String(tag || "").replace(/^\s*#+/, "").trim();
  const kinds = {};
  for (const e of mine) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
  const feelByMonth = feelByMonthOf(mine);
  return {
    tag: display, key, count: mine.length,
    first: mine.length ? mine[0].date : null, last: mine.length ? mine[mine.length - 1].date : null,
    feelByMonth, kinds,
    decisions: mine.filter((e) => e.kind === "decision").map((e) => ({ id: e.id, title: e.title, date: e.date, result: e.review ? e.review.result || null : null })),
    lessons: mine.filter((e) => e.review && e.review.lesson).map((e) => ({ id: e.id, title: e.title, date: e.date, lesson: e.review.lesson })),
    entryIds: mine.map((e) => e.id),
  };
}
