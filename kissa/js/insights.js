// Kissa: "Ask the narrator". Pure and deterministic: no DOM, no i18n, no network, no clock, no randomness.
// Each question returns data { id, ready, need?, items } (numbers, ids, kinds and the user's own short titles);
// the UI turns it into words through t(). Never invents anything: with too little data it says how many pages are missing.

import { addDays } from "./model.js";

export const QUESTIONS = ["recurring", "bestCompany", "fights", "forks", "happiest", "lessons"];

const STOP = new Set(("the and for that this with from have has had was were are not but you your all any can will just about into out over " +
  "what when where who how why then than them they their there here been being would could should also some more very much too only like get got " +
  "its his her she him our ours mine did does done doing again today day page " +
  "hai ka ki ke ko aur ya nahi tha thi the se mein main hoon hain kya yeh woh bhi toh").split(/\s+/));

const avg1 = (nums) => Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10;
const happened = (e) => !e.status || e.status === "happened";
const cleanCast = (cast) => new Map((cast || []).filter((c) => c && c.id).map((c) => [c.id, c]));
const pages = (entries) => (entries || []).filter((e) => e && happened(e));
const withFeel = (entries) => pages(entries).filter((e) => typeof e.feel === "number");
const newest = (a, b) => (b.date || "").localeCompare(a.date || "") || String(a.id).localeCompare(String(b.id));
const answer = (id, have, min, items, extra = {}) => ({ id, ready: have >= min, ...(have >= min ? {} : { need: min - have }), items: have >= min ? items : [], ...extra });

/** The lowercase words (4+ code points, not stop words) of a text, unique per call. */
export function wordsOf(text) {
  const out = new Set();
  for (const w of String(text || "").toLowerCase().match(/[\p{L}\p{M}]+/gu) || []) {
    if (Array.from(w).length >= 4 && !STOP.has(w)) out.add(w);
  }
  return [...out];
}

/** Q1: the top 3 words, characters and kinds seen on 2+ pages in the last 90 days. */
export function recurring(entries, cast, today) {
  const from = addDays(today, -89);
  const mine = pages(entries).filter((e) => e.date >= from && e.date <= today);
  const live = cleanCast(cast);
  const tally = { word: new Map(), cast: new Map(), kind: new Map() };
  const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  for (const e of mine) {
    for (const w of wordsOf(`${e.title || ""} ${e.body || ""}`)) bump(tally.word, w);
    for (const id of new Set(e.castIds || [])) if (live.has(id)) bump(tally.cast, id);
    if (e.kind) bump(tally.kind, e.kind);
  }
  const rows = [];
  for (const [type, m] of Object.entries(tally)) {
    for (const [key, count] of m) if (count >= 2) rows.push({ type, key, count, ...(type === "cast" ? { name: live.get(key).name } : {}) });
  }
  const order = { cast: 0, kind: 1, word: 2 };
  rows.sort((a, b) => b.count - a.count || order[a.type] - order[b.type] || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return answer("recurring", mine.length, 3, rows.slice(0, 3));
}

/** Q2: the characters linked to the highest-feel pages (needs 3 pages with a feel). */
export function bestCompany(entries, cast) {
  const live = cleanCast(cast);
  const felt = withFeel(entries);
  const by = new Map();
  for (const e of felt) for (const id of new Set(e.castIds || [])) if (live.has(id)) by.set(id, [...(by.get(id) || []), e.feel]);
  const rows = [...by].map(([castId, f]) => ({ castId, name: live.get(castId).name, avg: avg1(f), count: f.length }))
    .sort((a, b) => b.avg - a.avg || b.count - a.count || a.name.localeCompare(b.name) || a.castId.localeCompare(b.castId));
  return answer("bestCompany", felt.length, 3, rows.slice(0, 3));
}

/** Q3: conflict pages grouped by character (or by repeated words when none), with how many are resolved. */
export function fights(entries, cast) {
  const live = cleanCast(cast);
  const list = pages(entries).filter((e) => e.kind === "fight");
  const resolved = list.filter((e) => e.fight && e.fight.resolved).length;
  const by = new Map();
  for (const e of list) for (const id of new Set(e.castIds || [])) {
    if (!live.has(id)) continue;
    const r = by.get(id) || { type: "cast", key: id, name: live.get(id).name, count: 0, resolved: 0 };
    r.count++; if (e.fight && e.fight.resolved) r.resolved++;
    by.set(id, r);
  }
  let items = [...by.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name) || a.key.localeCompare(b.key));
  if (!items.length) {
    const w = new Map();
    for (const e of list) for (const x of wordsOf(`${e.title || ""} ${e.fight ? e.fight.about : ""}`)) w.set(x, (w.get(x) || 0) + 1);
    items = [...w].filter(([, c]) => c >= 2).map(([key, count]) => ({ type: "word", key, count })).sort((a, b) => b.count - a.count || (a.key < b.key ? -1 : 1));
  }
  return answer("fights", list.length, 1, items.slice(0, 3), { total: list.length, resolved });
}

