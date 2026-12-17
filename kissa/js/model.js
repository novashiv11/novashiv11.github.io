// Kissa: the data model. Pure functions only: no DOM, no IndexedDB, no network.
// Every row that reaches the database goes through normalizeEntry / normalizeCast / normalizeSetting.
// Functions that depend on the date take `today` ("YYYY-MM-DD") or `now` (Date | ISO string | ms) so tests are deterministic.


import { parsePhotoRows, MAX_PER_PAGE, PHOTO_BACKUP_BYTES } from "./photoutil.js";
import { t, tl, dateLocale } from "./i18n.js";
import { LEVELS } from "./calibrate.js";

export const LIMITS = { title: 140, name: 80, text: 4000, answer: 10000, reframe: 1000, rule: 500, belief: 600, short: 80, tag: 40, tags: 20, item: 200, items: 20, castIds: 50, id: 100, notes: 30, note: 160, days: 12 };

// Story wording (BRIEF v4): `label` is the story label shown in the UI; `plain` keeps the everyday word. Ids never change.
// All words live in i18n/*.js; the objects below read them lazily (getters), so they follow the active language.
const words = (o, prefix, fields) => {
  for (const f of fields) Object.defineProperty(o, f, { get: () => t(`${prefix}.${f}`), enumerable: true });
  return o;
};
const wordsById = (list, prefix, fields) => list.map((o) => words(o, `${prefix}.${o.id}`, fields));

/** Groups of kinds, in picker order. */
export const KIND_GROUPS = wordsById([{ id: "happened" }, { id: "mind" }, { id: "choices" }], "kindgroup", ["label", "plain"]);

/** Kinds of entry, in picker order, each with its group. */
export const KINDS = wordsById([
  { id: "event", group: "happened", emoji: "📍" },
  { id: "win", group: "happened", emoji: "🏆" },
  { id: "setback", group: "happened", emoji: "🌧️" },
  { id: "oops", group: "happened", emoji: "🤦" },
  { id: "fight", group: "happened", emoji: "⚡" },
  { id: "change", group: "happened", emoji: "🔁" },
  { id: "thought", group: "mind", emoji: "💭" },
  { id: "question", group: "mind", emoji: "❓" },
  { id: "curiosity", group: "mind", emoji: "🔍" },
  { id: "pattern", group: "mind", emoji: "🔄" },
  { id: "meta", group: "mind", emoji: "🪞" },
  { id: "belief", group: "mind", emoji: "🧭" },
  { id: "decision", group: "choices", emoji: "🔀" },
  { id: "note", group: "choices", emoji: "📝" },
], "kind", ["label", "plain", "hint"]);

/** Life areas an entry can belong to. */
export const AREAS = [["people", "👥"], ["family", "🏡"], ["love", "❤️"], ["home", "🏠"], ["work", "💼"], ["money", "💰"], ["health", "🩺"],
  ["pets", "🐾"], ["growth", "🌱"], ["fun", "🎉"], ["admin", "🗂️"]].map(([id, emoji]) => {
  const a = { id, emoji };
  Object.defineProperty(a, "label", { get: () => t(`area.${id}`), enumerable: true });
  return a;
});

/**
 * Types of cast member, in list order. `label`/`group` are the story words (singular/plural heading);
 * `plain`/`plainGroup` the everyday ones; `relations` are suggestions for the free-text relation field.
 */
export const CAST_TYPES = [["person", "🧑"], ["pet", "🐾"], ["interest", "🎯"], ["job", "💼"], ["place", "📍"], ["group", "👥"], ["other", "✨"]].map(([id, emoji]) => {
  const c = words({ id, emoji }, `castType.${id}`, ["label", "group", "plain", "plainGroup"]);
  Object.defineProperty(c, "relations", { get: () => tl(`castType.${id}.relations`), enumerable: true });
  return c;
});

/** Review results: how a thing went. */
export const RESULTS = [["better", "🌟"], ["as-expected", "👍"], ["mixed", "🤷"], ["worse", "👎"]].map(([id, emoji]) => {
  const r = { id, emoji };
  Object.defineProperty(r, "label", { get: () => t(`result.${id}`), enumerable: true });
  return r;
});

/** Feelings scale, -2 (awful) to 2 (great). */
export const FEELS = [[-2, "😣"], [-1, "🙁"], [0, "😐"], [1, "🙂"], [2, "😄"]].map(([value, emoji]) => {
  const f = { value, emoji };
  Object.defineProperty(f, "label", { get: () => t(`feel.${value}`), enumerable: true });
  return f;
});

