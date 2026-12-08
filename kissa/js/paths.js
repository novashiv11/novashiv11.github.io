// Kissa 1.3 "Paths": the branches of a page. Pure, no AI, no network, no DOM.
// Everything here is template-driven from the user's own pages and cast, seeded by date + entry id so a page
// always offers the same roads on the same day. Trait points are small integers (-5..5).

import { fold, addDays, seededRandom } from "./model.js";
import { t } from "./i18n.js";

/** Trait ids as stored on entries (stats call selfAwareness "awareness"). */
export const TRAITS = ["wisdom", "curiosity", "courage", "bonds", "resilience", "selfAwareness"];
export const MAX_OFFERED = 4;

/** Clamp to an integer -5..5. */
export const clampTrait = (n) => Math.max(-5, Math.min(5, Math.round(Number(n)) || 0));

/** A clean traits object: only the six ids, integers -5..5, zeros left out. */
export function cleanTraits(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const k of TRAITS) { const v = clampTrait(raw[k]); if (v) out[k] = v; }
  return out;
}
/** Sum several traits objects, clamped per trait. */
export function addTraits(...list) {
  const sum = {};
  for (const tr of list) for (const k of TRAITS) if (tr && tr[k]) sum[k] = (sum[k] || 0) + tr[k];
  return cleanTraits(sum);
}

// ---------- splitting a fork into options ----------

const SPLIT = /\s*(?:\n+|[,;/]|\s\bor\b\s|\s\bvs\.?\s|\s\bya\b\s|\s\bya\s+phir\b\s|\s\bversus\b\s)\s*/i;
const tidy = (s) => s.replace(/^\s*(?:or|ya|vs\.?)\s+/i, "").replace(/^\s*(?:should i|shall i|kya main)\s+/i, "").replace(/[?!.\s]+$/g, "").replace(/\s+/g, " ").trim();
const lowerFirst = (s) => (s.length > 1 && s[1] === s[1].toLowerCase() ? s[0].toLowerCase() + s.slice(1) : s);

/**
 * Choices hidden in a fork's title or options text: "X or Y", "X vs Y", "X ya Y", lines or commas,
 * and "should I X?" which gives ["X", "Don't X"]. At most 4, trimmed, no duplicates. [] when there is nothing to split.
 */
export function splitOptions(text) {
  if (typeof text !== "string" || !text.trim()) return [];
  const raw = text.trim();
  const parts = [], seen = new Set();
  for (const piece of raw.split(SPLIT)) {
    const p = tidy(piece);
    const k = fold(p);
    if (p.length >= 1 && !seen.has(k)) { seen.add(k); parts.push(p); }
  }
  if (parts.length >= 2) return parts.slice(0, 4);
  const m = /^\s*(?:should|shall)\s+i\s+(.+?)[?!.\s]*$/i.exec(raw);
  if (m) { const x = tidy(m[1]); if (x.length >= 2) return [x, `Don't ${lowerFirst(x)}`]; }
  return [];
}

// ---------- similarity ----------

const STOP = new Set(["the", "and", "for", "with", "that", "this", "from", "have", "should", "about", "into", "than", "then", "what", "when", "will", "your", "just", "need", "want", "going", "move"]);
const words = (e) => new Set(fold([e.title, e.decision && e.decision.options].filter(Boolean).join(" ")).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3 && !STOP.has(w)));

/** How alike two pages are: shared words + same area + shared cast (each cast member counts once, at most 2). */
export function similarity(a, b) {
  const wa = words(a), wb = words(b);
  let s = 0;
  for (const w of wa) if (wb.has(w)) s++;
  if (a.area && a.area === b.area) s++;
  const cb = new Set(b.castIds || []);
  s += Math.min(2, (a.castIds || []).filter((id) => cb.has(id)).length);
  return s;
}

// ---------- the roads ----------

