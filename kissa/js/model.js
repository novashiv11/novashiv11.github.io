// Kissa: the data model. Pure functions only: no DOM, no IndexedDB, no network.
// Every row that reaches the database goes through normalizeEntry / normalizeCast / normalizeSetting.
// Functions that depend on the date take `today` ("YYYY-MM-DD") or `now` (Date | ISO string | ms) so tests are deterministic.

export const LIMITS = { title: 140, name: 80, text: 4000, reframe: 1000, short: 80, tag: 40, tags: 20, item: 200, items: 20, castIds: 50, id: 100 };

/** Groups of kinds, in picker order. */
export const KIND_GROUPS = [
  { id: "happened", label: "Happened" },
  { id: "mind", label: "Mind" },
  { id: "choices", label: "Choices" },
];

/** Kinds of entry, in picker order, each with its group. */
export const KINDS = [
  { id: "event", group: "happened", label: "Event", emoji: "📍", hint: "Something that happened." },
  { id: "win", group: "happened", label: "Win", emoji: "🏆", hint: "Something went right." },
  { id: "setback", group: "happened", label: "Bad day", emoji: "🌧️", hint: "Something went wrong, or got worse." },
  { id: "oops", group: "happened", label: "Oops", emoji: "🤦", hint: "A dumb moment. Laugh, learn, move on." },
  { id: "fight", group: "happened", label: "Fight", emoji: "⚡", hint: "A clash with someone." },
  { id: "change", group: "happened", label: "Change", emoji: "🔁", hint: "Moved, new job, started or ended something." },
  { id: "thought", group: "mind", label: "Thought", emoji: "💭", hint: "Something on your mind." },
  { id: "question", group: "mind", label: "Weird question", emoji: "❓", hint: "Ask it now. Answer it whenever." },
  { id: "curiosity", group: "mind", label: "Curious find", emoji: "🔍", hint: "A rabbit hole, a fact, something you learned." },
  { id: "pattern", group: "mind", label: "Pattern", emoji: "🔄", hint: "Something you keep noticing in your life." },
  { id: "meta", group: "mind", label: "Meta", emoji: "🪞", hint: "Thinking about your thinking." },
  { id: "decision", group: "choices", label: "Decision", emoji: "🔀", hint: "A choice. Weigh it, then see how it went." },
  { id: "note", group: "choices", label: "Note", emoji: "📝", hint: "Anything else." },
];

/** Life areas an entry can belong to. */
export const AREAS = [
  { id: "people", label: "People", emoji: "👥" },
  { id: "family", label: "Family", emoji: "🏡" },
  { id: "love", label: "Love", emoji: "❤️" },
  { id: "home", label: "Home", emoji: "🏠" },
  { id: "work", label: "Work", emoji: "💼" },
  { id: "money", label: "Money", emoji: "💰" },
  { id: "health", label: "Health", emoji: "🩺" },
  { id: "pets", label: "Pets", emoji: "🐾" },
  { id: "growth", label: "Growth", emoji: "🌱" },
  { id: "fun", label: "Fun", emoji: "🎉" },
  { id: "admin", label: "Admin", emoji: "🗂️" },
];

/** Types of cast member (people and things), with a plural group heading and relation suggestions. */
export const CAST_TYPES = [
  { id: "person", label: "Person", group: "People", emoji: "🧑",
    relations: ["friend", "family", "partner", "ex", "neighbour", "colleague", "boss", "landlord"] },
  { id: "pet", label: "Pet", group: "Pets", emoji: "🐾", relations: ["our cat", "our dog", "family pet"] },
  { id: "job", label: "Job", group: "Jobs", emoji: "💼", relations: ["full-time", "part-time", "freelance", "side project"] },
  { id: "place", label: "Place", group: "Places", emoji: "📍", relations: ["home", "old home", "office", "city"] },
  { id: "group", label: "Group", group: "Groups", emoji: "👥", relations: ["friends", "team", "club", "family group"] },
  { id: "interest", label: "Interest", group: "Interests", emoji: "🎯", relations: ["hobby", "topic", "obsession", "skill"] },
  { id: "other", label: "Other", group: "Other", emoji: "✨", relations: [] },
];

/** Review results: how a thing went. */
export const RESULTS = [
  { id: "better", label: "Better than expected", emoji: "🌟" },
  { id: "as-expected", label: "As expected", emoji: "👍" },
  { id: "mixed", label: "Mixed", emoji: "🤷" },
  { id: "worse", label: "Worse than expected", emoji: "👎" },
];