/** Kinds that may hold a `reframe` ("Another way to see it"). */
export const REFRAME_KINDS = ["setback", "oops", "thought", "fight"];

/** Lesson-deck intervals in days, by recall box 0..5. */
export const RECALL_DAYS = [1, 3, 7, 21, 60, 180];

export const THEMES = ["system", "light", "dark"];
const SIZES = ["major", "minor"];
const AGAIN = ["yes", "no", "maybe"];
/** "Did it turn out as you expected?" */
export const TURNED = ["yes", "partly", "no"];
export const CONFIDENCES = LEVELS;
const ids = (list) => list.map((x) => x.id);
const KIND_IDS = ids(KINDS), AREA_IDS = ids(AREAS), TYPE_IDS = ids(CAST_TYPES), RESULT_IDS = ids(RESULTS);

// ---------- small coercers ----------

const pad = (n) => String(n).padStart(2, "0");
/** A Date from a Date, ISO string or ms number; falls back to the current time. */
function toDate(now) {
  const d = now instanceof Date ? now : now === undefined || now === null ? new Date() : new Date(now);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}
/** Trimmed string clamped to `max` code points ("" for non-strings). Clamping never splits an emoji's surrogate pair. */
function text(v, max = LIMITS.text) {
  if (typeof v !== "string") return "";
  const t = v.trim();
  if (t.length <= max) return t;
  return Array.from(t).slice(0, max).join("").trim();
}
/** A real calendar date "YYYY-MM-DD", or null. */
export function validDate(v) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const [y, m, d] = v.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? v : null;
}
/** A full ISO timestamp string, or null. */
export function validIso(v) {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null;
}
// Ids end up in addresses (#/e/<id>), so only plain characters are allowed; anything else is dropped as a bad row.
const validId = (v) => (typeof v === "string" && v.trim() && v.length <= LIMITS.id && /^[\w.~-]+$/.test(v.trim()) ? v.trim() : null);
const oneOf = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);
const bool = (v) => v === true || v === "true" || v === 1 || v === "1" || v === "on";
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** -2..2 integer, or null (accepts numeric strings like "-1"). */
function feelOf(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "string" ? Number(v.trim()) : v;
  return Number.isInteger(n) && n >= -2 && n <= 2 ? n : null;
}
/** Unique (case-insensitive), trimmed, non-empty strings from an array or a string split on `sep`. */
function list(v, max, itemMax, sep, stripHash = false) {
  const raw = typeof v === "string" ? v.split(sep) : Array.isArray(v) ? v : [];
  const out = [], seen = new Set();
  for (const item of raw) {
    if (out.length >= max) break;
    const t = text(typeof item === "string" ? (stripHash ? item.replace(/^\s*#+/, "") : item) : "", itemMax);
    const k = t.toLocaleLowerCase();
    if (t && !seen.has(k)) { seen.add(k); out.push(t); }
  }
  return out;
}

const TRAIT_IDS = ["wisdom", "curiosity", "courage", "bonds", "resilience", "selfAwareness"];
const STATUSES = ["happened", "planned", "skipped"];
/** Explicit trait points: only the six ids, integers -5..5, zeros left out. */
function traitsOf(v) {
  const out = {};
  if (!isObj(v)) return out;
  for (const k of TRAIT_IDS) { const n = Math.max(-5, Math.min(5, Math.round(Number(v[k])) || 0)); if (n) out[k] = n; }
  return out;
}
/** A clean paths object {offered (max 6), chosenId, at}, or null if nothing usable. */
export function normalizePaths(raw, now) {
  if (!isObj(raw) || !Array.isArray(raw.offered)) return null;
  const offered = [], seen = new Set();
  for (const o of raw.offered) {
    if (!isObj(o) || offered.length >= 6) continue;
    const id = validId(o.id), txt = text(o.text, LIMITS.item);
    if (!id || !txt || seen.has(id)) continue;
    seen.add(id);
    const row = { id, text: txt, type: text(o.type, LIMITS.short) || "own", traits: traitsOf(o.traits) };
    const ref = validId(o.ref); if (ref) row.ref = ref;
    const key = text(o.key, LIMITS.short); if (key) row.key = key;
    if (key && isObj(o.vars)) {
      const vars = {};
      for (const [k, v] of Object.entries(o.vars).slice(0, 4)) if (/^\w{1,20}$/.test(k) && typeof v === "string") vars[k] = text(v, LIMITS.item);
      if (Object.keys(vars).length) row.vars = vars;
    }
    offered.push(row);
  }
  if (!offered.length) return null;
  const chosenId = offered.some((o) => o.id === raw.chosenId) ? raw.chosenId : null;
  return { offered, chosenId, at: chosenId ? validIso(raw.at) || toDate(now).toISOString() : null };
}

// ---------- dates and ids ----------

/** Local calendar date as "YYYY-MM-DD" (of `now`: Date, ISO string or ms; default the current time). */
export function today(now) {
  const d = toDate(now);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DD" plus `n` days (calendar arithmetic, no time-zone or DST drift). */
export function addDays(date, n) {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Whole days from date `a` to date `b` (b - a). */
export function daysBetween(a, b) {
  const t = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((t(b) - t(a)) / 86400000);
}

/** A new random id (crypto.randomUUID, with a fallback for old browsers). */
export function newId() {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  const b = new Uint8Array(16);
  if (c && typeof c.getRandomValues === "function") c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** A month label for "YYYY-MM" via Intl ("December 2026" in "en"); the default month formatter. Bad input is returned as is. */
export function monthLabel(month, locale = dateLocale()) {
  const [y, m] = String(month).split("-").map(Number);
  if (!(y >= 1 && m >= 1 && m <= 12)) return String(month);
  try {
    return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  } catch { return String(month); }
}

/**
 * Search folding: lower-case, NFD, and strip accent marks (Latin/Greek/Cyrillic combining marks, Arabic harakat and
 * tatweel), so "Café" = "cafe" and "مَدْرَسَة" = "مدرسة". Indic vowel signs (matras) are letters, not accents, so they stay.
 */
export function fold(s) {
  return String(s).toLocaleLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f\u064b-\u065f\u0670\u0640]/g, "")
    .normalize("NFC");
}

/** A 32-bit hash of a string (FNV-1a). */
function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
/** A seeded random generator returning numbers in [0, 1) (mulberry32): the same seed string gives the same sequence. */
export function seededRandom(seed) {
  let a = hash(String(seed));
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The kind object for an id (falls back to "event"). */
export function kindOf(id) {
  return KINDS.find((k) => k.id === id) || KINDS[0];
}

// ---------- quick capture ----------

/** Guess a kind id from one line of quick-capture text (rules from the brief, checked in order). */
export function guessKind(input) {
  const t = typeof input === "string" ? input.trim().toLocaleLowerCase() : "";
  if (!t) return "event";
  // A choice beats a question: "Should I X or Y?" is a fork in the road, not a mystery.
  if (/\b(should|shall) (i|we)\b|\bdecided\b|\bdeciding\b| vs\.? |\bor not\b|\bkya (main|mujhe|hum|karun|karu|karoon|karna chahiye)\b|क्या करूँ|क्या करूं|क्या करना चाहिए|\b(debo|deber[ií]a|decid[ií])\b|क्या मुझे|तय किया|هل (علي|أ|ينبغي)|قررت/.test(t)) return "decision";
  const asks = t.endsWith("?") || t.endsWith("؟") || t.endsWith("？");
  if (asks && /\s(or|ya|o|या|أم|أو)\s/.test(t)) return "decision";
  if (asks) return "question";
  if (/^(oops|ugh|so dumb|idiot)/.test(t)) return "oops";
  if (/\bfight|\bargued\b|\bargument|\bjhagd[ae]|\bladai\b|\blad (pada|padi|liya)\b|\bpelea|\bdiscut[ií]|झगड़|लड़ाई|شجار|خناق|تخاصم/.test(t)) return "fight";
  if (/\bbura (din|tha|laga|hua)\b|\budaas\b|\bthak (gaya|gayi|gaye)\b|\bbad day\b|बुरा (दिन|था|लगा)|उदास|थक गया|थक गई/.test(t)) return "setback";
  if (/\bi noticed\b|\bagain\b|\balways\b|\bevery time\b/.test(t)) return "pattern";
  if (/\bi think\b|\bthinking\b/.test(t)) return "thought";
  if (/^til\b|\btil:|\btoday i learned\b|\blearned (that|how|why|about)\b|\bdid you know\b|\bseekha\b|\bsikha\b|\bpata chala\b|सीखा|पता चला|\baprend[ií]\b/.test(t)) return "curiosity";
  if (/\bwon\b(?!['’])|\bfinally\b|\bnailed\b|\b(accha|achha|mast|badhiya) (tha|din|laga|raha|hua)\b|\bmaza aaya\b|अच्छा (दिन|था|लगा)|मज़ा आया|मजा आया/.test(t)) return "win";
  return "event";
}

// ---------- normalizers (the single gate for data) ----------

/** A clean review object; bad `result` becomes "as-expected", bad `again` becomes null, bad `at` becomes now. */
export function normalizeReview(raw, now) {
  const r = isObj(raw) ? raw : {};
  return {
    at: validIso(r.at) || toDate(now).toISOString(),
    result: oneOf(r.result, RESULT_IDS, "as-expected"),
    what: text(r.what),
    lesson: text(r.lesson),
    again: oneOf(r.again, AGAIN, null),
    ...(TURNED.includes(r.turned) ? { turned: r.turned } : {}),
  };
}

/** A clean answer {text (≤10000), at}, or null if the text is empty. */
export function normalizeAnswer(raw, now) {
  if (!isObj(raw)) return null;
  const t = text(raw.text, LIMITS.answer);
  return t ? { text: t, at: validIso(raw.at) || toDate(now).toISOString() } : null;
}

/** A clean lesson-deck state {box 0..5, due "YYYY-MM-DD", n (recalls done)}, or null. */
export function normalizeRecall(raw, now) {
  if (!isObj(raw)) return null;
  const box = Number.isInteger(raw.box) ? Math.min(5, Math.max(0, raw.box)) : 0;
  const n = Number.isInteger(raw.n) && raw.n >= 0 ? Math.min(raw.n, 100000) : 0;
  return { box, due: validDate(raw.due) || today(now), n };
}

/** A clean entry with defaults filled; throws Error("title") if the title is empty; titles over 140 are cut. */
export function normalizeEntry(raw, now) {
  const r = isObj(raw) ? raw : {};
  const title = text(r.title, LIMITS.title);
  if (!title) throw new Error("title");
  const iso = toDate(now).toISOString();
  const kind = oneOf(r.kind, KIND_IDS, "event");
  const e = {
    id: validId(r.id) || newId(),
    kind,
    title,
    date: validDate(r.date) || today(now),
    size: oneOf(r.size, SIZES, "minor"),
    feel: feelOf(r.feel),
    area: oneOf(r.area, AREA_IDS, null),
    castIds: list(r.castIds, LIMITS.castIds, LIMITS.id, ","),
    body: text(r.body),
    tags: list(r.tags, LIMITS.tags, LIMITS.tag, ",", true),
    pros: list(r.pros, LIMITS.items, LIMITS.item, "\n"),
    cons: list(r.cons, LIMITS.items, LIMITS.item, "\n"),
    reframe: REFRAME_KINDS.includes(kind) ? text(r.reframe, LIMITS.reframe) : "",
  };
  if (kind === "decision") {
    const d = isObj(r.decision) ? r.decision : {};
    e.decision = { options: text(d.options), chose: text(d.chose), why: text(d.why), expect: text(d.expect), reviewBy: validDate(d.reviewBy) };
    const conf = Number(d.confidence); if (CONFIDENCES.includes(conf)) e.decision.confidence = conf;
  }
  if (kind === "belief") {
    const b = isObj(r.belief) ? r.belief : {};
    e.belief = { before: text(b.before, LIMITS.belief), after: text(b.after, LIMITS.belief), ruleId: validId(b.ruleId) };
  }
  if (kind === "fight") {
    const f = isObj(r.fight) ? r.fight : {};
    e.fight = { about: text(f.about), myPart: text(f.myPart), resolved: bool(f.resolved), howResolved: text(f.howResolved) };
  }
  if (isObj(r.review)) e.review = normalizeReview(r.review, now);
  const answer = normalizeAnswer(r.answer, now);
  if (answer) e.answer = answer;
  const recall = normalizeRecall(r.recall, now);
  if (recall) e.recall = recall;
  const paths = normalizePaths(r.paths, now);
  if (paths) e.paths = paths;
  const traits = traitsOf(r.traits);
  if (Object.keys(traits).length) e.traits = traits;
  const photoIds = [...new Set((Array.isArray(r.photoIds) ? r.photoIds : []).map(validId).filter(Boolean))].slice(0, MAX_PER_PAGE);
  if (photoIds.length) e.photoIds = photoIds;
  const parentId = validId(r.parentId);
  if (parentId && parentId !== e.id) e.parentId = parentId;
  if (STATUSES.includes(r.status) && r.status !== "happened") e.status = r.status;
  e.createdAt = validIso(r.createdAt) || iso;
  e.updatedAt = iso;
  return e;
}

/**
 * A clean rule {id, text (≤500), sources [{id, field}] (≤20), status "active"|"retired", recall {box, due, n} (active only), createdAt, updatedAt;
 * retired: retiredAt "YYYY-MM-DD", changedBy (the page that changed my mind, or null)}. Throws Error("text") if the text is empty.
 */
export function normalizeRule(raw, now) {
  const r = isObj(raw) ? raw : {};
  const txt = text(r.text, LIMITS.rule);
  if (!txt) throw new Error("text");
  const iso = toDate(now).toISOString(), seen = new Set(), sources = [];
  for (const s of Array.isArray(r.sources) ? r.sources : []) {
    const id = isObj(s) ? validId(s.id) : null, field = isObj(s) && ["lesson", "reframe"].includes(s.field) ? s.field : "";
    if (id && !seen.has(`${id}|${field}`) && sources.length < 20) { seen.add(`${id}|${field}`); sources.push({ id, field }); }
  }
  const retired = r.status === "retired";
  const rule = { id: validId(r.id) || newId(), text: txt, sources, status: retired ? "retired" : "active" };
  if (retired) { rule.retiredAt = validDate(r.retiredAt) || today(now); rule.changedBy = validId(r.changedBy); }
  else rule.recall = normalizeRecall(r.recall, now) || { box: 0, due: addDays(today(now), RECALL_DAYS[0]), n: 0 };
  rule.createdAt = validIso(r.createdAt) || iso; rule.updatedAt = iso;
  return rule;
}

const DAY_KINDS = ["birthday", "anniversary", "day"];
/**
 * Dates on a character: [{kind: birthday|anniversary|day, label, m 1..12, d 1..31, y|null}] (max 12). Day and month are real (29 Feb is fine),
 * the year is optional (1000..9999), a plain "day" needs a label. Anything else is dropped.
 */
export function normalizeDays(v) {
  const out = [], seen = new Set();
  for (const x of Array.isArray(v) ? v : []) {
    if (out.length >= LIMITS.days) break;
    if (!isObj(x)) continue;
    const m = Number(x.m), d = Number(x.d);
    if (!Number.isInteger(m) || !Number.isInteger(d) || m < 1 || m > 12 || d < 1 || new Date(Date.UTC(2000, m - 1, d)).getUTCMonth() !== m - 1) continue;
    const kind = oneOf(x.kind, DAY_KINDS, "day"), label = text(x.label, LIMITS.short);
    if (kind === "day" && !label) continue;
    const yn = Number(x.y), leap = (yn % 4 === 0 && yn % 100 !== 0) || yn % 400 === 0;
    const y = x.y !== null && x.y !== undefined && x.y !== "" && Number.isInteger(yn) && yn >= 1000 && yn <= 9999 && (m !== 2 || d !== 29 || leap) ? yn : null; // 29 Feb of a year that had none: keep the day, drop the year
    const k = `${kind}|${label.toLocaleLowerCase()}|${m}|${d}|${y}`;
    if (seen.has(k)) continue;
    seen.add(k); out.push({ kind, label, m, d, y });
  }
  return out;
}

/** A clean cast member; throws Error("name") if the name is empty. Unknown type becomes "person" (the form default). */
export function normalizeCast(raw, now) {
  const r = isObj(raw) ? raw : {};
  const name = text(r.name, LIMITS.name);
  if (!name) throw new Error("name");
  const iso = toDate(now).toISOString();
  return {
    id: validId(r.id) || newId(),
    name,
    type: oneOf(r.type, TYPE_IDS, "person"),
    relation: text(r.relation, LIMITS.short),
    since: validDate(r.since),
    until: validDate(r.until),
    note: text(r.note),
    archived: bool(r.archived),
    remember: list(r.remember, LIMITS.notes, LIMITS.note, "\n"),
    days: normalizeDays(r.days),
    createdAt: validIso(r.createdAt) || iso,
    updatedAt: iso,
  };
}

/** A clean settings row {key, value}, or null if unusable. `theme` is coerced to system|light|dark; values must be primitives. */
export function normalizeSetting(raw) {
  if (!isObj(raw)) return null;
  const key = validId(raw.key);
  if (!key || key.length > LIMITS.short) return null;
  let value = raw.value;
  if (key === "theme") value = oneOf(value, THEMES, "system");
  else if (typeof value === "string") value = text(value);
  else if (!(value === null || typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value)))) return null;
  return { key, value };
}

// ---------- queries ----------

const byDateDesc = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || "").localeCompare(a.createdAt || ""));
const byDateAsc = (a, b) => -byDateDesc(a, b);

/** A new array: newest date first, then newest createdAt. */
export function sortEntries(entries) {
  return [...(entries || [])].sort(byDateDesc);
}

/** Decisions with reviewBy <= today and no review yet, oldest reviewBy first. */
export function dueReviews(entries, today) {
  return (entries || [])
    .filter((e) => e.kind === "decision" && !e.review && e.decision && e.decision.reviewBy && e.decision.reviewBy <= today)
    .sort((a, b) => a.decision.reviewBy.localeCompare(b.decision.reviewBy) || byDateAsc(a, b));
}

/** Things waiting for an ending: due reviews, unanswered questions and unresolved fights (each oldest first), plus a total. */
export function openLoops(entries, today) {
  const all = entries || [];
  const due = dueReviews(all, today);
  const openQuestions = all.filter((e) => e.kind === "question" && !(e.answer && e.answer.text)).sort(byDateAsc);
  const unresolvedFights = all.filter((e) => e.kind === "fight" && !(e.fight && e.fight.resolved)).sort(byDateAsc);
  return { dueReviews: due, openQuestions, unresolvedFights, total: due.length + openQuestions.length + unresolvedFights.length };
}

/** The day a lesson card is next due: recall.due, or the day after the review if it was never recalled. */
export function lessonDue(entry) {
  if (entry.recall && entry.recall.due) return entry.recall.due;
  return addDays(today(entry.review.at), RECALL_DAYS[0]);
}

/** Entries whose review.lesson is due for a recall on or before today, most overdue first. */
export function dueLessons(entries, today) {
  return (entries || [])
    .filter((e) => e.review && e.review.lesson && lessonDue(e) <= today)
    .sort((a, b) => lessonDue(a).localeCompare(lessonDue(b)) || byDateAsc(a, b));
}

/** The next lesson-deck state: ok ("Still true") moves up a box, not ok ("Changed my mind") goes back to box 0; n counts both. */
export function nextRecall(recall, ok, today) {
  const r = isObj(recall) ? recall : {};
  const box = Number.isInteger(r.box) ? Math.min(5, Math.max(0, r.box)) : 0;
  const next = ok ? Math.min(5, box + 1) : 0;
  const n = (Number.isInteger(r.n) && r.n >= 0 ? r.n : 0) + 1;
  return { box: next, due: addDays(today, RECALL_DAYS[next]), n };
}

/** All searchable text of an entry, lower-cased. */
function haystack(e) {
  const parts = [e.title, e.body, e.reframe, ...(e.tags || []), ...(e.pros || []), ...(e.cons || [])];
  if (e.decision) parts.push(e.decision.options, e.decision.chose, e.decision.why, e.decision.expect);
  if (e.belief) parts.push(e.belief.before, e.belief.after);
  if (e.fight) parts.push(e.fight.about, e.fight.myPart, e.fight.howResolved);
  if (e.review) parts.push(e.review.what, e.review.lesson);
  if (e.answer) parts.push(e.answer.text);
  return fold(parts.filter((p) => typeof p === "string").join("\n"));
}

/**
 * Entries matching every given filter (empty or "all" means no filter). `kind` may also be a group id
 * ("happened" | "mind" | "choices"). q is case- and accent-insensitive (see fold) and every word must match.
 */
export function filterEntries(entries, { q, kind, area, castId, size } = {}) {
  const on = (v) => v !== undefined && v !== null && v !== "" && v !== "all";
  const groupKinds = on(kind) && KIND_GROUPS.some((g) => g.id === kind) ? KINDS.filter((k) => k.group === kind).map((k) => k.id) : null;
  const words = typeof q === "string" ? fold(q.trim()).split(/\s+/).filter(Boolean) : [];
  return (entries || []).filter((e) => {
    if (groupKinds ? !groupKinds.includes(e.kind) : on(kind) && e.kind !== kind) return false;
    if (on(area) && e.area !== area) return false;
    if (on(size) && e.size !== size) return false;
    if (on(castId) && !(e.castIds || []).includes(castId)) return false;
    if (words.length) { const h = haystack(e); return words.every((w) => h.includes(w)); }
    return true;
  });
}

/** Entries sorted newest first and grouped by month: [{month: "YYYY-MM", label, entries}]; `fmt(month)` makes the label (default Intl en). */
export function groupByMonth(entries, fmt = monthLabel) {
  const groups = [];
  for (const e of sortEntries(entries)) {
    const month = e.date.slice(0, 7);
    const last = groups[groups.length - 1];
    if (last && last.month === month) last.entries.push(e);
    else groups.push({ month, label: fmt(month), entries: [e] });
  }
  return groups;
}

const avg1 = (nums) => (nums.length ? Math.round((nums.reduce((s, n) => s + n, 0) / nums.length) * 10) / 10 : null);

/** Stats for one cast member: entry count, fights, unresolved fights, average feel (1 decimal) and first/last dates. */
export function castStats(castId, entries) {
  const mine = (entries || []).filter((e) => (e.castIds || []).includes(castId));
  const fights = mine.filter((e) => e.kind === "fight");
  const dates = mine.map((e) => e.date).sort();
  return {
    count: mine.length,
    fights: fights.length,
    unresolved: fights.filter((e) => !(e.fight && e.fight.resolved)).length,
    avgFeel: avg1(mine.map((e) => e.feel).filter((f) => typeof f === "number")),
    first: dates[0] || null,
    last: dates[dates.length - 1] || null,
  };
}

/**
 * Everything the You/Patterns screen shows, from all entries and cast. Entries dated after `today` are left out of
 * feelByMonth; `fmt(month)` makes its labels (default Intl en).
 */
export function insights(entries, cast, today, fmt = monthLabel) {
  const all = entries || [];
  const decisions = all.filter((e) => e.kind === "decision");
  const reviewed = decisions.filter((e) => e.review);
  const count = (res) => reviewed.filter((e) => e.review.result === res).length;

  const feels = new Map();
  for (const e of all) {
    if (typeof e.feel !== "number" || (today && e.date > today)) continue;
    const m = e.date.slice(0, 7);
    if (!feels.has(m)) feels.set(m, []);
    feels.get(m).push(e.feel);
  }
  const feelByMonth = [...feels.keys()].sort().slice(-12)
    .map((month) => ({ month, label: fmt(month), avg: avg1(feels.get(month)), n: feels.get(month).length }));

  const castById = new Map((cast || []).map((c) => [c.id, c]));
  const fights = new Map();
  for (const e of all) {
    if (e.kind !== "fight") continue;
    for (const castId of new Set(e.castIds || [])) {
      if (!castById.has(castId)) continue;
      const f = fights.get(castId) || { castId, name: castById.get(castId).name, count: 0, unresolved: 0 };
      f.count++;
      if (!(e.fight && e.fight.resolved)) f.unresolved++;
      fights.set(castId, f);
    }
  }
  const fightsByCast = [...fights.values()].sort((a, b) => b.count - a.count || b.unresolved - a.unresolved || a.name.localeCompare(b.name));

  const sorted = sortEntries(all);
  const chapters = [];
  for (const e of sorted) {
    if (e.size !== "major") continue;
    const year = e.date.slice(0, 4);
    const last = chapters[chapters.length - 1];
    if (last && last.year === year) last.entries.push(e);
    else chapters.push({ year, entries: [e] });
  }

  const lessons = sorted.filter((e) => e.review && e.review.lesson)
    .map((e) => ({ entryId: e.id, title: e.title, lesson: e.review.lesson, date: e.date }));

  const areaCounts = AREAS.map((a) => ({ area: a.id, label: a.label, emoji: a.emoji, count: all.filter((e) => e.area === a.id).length }))
    .filter((a) => a.count > 0)
    .sort((a, b) => b.count - a.count); // stable: ties keep AREAS order

  const questions = all.filter((e) => e.kind === "question");
  const answered = questions.filter((e) => e.answer && e.answer.text).length;

  const interests = new Map();
  for (const e of all) {
    for (const castId of new Set(e.castIds || [])) {
      const c = castById.get(castId);
      if (!c || c.type !== "interest") continue;
      const it = interests.get(castId) || { castId, name: c.name, count: 0 };
      it.count++;
      interests.set(castId, it);
    }
  }
  const topInterests = [...interests.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 5);

  return {
    total: all.length,
    majors: all.filter((e) => e.size === "major").length,
    decisions: {
      total: decisions.length,
      reviewed: reviewed.length,
      pending: decisions.length - reviewed.length,
      due: today ? dueReviews(all, today).length : 0,
      better: count("better"),
      asExpected: count("as-expected"),
      mixed: count("mixed"),
      worse: count("worse"),
      wouldAgain: reviewed.filter((e) => e.review.again === "yes").length,
      againAnswered: reviewed.filter((e) => e.review.again).length,
    },
    feelByMonth,
    fightsByCast,
    chapters,
    lessons,
    areaCounts,
    questions: { total: questions.length, answered, open: questions.length - answered },
    topInterests,
  };
}

// ---------- backup ----------

/**
 * Validate a backup file object. Throws Error("not-kissa") unless app === "kissa", Error("newer-schema") if it
 * comes from a newer app. Every row goes through normalize*; unusable rows are skipped and counted in `skipped`.
 * A valid updatedAt from the file is kept. Duplicate ids inside the file: the last one wins.
 */
/** The only settings a backup may bring back. */
export const SETTING_KEYS = ["theme", "lang", "gender", "seenIntro", "lastBackup", "finaleSeen", "promptDone", "twigLooks", "seenTropes", "fourthWallFound", "recentSearches", "savedSearches", "peopleLead"];
/** A backup bigger than this (bytes or rows) is refused before it is read into the book. */
export const BACKUP_LIMITS = { bytes: 20 * 1024 * 1024, rows: 50000, photoBytes: PHOTO_BACKUP_BYTES };

export function parseBackup(obj, now) {
  if (!isObj(obj) || obj.app !== "kissa") throw new Error("not-kissa");
  if (typeof obj.schema === "number" && obj.schema > 4) throw new Error("newer-schema");
  let skipped = 0;
  const rows = (arr, fn) => {
    const out = new Map();
    for (const raw of Array.isArray(arr) ? arr : []) {
      try {
        const row = fn(raw, now);
        if (validIso(raw.updatedAt)) row.updatedAt = raw.updatedAt;
        out.set(row.id, row);
      } catch { skipped++; }
    }
    return [...out.values()];
  };
  const settings = [];
  for (const raw of Array.isArray(obj.settings) ? obj.settings.slice(0, 200) : []) {
    const s = normalizeSetting(raw);
    if (s && SETTING_KEYS.includes(s.key)) settings.push(s); else skipped++;
  }
  const entries = rows(obj.entries, normalizeEntry), cast = rows(obj.cast, normalizeCast), rules = rows(obj.rules, normalizeRule);
  // Photos (schema 2): checked row by row here (magic bytes, dimensions, caption, 4 per page); db.importBackup re-encodes what passes.
  const ph = parsePhotoRows(obj.photos, new Set(entries.map((e) => e.id)));
  return { entries, cast, rules, settings, photos: ph.rows, skipped: skipped + ph.skipped };
}

// ---------- storage errors ----------

/** Friendly error copy (exact strings from company/SPEC.md). */
export const MESSAGES = {
  get quota() { return t("msg.quota"); },
  get noDb() { return t("msg.noDb"); },
  get blocked() { return t("msg.blocked"); },
  get notKissa() { return t("msg.notKissa"); },
  get newerSchema() { return t("msg.newerSchema"); },
  get save() { return t("msg.save"); },
  get read() { return t("msg.read"); },
};

/** True for "the device is out of space" errors (each browser names it differently). */
export function isQuotaError(err) {
  if (!err) return false;
  return err.name === "QuotaExceededError" || err.name === "NS_ERROR_DOM_QUOTA_REACHED" || err.code === 22 || err.code === 1014 ||
    /quota/i.test(String(err.message || ""));
}

/** A short, friendly sentence for any storage error (never a raw DOMException message). */
export function storageErrorMessage(err, fallback = MESSAGES.save) {
  if (isQuotaError(err)) return MESSAGES.quota;
  const m = err && err.message;
  if (m === "no-indexeddb") return MESSAGES.noDb;
  if (m === "blocked") return MESSAGES.blocked;
  if (m === "not-kissa") return MESSAGES.notKissa;
  if (m === "newer-schema") return MESSAGES.newerSchema;
  if (err && (err.name === "InvalidStateError" || err.name === "SecurityError")) return MESSAGES.noDb;
  return fallback;
}
