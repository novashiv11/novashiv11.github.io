// Kissa: "Rules I live by". Pure helpers over rule rows {id, text, sources: [{id, field}], status, recall, ...} (shape: model.normalizeRule).
import { newId } from "./model.js";
import { start, dayOf } from "./recall.js";

/** The texts of a page that can become a rule: [{field: "lesson"|"reframe", text}] (the moral, "Another way to see it"). */
export function promotable(e) {
  const out = [];
  if (e && e.review && e.review.lesson) out.push({ field: "lesson", text: e.review.lesson });
  if (e && e.reframe) out.push({ field: "reframe", text: e.reframe });
  return out;
}

/** The rule (active or retired) already made from this page's field, or null. */
export const promotedFrom = (rules, entryId, field) => (rules || []).find((r) => (r.sources || []).some((s) => s.id === entryId && s.field === field)) || null;

/** A new rule from a page's text. Not stored: pass it to db.put("rules", ...). */
export const fromPage = (entry, field, text, now) => ({ id: newId(), text, sources: [{ id: entry.id, field }], status: "active", recall: start(now) });

/** A rule written by hand (no source page). */
export const handWritten = (text, now) => ({ id: newId(), text, sources: [], status: "active", recall: start(now) });

/** Two rules into one: `keep` stays (with `text`), takes both lists of source pages; returns the merged rule. The other one is deleted by the caller. */
export function merge(keep, other, text) {
  const seen = new Set(), sources = [];
  for (const s of [...(keep.sources || []), ...(other.sources || [])]) { const k = `${s.id}|${s.field}`; if (!seen.has(k)) { seen.add(k); sources.push(s); } }
  return { ...keep, text, sources };
}

/** "Changed my mind": the rule is retired on `now`, with the page that changed it (or none). */
export function retire(rule, byEntryId, now) {
  const { recall, ...rest } = rule;
  return { ...rest, status: "retired", retiredAt: dayOf(now), changedBy: byEntryId || null };
}

/** Active rules newest first, retired rules most recently retired first. */
export function split(rules) {
  const list = rules || [];
  const live = list.filter((r) => r.status !== "retired").sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || a.id.localeCompare(b.id));
  const gone = list.filter((r) => r.status === "retired").sort((a, b) => String(b.retiredAt).localeCompare(String(a.retiredAt)) || a.id.localeCompare(b.id));
  return { live, gone };
}