/** Own options exercise the same things whichever you pick; "stay"-like roads exercise resilience. Never a minus. */
const STAYISH = /^(stay|don'?t|not now|keep|wait|do nothing)\b/i;
const optionTraits = (text) => (STAYISH.test(text) ? { resilience: 1 } : { courage: 1, curiosity: 1 });
/** A road. `key` + `vars` are what gets translated; `text` is the English rendering kept for old readers. */
const road = (id, key, vars, type, traits, ref) => {
  const r = { id, text: t(key, vars), key, type, traits: cleanTraits(traits) };
  if (vars && Object.keys(vars).length) r.vars = vars;
  if (ref) r.ref = ref;
  return r;
};

/** The person/pet to lean on: one linked to this page, else the one written about most (ties by name). */
export function closestPerson(entry, entries, cast) {
  const people = (cast || []).filter((c) => (c.type === "person" || c.type === "pet") && !c.archived);
  const linked = people.find((c) => (entry.castIds || []).includes(c.id) && c.type === "person") || people.find((c) => (entry.castIds || []).includes(c.id));
  if (linked) return linked;
  const n = new Map();
  for (const e of entries || []) for (const id of new Set(e.castIds || [])) n.set(id, (n.get(id) || 0) + 1);
  return people.filter((c) => n.get(c.id)).sort((a, b) => n.get(b.id) - n.get(a.id) || a.name.localeCompare(b.name))[0] || null;
}

/** The most similar earlier fork that has an epilogue (similarity 2+), or null. */
function pastFork(entry, entries, rand) {
  const cands = (entries || []).filter((e) => e.id !== entry.id && e.kind === "decision" && e.review && e.date <= entry.date && (e.status || "happened") === "happened")
    .map((e) => ({ e, s: similarity(entry, e), r: rand() })).filter((x) => x.s >= 2)
    .sort((a, b) => b.s - a.s || (a.e.date < b.e.date ? 1 : a.e.date > b.e.date ? -1 : 0) || a.r - b.r);
  return cands.length ? cands[0].e : null;
}

/**
 * 3 or 4 roads for a fork: your own options, what your past says, a person to talk to, and always the patient road.
 * `offered` items are {id, text, key?, vars?, type, traits, ref?}; `ref` is an entry or cast id. Own options push the
 * other roads out (people first), and a fork with a single action also offers "Not now".
 */
export function pathsFor(entry, entries, cast, today) {
  const rand = seededRandom(`${today}:${entry.id}:paths`);
  let own = [];
  const seen = new Set();
  for (const src of [entry.title, entry.decision && entry.decision.options]) for (const o of splitOptions(src)) {
    if (!seen.has(fold(o))) { seen.add(fold(o)); own.push(o); }
  }
  if (!own.length && typeof entry.title === "string" && entry.title.trim()) own = [entry.title.trim().replace(/[?!.\s]+$/, ""), null];
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const ownRoads = own.slice(0, 3).map((o, i) => {
    if (o === null) return road(`own-${i + 1}`, "road.notNow", {}, "own", { resilience: 1 });
    const m = /^don'?t\s+(.+)$/i.exec(o);
    if (m) return road(`own-${i + 1}`, "road.dont", { x: m[1] }, "own", optionTraits(o));
    return { id: `own-${i + 1}`, text: cap(o), type: "own", traits: cleanTraits(optionTraits(o)) };
  });
  const extras = [];
  const past = pastFork(entry, entries, rand);
  if (past) {
    const r = past.review.result;
    if (r === "better" || r === "as-expected") extras.push(road("past-1", "road.past", { chose: (past.decision && past.decision.chose) || past.title }, "past", { wisdom: 2 }, past.id));
    else if (r === "worse") extras.push(road("past-1", "road.pastWorse", {}, "past", { wisdom: 2, courage: 1 }, past.id));
  }
  const who = closestPerson(entry, entries, cast);
  if (who) extras.push(road("people-1", "road.people", { name: who.name }, "people", { bonds: 2, wisdom: 1 }, who.id));
  const list = [...ownRoads, ...extras.slice(0, Math.max(0, 3 - ownRoads.length)), road("patient-1", "road.patient", {}, "patient", { selfAwareness: 1 })];
  if (list.length < 3) list.splice(list.length - 1, 0, road("small-1", rand() < 0.5 ? "road.smallA" : "road.smallB", {}, "small", { selfAwareness: 1, courage: 1 }));
  if (list.length < 3) list.splice(list.length - 1, 0, road("small-2", "road.smallC", {}, "small", { wisdom: 1, selfAwareness: 1 }));
  const order = ["own", "past", "people", "small", "patient"];
  return list.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type)).slice(0, MAX_OFFERED);
}