const SCORE = { better: 2, "as-expected": 1, mixed: 0, worse: -1 };

/** Q4: reviewed forks: epilogue results, "same path again" answers, and the best and worst road types. */
export function forks(entries) {
  const done = pages(entries).filter((e) => e.paths && e.paths.chosenId && e.review);
  const results = {}, again = {}, roads = new Map();
  for (const e of done) {
    results[e.review.result] = (results[e.review.result] || 0) + 1;
    if (e.review.again) again[e.review.again] = (again[e.review.again] || 0) + 1;
    const road = (e.paths.offered.find((o) => o.id === e.paths.chosenId) || {}).type;
    if (road && e.review.result in SCORE) roads.set(road, [...(roads.get(road) || []), SCORE[e.review.result]]);
  }
  const items = [];
  for (const k of Object.keys(SCORE)) if (results[k]) items.push({ type: "result", key: k, count: results[k] });
  for (const k of ["yes", "no", "maybe"]) if (again[k]) items.push({ type: "again", key: k, count: again[k] });
  const ranked = [...roads].map(([key, s]) => ({ key, avg: avg1(s), count: s.length })).sort((a, b) => b.avg - a.avg || b.count - a.count || a.key.localeCompare(b.key));
  if (ranked.length >= 2 && ranked[0].avg !== ranked[ranked.length - 1].avg) {
    items.push({ type: "best", ...ranked[0] }, { type: "worst", ...ranked[ranked.length - 1] });
  }
  return answer("forks", done.length, 1, items, { total: done.length });
}

/** Q5: average feel by weekday (0 = Sunday) and by kind, best first (needs 5 pages with a feel). */
export function happiest(entries) {
  const felt = withFeel(entries);
  const day = new Map(), kind = new Map();
  for (const e of felt) {
    const wd = new Date(`${e.date}T12:00:00Z`).getUTCDay();
    day.set(wd, [...(day.get(wd) || []), e.feel]);
    kind.set(e.kind, [...(kind.get(e.kind) || []), e.feel]);
  }
  const rows = (type, m) => [...m].map(([key, f]) => ({ type, key, avg: avg1(f), n: f.length }))
    .sort((a, b) => b.avg - a.avg || b.n - a.n || (a.key < b.key ? -1 : 1));
  return answer("happiest", felt.length, 5, [...rows("weekday", day), ...rows("kind", kind)]);
}

/** Q6: the 3 newest morals (review lessons) and solved mysteries (answered questions). */
export function lessons(entries) {
  const rows = [];
  for (const e of pages(entries)) {
    if (e.review && e.review.lesson) rows.push({ type: "moral", id: e.id, kind: e.kind, title: e.title, date: e.date, text: e.review.lesson });
    if (e.answer && e.answer.text) rows.push({ type: "mystery", id: e.id, kind: e.kind, title: e.title, date: e.date, text: e.answer.text });
  }
  rows.sort(newest);
  return answer("lessons", rows.length, 1, rows.slice(0, 3));
}

/** All six answers in question order. */
export function ask(entries, cast, today) {
  return [recurring(entries, cast, today), bestCompany(entries, cast), fights(entries, cast), forks(entries), happiest(entries), lessons(entries)];
}

