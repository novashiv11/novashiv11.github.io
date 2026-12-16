// Kissa: "Your year in kissa". Pure and deterministic: no DOM, no i18n, no network, no clock, no randomness.
// yearStory() returns the cards of one year as data (numbers, ids, kinds, the reader's own cast names and short texts);
// views/year.js turns them into words through t(). It never invents anything: a card with too little behind it is left out.

import { lessons } from "./insights.js";

export const MIN_PAGES = 10;   // pages a year needs before it has a story
export const MIN_FELT = 5;     // pages with a feeling before "How it felt" is shown
export const MIN_PICTURES = 3; // photos before "Pictures of the year" is shown
export const MIN_CARDS = 3;    // fewer than this and there is no story

const happened = (e) => !e.status || e.status === "happened";
const inYear = (e, y) => !!e && typeof e.date === "string" && e.date.startsWith(`${y}-`) && happened(e);
const round1 = (n) => Math.round(n * 10) / 10;
const cmpKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Pages of a year that count (happened, dated in that year). */
export const pagesOf = (entries, year) => (entries || []).filter((e) => inYear(e, String(year)));

/** Years with at least MIN_PAGES pages, newest first. */
export function yearsAvailable(entries) {
  const n = new Map();
  for (const e of entries || []) if (e && happened(e) && typeof e.date === "string" && /^\d{4}-/.test(e.date)) { const y = e.date.slice(0, 4); n.set(y, (n.get(y) || 0) + 1); }
  return [...n].filter(([, c]) => c >= MIN_PAGES).map(([y]) => y).sort().reverse();
}

/**
 * The year a Today block should offer: December -> this year, 1-15 January -> last year; null otherwise or with too few pages.
 * `today` is "YYYY-MM-DD".
 */
export function offerYear(entries, today) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today || "");
  if (!m) return null;
  const year = m[2] === "12" ? m[1] : m[2] === "01" && Number(m[3]) <= 15 ? String(Number(m[1]) - 1) : null;
  return year && pagesOf(entries, year).length >= MIN_PAGES ? year : null;
}

/**
 * The story of one year: { year, pages, ready, cards: [{ id, ...data }] }. Card ids, in order:
 * cover, busiest, kinds, cast, forks, felt, learned, rules (only when rules were written that year), pictures, closing. `ready` is false with fewer than MIN_PAGES pages (no cards then).
 */
export function yearStory(entries, cast, year, rules = []) {
  const y = String(year), list = pagesOf(entries, y);
  const out = { year: y, pages: list.length, ready: list.length >= MIN_PAGES, cards: [] };
  if (!out.ready) return out;
  const cards = out.cards;
  cards.push({ id: "cover", pages: list.length });

  // 2. busiest month + pages per month
  const perMonth = Array(12).fill(0);
  for (const e of list) { const m = Number(e.date.slice(5, 7)); if (m >= 1 && m <= 12) perMonth[m - 1]++; }
  const top = perMonth.reduce((best, n, i) => (n > perMonth[best] ? i : best), 0);
  cards.push({ id: "busiest", month: top + 1, count: perMonth[top], perMonth });

  // 3. kinds written most (top 3)
  const kinds = new Map();
  for (const e of list) kinds.set(e.kind, (kinds.get(e.kind) || 0) + 1);
  const topKinds = [...kinds].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count || cmpKey(a.kind, b.kind)).slice(0, 3);
  if (topKinds.length) cards.push({ id: "kinds", items: topKinds });

  // 4. cast: top 3 characters by pages (only people who exist in the cast)
  const byId = new Map((cast || []).filter((c) => c && c.id && c.name).map((c) => [c.id, c]));
  const seen = new Map();
  for (const e of list) for (const id of new Set(e.castIds || [])) if (byId.has(id)) seen.set(id, (seen.get(id) || 0) + 1);
  const topCast = [...seen].map(([id, count]) => ({ id, name: byId.get(id).name, type: byId.get(id).type || "other", count }))
    .sort((a, b) => b.count - a.count || cmpKey(a.name, b.name) || cmpKey(a.id, b.id)).slice(0, 3);
  if (topCast.length) cards.push({ id: "cast", items: topCast });

  // 5. forks: faced, roads taken, share who would take the same road again
  const faced = list.filter((e) => e.paths && e.paths.offered && e.paths.offered.length);
  if (faced.length) {
    const taken = faced.filter((e) => e.paths.chosenId).length;
    const asked = faced.filter((e) => e.paths.chosenId && e.review && e.review.again);
    const yes = asked.filter((e) => e.review.again === "yes").length;
    cards.push({ id: "forks", faced: faced.length, taken, again: asked.length ? Math.round((yes / asked.length) * 100) : null });
  }

  // 6. how it felt: average feel by month, happiest month
  const felt = list.filter((e) => typeof e.feel === "number");
  if (felt.length >= MIN_FELT) {
    const sums = Array(12).fill(0), ns = Array(12).fill(0);
    for (const e of felt) { const m = Number(e.date.slice(5, 7)) - 1; if (m >= 0 && m < 12) { sums[m] += e.feel; ns[m]++; } }
    const byMonth = sums.map((s, i) => (ns[i] ? round1(s / ns[i]) : null));
    let best = -1;
    for (let i = 0; i < 12; i++) if (byMonth[i] !== null && (best < 0 || byMonth[i] > byMonth[best])) best = i;
    cards.push({ id: "felt", months: byMonth, happiest: best + 1, happiestAvg: byMonth[best], felt: felt.length });
  }

  // 7. what you learned: up to 3 morals / answers, as written
  const l = lessons(list);
  if (l.ready && l.items.length) cards.push({ id: "learned", items: l.items.map((x) => ({ type: x.type, kind: x.kind, title: x.title, text: String(x.text || "").replace(/\[\[|\]\]/g, ""), id: x.id })) });

  // 7a. rules written this year (up to 3, newest first), when there are any
  const mine = (rules || []).filter((r) => r && r.status !== "retired" && r.text && String(r.createdAt || "").startsWith(`${y}-`)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || cmpKey(a.id, b.id));
  if (mine.length) cards.push({ id: "rules", count: mine.length, items: mine.slice(0, 3).map((r) => ({ text: String(r.text).replace(/\[\[|\]\]/g, "") })) });

  // 7b. pictures of the year: up to 6 photo ids (newest pages first) when the year has 3 or more photos
  const pics = []; let total = 0;
  for (const e of [...list].sort((a, b) => b.date.localeCompare(a.date) || String(a.id).localeCompare(String(b.id)))) for (const id of e.photoIds || []) { total++; if (pics.length < 6) pics.push(id); }
  if (total >= MIN_PICTURES) cards.push({ id: "pictures", ids: pics, count: total });

  // 8. closing
  cards.push({ id: "closing", year: y, next: String(Number(y) + 1), last: list.map((e) => e.date).sort().pop() });

  out.ready = cards.length >= MIN_CARDS;
  if (!out.ready) out.cards = [];
  return out;
}

/** A person's initials for a hidden name: the first letters of up to two words ("Sam Lee" -> "S.L."). */
export function initials(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const letters = words.map((w) => Array.from(w)[0].toUpperCase());
  return letters.length ? `${letters.join(".")}.` : "?";
}
