// Kissa: the narrator. Pure, no AI, no network: fills templates with the user's own titles and cast names.
// Variety comes from seeded picks (by date, or by entry id), so the same day always reads the same.
// Templates are in i18n/*.js (`narrator`); the active language is used unless a table is passed.

import { KINDS, addDays, seededRandom, sortEntries } from "./model.js";
import en from "../i18n/en.js";
import { narratorTable, isRtl, isolate, tidy } from "./i18n.js";

/**
 * The English template table lives in i18n/en.js (`narrator`); each locale carries its own. Strings may use {title}, {names},
 * {with}, {plural}, {year}. A value may be a string or an array of variants (one is picked by a seeded random choice).
 * Every function takes a template table `tpl` (default: the active language); a key a table leaves out falls back to English.
 */
export const EN = en.narrator;

// ---------- helpers ----------

/** A template from `tpl`, falling back to EN, by dotted path. */
function get(tpl, path) {
  const walk = (o) => path.split(".").reduce((x, k) => (x && typeof x === "object" ? x[k] : undefined), o);
  const v = walk(tpl);
  return v !== undefined && v !== null && v !== "" ? v : walk(EN);
}
/** One variant (seeded) of the template at `path`, filled with `vars`. */
function say(tpl, path, vars, seed) {
  let v = get(tpl, path);
  if (Array.isArray(v)) v = v.length ? v[Math.floor(seededRandom(seed)() * v.length)] : "";
  return fill(String(v ?? ""), vars);
}
/** Replace {key} placeholders with values (unknown keys become ""). */
function fill(str, vars = {}) {
  const rtl = isRtl(); // isolate user text (titles, names) so Latin words never scramble RTL sentences
  return tidy(str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] === undefined || vars[k] === null ? "" : rtl && typeof vars[k] === "string" && vars[k] ? isolate(vars[k]) : String(vars[k]))));
}
/** A title cut to `max` code points with "…". */
function short(title, max = 60) {
  const a = Array.from(String(title || ""));
  return a.length > max ? `${a.slice(0, max - 1).join("").trim()}…` : a.join("");
}
/** "Sam", "Sam and Alex", "Sam, Alex and Pixel" (at most 3 names) from an entry's cast links. */
function namesOf(entry, cast, tpl) {
  const byId = new Map((cast || []).map((c) => [c.id, c.name]));
  const names = [...new Set(entry.castIds || [])].map((id) => byId.get(id)).filter(Boolean).slice(0, 3);
  if (names.length < 2) return names[0] || "";
  return `${names.slice(0, -1).join(", ")}${get(tpl, "and")}${names[names.length - 1]}`;
}
/** The most frequent kind in a list (ties break by KINDS order), or null. */
function topKind(entries) {
  const counts = new Map();
  for (const e of entries) counts.set(e.kind, (counts.get(e.kind) || 0) + 1);
  let best = null;
  for (const k of KINDS) if ((counts.get(k.id) || 0) > (best ? counts.get(best) : 0)) best = k.id;
  return best;
}

// ---------- the narrator ----------

/**
 * A TV-style recap of the last 14 days: 2–4 lines, an intro then up to 3 pages (major pages, open conflicts and
 * decisions first, then newest). With nothing in the window: intro + a quiet line. Stable for the day.
 */
export function previouslyOn(entries, cast, today, tpl = narratorTable()) {
  const from = addDays(today, -13);
  const score = (e) => (e.size === "major" ? 3 : 0) + (e.kind === "fight" && !(e.fight && e.fight.resolved) ? 2 : 0) + (e.kind === "decision" ? 2 : 0);
  const recent = sortEntries((entries || []).filter((e) => e.date >= from && e.date <= today && (!e.status || e.status === "happened")));
  const picked = recent.map((e, i) => ({ e, i })).sort((a, b) => score(b.e) - score(a.e) || a.i - b.i).slice(0, 3).map((x) => x.e);
  const lines = [say(tpl, "previously.intro", {}, `${today}:prev`)];
  if (!picked.length) return [...lines, say(tpl, "previously.quiet", {}, `${today}:quiet`)];
  picked.forEach((e, i) => {
    const seed = `${today}:prev:${i}`;
    const names = namesOf(e, cast, tpl);
    if (e.kind === "fight" && names) lines.push(say(tpl, e.fight && e.fight.resolved ? "previously.conflictSorted" : "previously.conflictOpen", { names, title: short(e.title) }, seed));
    else lines.push(say(tpl, `previously.kind.${e.kind}`, { title: short(e.title), names }, seed));
  });
  return lines.filter((l, i) => lines.indexOf(l) === i); // two fights with the same person do not repeat the line
}

/** A cliffhanger teaser from openLoops() output: one open loop picked by the date, or a "blank page" line. */
export function nextTime(loops, today = "", tpl = narratorTable()) {
  const l = loops || {};
  const items = [
    ...(l.dueReviews || []).map((e) => ["review", e]),
    ...(l.openQuestions || []).map((e) => ["question", e]),
    ...(l.unresolvedFights || []).map((e) => ["fight", e]),
  ];
  if (!items.length) return say(tpl, "nextTime.none", {}, `${today}:next`);
  const [type, e] = items[Math.floor(seededRandom(`${today}:next`)() * items.length)];
  return say(tpl, `nextTime.${type}`, { title: short(e.title) }, `${today}:next:${e.id}`);
}