/** Feelings scale, -2 (awful) to 2 (great). */
export const FEELS = [
  { value: -2, emoji: "😣", label: "Awful" },
  { value: -1, emoji: "🙁", label: "Bad" },
  { value: 0, emoji: "😐", label: "Okay" },
  { value: 1, emoji: "🙂", label: "Good" },
  { value: 2, emoji: "😄", label: "Great" },
];

/** Lesson-deck intervals in days, by recall box 0..5. */
export const RECALL_DAYS = [1, 3, 7, 21, 60, 180];

export const THEMES = ["system", "light", "dark"];
const SIZES = ["major", "minor"];
const AGAIN = ["yes", "no", "maybe"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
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
function validIso(v) {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null;
}
const validId = (v) => (typeof v === "string" && v.trim() && v.length <= LIMITS.id ? v.trim() : null);
const oneOf = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);
const bool = (v) => v === true || v === "true" || v === 1 || v === "1" || v === "on";
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** -2..2 integer, or null (accepts numeric strings like "-1"). */
function feelOf(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "string" ? Number(v.trim()) : v;
  return Number.isInteger(n) && n >= -2 && n <= 2 ? n : null;
}
/** Unique, trimmed, non-empty strings from an array (or a comma-separated string). */
function list(v, max, itemMax) {
  const raw = typeof v === "string" ? v.split(",") : Array.isArray(v) ? v : [];
  const out = [], seen = new Set();
  for (const item of raw) {
    const t = text(typeof item === "string" ? item.replace(/^#+/, "") : "", itemMax);
    const k = t.toLowerCase();
    if (t && !seen.has(k)) { seen.add(k); out.push(t); }
    if (out.length >= max) break;
  }
  return out;
}

// ---------- dates and ids ----------

/** Local calendar date as "YYYY-MM-DD" (of `now`, default the current time). */
export function today(now) {
  const d = toDate(now);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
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

/** "December 2026" for "2026-12" (fixed English names, so output never depends on the device locale). */
export function monthLabel(month) {
  const [y, m] = String(month).split("-").map(Number);
  return MONTHS[m - 1] ? `${MONTHS[m - 1]} ${y}` : String(month);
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
  };
}

/** A clean entry with defaults filled; throws Error("title") if the title is empty. */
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
    castIds: list(r.castIds, LIMITS.castIds, LIMITS.id),
    body: text(r.body),
    tags: list(r.tags, LIMITS.tags, LIMITS.tag),
  };
  if (kind === "decision") {
    const d = isObj(r.decision) ? r.decision : {};
    e.decision = { options: text(d.options), chose: text(d.chose), why: text(d.why), expect: text(d.expect), reviewBy: validDate(d.reviewBy) };
  }
  if (kind === "fight") {
    const f = isObj(r.fight) ? r.fight : {};
    e.fight = { about: text(f.about), myPart: text(f.myPart), resolved: bool(f.resolved), howResolved: text(f.howResolved) };
  }
  if (isObj(r.review)) e.review = normalizeReview(r.review, now);
  e.createdAt = validIso(r.createdAt) || iso;
  e.updatedAt = iso;
  return e;
}

