// Kissa: spaced resurfacing. Pure and deterministic: no DOM, no storage, no real clock (every function takes `now`).
// A state is {box 0..5, due "YYYY-MM-DD", n}: the same shape pages already use for their lesson deck (model.normalizeRecall).
// `now` may be a Date, an ISO string, ms, or a plain "YYYY-MM-DD" day.
import { today, addDays, lessonDue } from "./model.js";

/** Days until a thing comes back, by box 0..5: 1, 3, 7, 21, 60, 180. The last box repeats. */
export const STEPS = [1, 3, 7, 21, 60, 180];
export const ANSWERS = ["yes", "changed", "unsure"];

/** The local day of `now` as "YYYY-MM-DD". */
export const dayOf = (now) => (typeof now === "string" && /^\d{4}-\d{2}-\d{2}$/.test(now) ? now : today(now));

/** A new state: first card tomorrow. */
export const start = (now) => ({ box: 0, due: addDays(dayOf(now), STEPS[0]), n: 0 });

/**
 * The state after an answer. yes: one box up (the last box stays), n + 1. unsure: the same box again, n unchanged.
 * changed: back to box 0, n unchanged (the caller retires the rule or opens a "Changed my mind" page).
 */
export function advance(state, how, now) {
  const s = state && typeof state === "object" ? state : {};
  const box = Number.isInteger(s.box) ? Math.min(5, Math.max(0, s.box)) : 0;
  const n = Number.isInteger(s.n) && s.n >= 0 ? s.n : 0;
  const to = how === "yes" ? Math.min(5, box + 1) : how === "changed" ? 0 : box;
  return { box: to, due: addDays(dayOf(now), STEPS[to]), n: how === "yes" ? n + 1 : n };
}

const ORDER = { rule: 0, mystery: 1, lesson: 2 };
const answered = (e) => e.kind === "question" && e.answer && e.answer.text;

/**
 * Everything that is due on or before `now`, most overdue first: active rules, solved mysteries (answered questions) and lessons
 * that are not yet a rule. Returns [{type: "rule"|"mystery"|"lesson", id, due}] (id = rule id, or page id).
 */
export function dueItems({ rules = [], entries = [] } = {}, now) {
  const d = dayOf(now), out = [];
  const promoted = new Set();
  for (const r of rules) for (const s of r.sources || []) if (s.field === "lesson") promoted.add(s.id);
  for (const r of rules) if (r.status !== "retired" && r.recall && r.recall.due <= d) out.push({ type: "rule", id: r.id, due: r.recall.due });
  for (const e of entries) {
    if (e.status && e.status !== "happened") continue;
    if (answered(e)) { const due = e.recall && e.recall.due ? e.recall.due : addDays(dayOf(e.answer.at), STEPS[0]); if (due <= d) out.push({ type: "mystery", id: e.id, due }); }
    if (e.review && e.review.lesson && !promoted.has(e.id)) { const due = lessonDue(e); if (due <= d) out.push({ type: "lesson", id: e.id, due }); }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due) || ORDER[a.type] - ORDER[b.type] || String(a.id).localeCompare(String(b.id)));
}

/** The one card for today: null if one was already dealt with today (`lastDay`) or nothing is due. */
export function pickToday(data, now, lastDay) {
  if (lastDay === dayOf(now)) return null;
  return dueItems(data, now)[0] || null;
}