// [id, has a "with {name}" variant, traits]; texts live in i18n as scene.<id> and scene.<id>With. Points only ever add.
const SCENES = {
  fight: [["talk", true, { bonds: 2, courage: 1 }], ["space", false, { resilience: 1, selfAwareness: 1 }], ["go", false, { resilience: 2 }]],
  setback: [["help", true, { bonds: 2, courage: 1 }], ["win", false, { resilience: 2 }], ["retell", false, { selfAwareness: 1, wisdom: 1 }]],
  question: [["research", false, { curiosity: 2, wisdom: 1 }], ["ask", true, { bonds: 1, curiosity: 1 }], ["mystery", false, { selfAwareness: 1 }]],
  curiosity: [["deeper", false, { curiosity: 2 }], ["share", true, { bonds: 1, curiosity: 1 }], ["habit", false, { resilience: 1, wisdom: 1 }]],
  win: [["celebrate", true, { bonds: 2 }], ["bar", false, { courage: 2 }], ["rest", false, { resilience: 1, selfAwareness: 1 }]],
  change: [["step", false, { courage: 2 }], ["goodbye", false, { bonds: 1, selfAwareness: 1 }], ["watch", false, { selfAwareness: 2 }]],
  oops: [["laugh", true, { bonds: 1, resilience: 1 }], ["fix", false, { courage: 1, wisdom: 1 }], ["oopsgo", false, { resilience: 2 }]],
};
const GENERIC = [["gstep", false, { courage: 1, resilience: 1 }], ["gtell", true, { bonds: 2 }], ["gsit", false, { selfAwareness: 1, wisdom: 1 }]];

/** 3 possible next scenes for a page that is not a fork, by its kind. Same shape as pathsFor. */
export function nextScenes(entry, entries, cast, _today) { // _today: same signature as pathsFor; scenes do not vary by day
  const who = closestPerson(entry, entries, cast);
  return (SCENES[entry.kind] || GENERIC).map(([id, hasWith, traits]) => {
    const withName = hasWith && who;
    return road(`scene-${id}`, withName ? `scene.${id}With` : `scene.${id}`, withName ? { name: who.name } : {}, "scene", traits, withName ? who.id : null);
  });
}

/** The roads a page offers: forks get pathsFor, everything else nextScenes. */
export function roadsFor(entry, entries, cast, today) {
  return entry.kind === "decision" ? pathsFor(entry, entries, cast, today) : nextScenes(entry, entries, cast, today);
}

/** Trait points an epilogue gives. Honesty is never punished: worse earns resilience, more with a moral. */
export function traitDeltaForReview(result, hasMoral) {
  if (result === "better") return { wisdom: 2 };
  if (result === "as-expected") return { wisdom: 1 };
  if (result === "mixed") return { selfAwareness: 1 };
  if (result === "worse") return { resilience: hasMoral ? 3 : 2 };
  return {};
}

/** All explicit points a page holds: the chosen road plus its epilogue. Safe to recompute on every save. */
export function traitsFor(entry) {
  const p = entry.paths;
  const chosen = p && p.chosenId ? (p.offered || []).find((o) => o.id === p.chosenId) : null;
  const rev = entry.review ? traitDeltaForReview(entry.review.result, !!entry.review.lesson) : {};
  return addTraits(chosen ? chosen.traits : {}, rev);
}

/** A planned page's suggested review date: 30 days out for the patient road. */
export const patientDate = (today) => addDays(today, 30);
/** The English-or-translated text of a road: from its key when it has one, else the text that was stored. */
export function roadText(r, nameOf) {
  if (!r.key) return r.text;
  const vars = { ...(r.vars || {}) };
  if (r.ref && "name" in vars && nameOf) { const n = nameOf(r.ref); if (n) vars.name = n; }
  const out = t(r.key, vars);
  return out === r.key ? r.text : out;
}

/** Forks played, scenes planned, roads not taken, plus the last `n` choices, for the "Your branches" card. */
export function branchSummary(entries, n = 5) {
  const played = (entries || []).filter((e) => e.paths && e.paths.chosenId);
  const forks = played.filter((e) => e.kind === "decision");
  let notTaken = 0;
  for (const e of played) notTaken += Math.max(0, e.paths.offered.length - 1);
  const last = [...played].sort((a, b) => (b.paths.at || "").localeCompare(a.paths.at || "")).slice(0, n)
    .map((e) => ({ entry: e, chosen: e.paths.offered.find((o) => o.id === e.paths.chosenId), result: e.review ? e.review.result : null }));
  return { played: forks.length, scenes: played.length - forks.length, notTaken, last };
}
