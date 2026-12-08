// Kissa 1.3 "Paths": the branches of a page. Pure, no AI, no network, no DOM.
// Everything here is template-driven from the user's own pages and cast, seeded by date + entry id so a page
// always offers the same roads on the same day. Trait points are small integers (-5..5).

import { fold, addDays, seededRandom } from "./model.js";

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

const optionTraits = (text, entry, i) => {
  const pros = (entry.pros || []).length, cons = (entry.cons || []).length;
  const tr = { courage: pros > cons ? 2 : 1, curiosity: pros > 0 ? 1 : 0, resilience: cons > 0 ? (cons > pros ? 2 : 1) : 0 };
  if (/^don'?t\b/i.test(text) || i > 0 && pros <= cons) tr.courage = pros > cons ? 1 : 0;
  if (/^don'?t\b/i.test(text)) tr.resilience = Math.max(tr.resilience, 1);
  return cleanTraits(tr);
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

const PATIENT = (id) => ({ id, text: "Wait 30 days, then decide", type: "patient", traits: { selfAwareness: 2, courage: -1 } });

/**
 * 3 or 4 roads for a fork: your own options (scored by For/Against), what your past says, a person to talk to,
 * and always the patient road. `offered` items are {id, text, type, traits, ref?}; `ref` is an entry or cast id.
 */
export function pathsFor(entry, entries, cast, today) {
  const rand = seededRandom(`${today}:${entry.id}:paths`);
  const own = [];
  const seen = new Set();
  for (const src of [entry.title, entry.decision && entry.decision.options]) for (const o of splitOptions(src)) {
    if (!seen.has(fold(o))) { seen.add(fold(o)); own.push(o); }
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const ownPaths = own.slice(0, 3).map((text, i) => ({ id: `own-${i + 1}`, text: cap(text), type: "own", traits: optionTraits(text, entry, i) }));
  const out = [];
  const past = pastFork(entry, entries, rand);
  if (past) {
    const r = past.review.result;
    if (r === "better" || r === "as-expected") {
      const chose = (past.decision && past.decision.chose) || past.title;
      out.push({ id: "past-1", text: `Do what worked last time: ${chose}`, type: "past", traits: { wisdom: 2 }, ref: past.id });
    } else if (r === "worse") out.push({ id: "past-1", text: "Not like last time", type: "past", traits: { wisdom: 2, courage: 1 }, ref: past.id });
  }
  const who = closestPerson(entry, entries, cast);
  if (who) out.push({ id: "people-1", text: `Talk it through with ${who.name}`, type: "people", traits: { bonds: 2, wisdom: 1 }, ref: who.id });
  // Keep the order own, past, people, patient; never more than MAX_OFFERED. Own options give way last.
  const room = MAX_OFFERED - 1 - out.length;
  let list = [...ownPaths.slice(0, Math.max(0, room)), ...out, PATIENT("patient-1")];
  if (list.length < 3) list.splice(list.length - 1, 0, { id: "small-1", text: rand() < 0.5 ? "Take one small step and see how it feels" : "Sleep on it for a night", type: "small", traits: { selfAwareness: 1, courage: 1 } });
  if (list.length < 3) list.splice(list.length - 1, 0, { id: "small-2", text: "Write down what you would tell a friend", type: "small", traits: { wisdom: 1, selfAwareness: 1 } });
  const order = ["own", "past", "people", "small", "patient"];
  return list.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type)).slice(0, MAX_OFFERED)
    .map((p) => ({ ...p, traits: cleanTraits(p.traits) }));
}

const SCENES = {
  fight: [["talk", "Talk it out{with}", { bonds: 2, courage: 1 }], ["space", "Give it space", { resilience: 1, selfAwareness: 1 }], ["go", "Let it go", { resilience: 2 }]],
  setback: [["help", "Ask for help{with}", { bonds: 2, courage: 1 }], ["win", "One small win tomorrow", { resilience: 2 }], ["retell", "Retell it", { selfAwareness: 1, wisdom: 1 }]],
  question: [["research", "Research it", { curiosity: 2, wisdom: 1 }], ["ask", "Ask someone{with}", { bonds: 1, curiosity: 1 }], ["mystery", "Let it stay a mystery", { selfAwareness: 1 }]],
  curiosity: [["deeper", "Go deeper", { curiosity: 2 }], ["share", "Share it{with}", { bonds: 1, curiosity: 1 }], ["habit", "Make it a habit", { resilience: 1, wisdom: 1 }]],
  win: [["celebrate", "Celebrate with someone{with}", { bonds: 2 }], ["bar", "Raise the bar", { courage: 2 }], ["rest", "Rest", { resilience: 1, selfAwareness: 1 }]],
  change: [["step", "Take the first step", { courage: 2 }], ["goodbye", "Say goodbye properly", { bonds: 1, selfAwareness: 1 }], ["watch", "Wait and watch", { selfAwareness: 2, courage: -1 }]],
};
const GENERIC = [["step", "Take one small next step", { courage: 1, resilience: 1 }], ["tell", "Tell someone{with}", { bonds: 2 }], ["sit", "Sit with it for a while", { selfAwareness: 1, wisdom: 1 }]];

/** 3 possible next scenes for a page that is not a fork, by its kind. Same shape as pathsFor. */
export function nextScenes(entry, entries, cast, _today) { // _today: same signature as pathsFor; scenes do not vary by day
  const who = closestPerson(entry, entries, cast);
  const rows = SCENES[entry.kind] || GENERIC;
  const fill = (s) => s.replace("{with}", who && /\{with\}/.test(s) ? ` with ${who.name}` : "");
  return rows.map(([id, text, traits]) => {
    const withName = /\{with\}/.test(text) && who;
    const p = { id: `scene-${id}`, text: fill(text), type: "scene", traits: cleanTraits(traits) };
    if (withName) p.ref = who.id;
    return p;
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

/** Forks played and roads taken vs not, plus the last `n` choices, for the "Your branches" card. */
export function branchSummary(entries, n = 5) {
  const played = (entries || []).filter((e) => e.paths && e.paths.chosenId);
  let notTaken = 0;
  for (const e of played) notTaken += Math.max(0, e.paths.offered.length - 1);
  const last = [...played].sort((a, b) => (b.paths.at || "").localeCompare(a.paths.at || "")).slice(0, n)
    .map((e) => ({ entry: e, chosen: e.paths.offered.find((o) => o.id === e.paths.chosenId), result: e.review ? e.review.result : null }));
  return { played: played.length, taken: played.length, notTaken, last };
}