/** A clean cast member; throws Error("name") if the name is empty. Unknown type becomes "other". */
export function normalizeCast(raw, now) {
  const r = isObj(raw) ? raw : {};
  const name = text(r.name, LIMITS.name);
  if (!name) throw new Error("name");
  const iso = toDate(now).toISOString();
  return {
    id: validId(r.id) || newId(),
    name,
    type: oneOf(r.type, TYPE_IDS, "other"),
    relation: text(r.relation, LIMITS.short),
    since: validDate(r.since),
    until: validDate(r.until),
    note: text(r.note),
    archived: bool(r.archived),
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

/** A new array: newest date first, then newest createdAt. */
export function sortEntries(entries) {
  return [...(entries || [])].sort(byDateDesc);
}

/** Decisions with reviewBy <= today and no review yet, oldest reviewBy first. */
export function dueReviews(entries, today) {
  return (entries || [])
    .filter((e) => e.kind === "decision" && !e.review && e.decision && e.decision.reviewBy && e.decision.reviewBy <= today)
    .sort((a, b) => a.decision.reviewBy.localeCompare(b.decision.reviewBy) || a.date.localeCompare(b.date));
}

/** All searchable text of an entry, lower-cased. */
function haystack(e) {
  const parts = [e.title, e.body, ...(e.tags || [])];
  if (e.decision) parts.push(e.decision.options, e.decision.chose, e.decision.why, e.decision.expect);
  if (e.fight) parts.push(e.fight.about, e.fight.myPart, e.fight.howResolved);
  if (e.review) parts.push(e.review.what, e.review.lesson);
  return parts.filter((p) => typeof p === "string").join("\n").toLocaleLowerCase();
}

/** Entries matching every given filter (empty or "all" means no filter); q is case-insensitive and every word must match. */
export function filterEntries(entries, { q, kind, area, castId, size } = {}) {
  const on = (v) => v !== undefined && v !== null && v !== "" && v !== "all";
  const words = typeof q === "string" ? q.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean) : [];
  return (entries || []).filter((e) => {
    if (on(kind) && e.kind !== kind) return false;
    if (on(area) && e.area !== area) return false;
    if (on(size) && e.size !== size) return false;
    if (on(castId) && !(e.castIds || []).includes(castId)) return false;
    if (words.length) { const h = haystack(e); return words.every((w) => h.includes(w)); }
    return true;
  });
}

/** Entries sorted newest first and grouped by month: [{month: "YYYY-MM", label: "December 2026", entries}]. */
export function groupByMonth(entries) {
  const groups = [];
  for (const e of sortEntries(entries)) {
    const month = e.date.slice(0, 7);
    const last = groups[groups.length - 1];
    if (last && last.month === month) last.entries.push(e);
    else groups.push({ month, label: monthLabel(month), entries: [e] });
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

/** Everything the Patterns screen shows, computed from all entries and cast. Entries dated after `today` are ignored for feelByMonth. */
export function insights(entries, cast, today) {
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
    .map((month) => ({ month, label: monthLabel(month), avg: avg1(feels.get(month)), n: feels.get(month).length }));

  const names = new Map((cast || []).map((c) => [c.id, c.name]));
  const fights = new Map();
  for (const e of all) {
    if (e.kind !== "fight") continue;
    for (const castId of new Set(e.castIds || [])) {
      if (!names.has(castId)) continue;
      const f = fights.get(castId) || { castId, name: names.get(castId), count: 0, unresolved: 0 };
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
    },
    feelByMonth,
    fightsByCast,
    chapters,
    lessons,
    areaCounts,
  };
}

// ---------- backup ----------

/** Rows from `incoming` that are new or have a later updatedAt than the matching row in `existing` (for merge imports). */
export function newerRows(existing, incoming) {
  const have = new Map((existing || []).map((r) => [r.id, r.updatedAt || ""]));
  return (incoming || []).filter((r) => !have.has(r.id) || (r.updatedAt || "") > have.get(r.id));
}

/**
 * Validate a backup file object. Throws Error("not-kissa") unless app === "kissa", Error("newer-schema") if the
 * schema is from a newer app. Every row goes through normalize*; unusable rows are skipped and counted; a valid
 * updatedAt from the file is kept. Duplicate ids: the last one wins.
 */
export function parseBackup(obj, now) {
  if (!isObj(obj) || obj.app !== "kissa") throw new Error("not-kissa");
  if (typeof obj.schema === "number" && obj.schema > 1) throw new Error("newer-schema");
  let skipped = 0;
  const rows = (arr, fn) => {
    const out = new Map();
    for (const raw of Array.isArray(arr) ? arr : []) {
      try {
        const row = fn(raw, now);
        if (isObj(raw) && validIso(raw.updatedAt)) row.updatedAt = raw.updatedAt;
        out.set(row.id, row);
      } catch { skipped++; }
    }
    return [...out.values()];
  };
  const settings = [];
  for (const raw of Array.isArray(obj.settings) ? obj.settings : []) {
    const s = normalizeSetting(raw);
    if (s) settings.push(s); else skipped++;
  }
  return { entries: rows(obj.entries, normalizeEntry), cast: rows(obj.cast, normalizeCast), settings, skipped };
}

// ---------- storage errors ----------

export const MESSAGES = {
  quota: "Phone storage is full.",
  noDb: "This browser can't save data here. Private browsing may be on.",
  blocked: "Kissa is open in another tab. Close it and try again.",
  notKissa: "That file isn't a Kissa backup.",
  newerSchema: "That backup is from a newer Kissa. Update the app first.",
  save: "Couldn't save on this device.",
  read: "Couldn't read your data on this device.",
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
  if (err && err.name === "InvalidStateError") return MESSAGES.noDb;
  return fallback;
}