/** A one-line third-person caption for a page ("In which our hero…"), stable per entry (seeded by its id). */
export function narrate(entry, cast, tpl = narratorTable()) {
  if (!entry) return "";
  const names = namesOf(entry, cast, tpl);
  const withPart = names ? fill(String(get(tpl, "narrate.with")), { names }) : "";
  const kind = KINDS.some((k) => k.id === entry.kind) ? entry.kind : "event";
  if (entry.status === "planned") return say(tpl, "narrate.planned", { with: withPart, names, title: short(entry.title) }, `narrate:${entry.id}`);
  return say(tpl, `narrate.kind.${kind}`, { with: withPart, names, title: short(entry.title) }, `narrate:${entry.id}`);
}

/** A major page may headline a chapter or volume unless it is a fork still undecided (nothing chosen, no review) or not a page yet. */
const headline = (e) => e.size === "major" && (!e.status || e.status === "happened")
  && !(e.kind === "decision" && !e.review && !(e.paths && e.paths.chosenId) && !(e.decision && e.decision.chose));

/** A title for one month's chapter: from its newest major page, else its most common kind, else a quiet title. */
export function chapterTitle(monthEntries, tpl = narratorTable()) {
  const list = sortEntries(monthEntries || []);
  const major = list.find(headline);
  if (major) return say(tpl, "chapter.major", { title: short(major.title) }, "");
  const k = topKind(list);
  return k ? say(tpl, "chapter.kind", { plural: get(tpl, `plural.${k}`) }, "") : say(tpl, "chapter.empty", {}, "");
}

/** A title for a year's volume (only that year's entries are used): newest major page, else most common kind. */
export function volumeTitle(year, entries, tpl = narratorTable()) {
  const y = String(year);
  const list = sortEntries((entries || []).filter((e) => typeof e.date === "string" && e.date.startsWith(`${y}-`)));
  const major = list.find(headline);
  if (major) return say(tpl, "volume.major", { year: y, title: short(major.title) }, "");
  const k = topKind(list);
  return k ? say(tpl, "volume.kind", { year: y, plural: get(tpl, `plural.${k}`) }, "") : say(tpl, "volume.empty", { year: y }, "");
}

/**
 * The narrator's reply to a page addressed "to the narrator": one reflective line from the user's own numbers,
 * chosen by a seed from the date and page count (so a new page can get a new line). Templates in `tpl.reply`.
 */
export function narratorReply(entries, cast, today, tpl = narratorTable()) {
  const all = entries || [];
  if (!all.length) return say(tpl, "reply.empty", {}, "");
  const seed = `${today}:reply:${all.length}`;
  const options = [["reply.pages", { n: all.length }]];
  const qs = all.filter((e) => e.kind === "question");
  const answered = qs.filter((e) => e.answer && e.answer.text).length;
  if (qs.length >= 2 && answered < qs.length) options.push(["reply.mysteriesOpen", { asked: qs.length, answered }]);
  if (qs.length >= 2 && answered === qs.length) options.push(["reply.mysteriesDone", {}]);
  const open = all.filter((e) => e.kind === "fight" && !(e.fight && e.fight.resolved)).length;
  if (open >= 2) options.push(["reply.conflicts", { open }]);
  const forks = all.filter((e) => e.kind === "decision");
  const reviewed = forks.filter((e) => e.review).length;
  if (forks.length >= 2 && reviewed >= 1) options.push(["reply.forks", { reviewed, total: forks.length }]);
  const recent = all.filter((e) => typeof e.feel === "number" && e.date >= addDays(today, -29) && e.date <= today).map((e) => e.feel);
  if (recent.length >= 3) {
    const avg = recent.reduce((s, f) => s + f, 0) / recent.length;
    if (avg >= 0.5) options.push(["reply.lighter", {}]);
    if (avg <= -0.5) options.push(["reply.heavier", {}]);
  }
  const themes = all.filter((e) => e.kind === "pattern").length;
  if (themes >= 2) options.push(["reply.themes", { n: themes }]);
  const counts = new Map();
  for (const e of all) for (const id of new Set(e.castIds || [])) counts.set(id, (counts.get(id) || 0) + 1);
  const byId = new Map((cast || []).map((c) => [c.id, c]));
  const top = [...counts.entries()].filter(([id]) => byId.has(id)).sort((a, b) => b[1] - a[1] || byId.get(a[0]).name.localeCompare(byId.get(b[0]).name))[0];
  if (top && top[1] >= 3) options.push(["reply.character", { name: byId.get(top[0]).name, n: top[1] }]);
  const [path, vars] = options[Math.floor(seededRandom(seed)() * options.length)];
  return say(tpl, path, vars, `${seed}:v`);
}
