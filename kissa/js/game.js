// Kissa: the game layer. Pure and derived: everything is computed from entries/cast each time, never stored.
// Deterministic given `today` ("YYYY-MM-DD"); "random" daily picks are seeded from the date string.
// Nothing here punishes absence: no streaks, no decay, no "lost" anything.

import { KINDS, today as dayOf, addDays, daysBetween } from "./model.js";
import { PROMPTS } from "./prompts.js";

export const DAILY_CAP = 150;   // entry XP per calendar day (anti-spam); review/answer XP is not capped
export const QUEST_XP = 15;
export const WELCOME_XP = 10;   // once the first entry exists (endowed progress)

// ---------- seeded picks ----------

/** A 32-bit hash of a string (FNV-1a). */
function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
/** A seeded random generator returning 0..1 (mulberry32). */
function rng(seedStr) {
  let a = hash(seedStr);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** `k` distinct items from `arr`, chosen by a generator seeded with `seed`. */
function pick(arr, k, seed) {
  const r = rng(seed), a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, k);
}

// ---------- helpers ----------

const len = (s) => (typeof s === "string" ? Array.from(s).length : 0);
const hasLesson = (e) => !!(e.review && e.review.lesson);
const isAnswered = (e) => !!(e.answer && e.answer.text);
const recalls = (e) => (e.recall && Number.isInteger(e.recall.n) && e.recall.n > 0 ? e.recall.n : 0);
/** Local day an ISO timestamp falls on, or null. */
const day = (iso) => (typeof iso === "string" && iso ? dayOf(iso) : null);

/** The Monday ("YYYY-MM-DD") of the ISO week holding `date`. */
export function weekStart(date) {
  const [y, m, d] = date.split("-").map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // Mon 0 … Sun 6
  return addDays(date, -dow);
}

// ---------- XP ----------

/** XP that counts toward the daily cap: writing the entry itself (plus reframe). */
function entryXp(e) {
  let xp = 10;
  if (e.size === "major") xp += 10;
  if (len(e.body) >= 60) xp += 5;
  if ((e.castIds || []).length >= 1) xp += 2;
  if ((e.pros || []).length + (e.cons || []).length >= 3) xp += 5;
  if (e.reframe) xp += 5;
  return xp;
}
/** XP for closing loops (never capped): reviews, lessons, answers and the honesty bonus. */
function loopXp(e) {
  let xp = 0;
  if (e.review) xp += 20;
  if (hasLesson(e)) xp += 10;
  if (isAnswered(e)) xp += 15;
  if ((e.kind === "oops" || e.kind === "setback") && hasLesson(e)) xp += 10;
  return xp;
}

/** All XP one entry earns (writing + closing loops + 5 per lesson recall). */
export function xpFor(entry) {
  return entryXp(entry) + loopXp(entry) + 5 * recalls(entry);
}

/** Total XP: entry and recall XP capped at 150 per calendar day, loop XP uncapped, plus quest XP and a welcome bonus. */
export function totalXp(entries) {
  const all = entries || [];
  if (!all.length) return 0;
  const perDay = new Map();
  const add = (d, xp) => { if (d) perDay.set(d, (perDay.get(d) || 0) + xp); };
  let total = WELCOME_XP;
  for (const e of all) {
    add(day(e.createdAt) || e.date, entryXp(e));
    if (recalls(e)) add(day(e.recall.at) || day(e.createdAt) || e.date, 5 * recalls(e));
    total += loopXp(e);
  }
  for (const xp of perDay.values()) total += Math.min(DAILY_CAP, xp);
  const idx = dayIndex(all);
  for (const d of idx.keys()) total += questsFrom(idx, d).filter((q) => q.done).length * QUEST_XP;
  return total;
}

const TITLES = ["Blank Page", "First Line", "Scribbler", "Diarist", "Storyteller", "Chronicler", "Observer", "Philosopher", "Sage"];
/** XP needed to go from level n to n+1. */
export const need = (n) => 40 + 30 * (n - 1);
/** The title for a level (10+ is "Legend of your own life" with the level number). */
export function titleFor(n) {
  return n <= TITLES.length ? TITLES[n - 1] : `Legend of your own life (level ${n})`;
}

/** Level from total XP: {level, title, xpInto, xpNeeded, progress 0..1, toNext}. */
export function level(xp) {
  let rem = Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0, n = 1;
  while (rem >= need(n)) { rem -= need(n); n++; }
  const xpNeeded = need(n);
  return { level: n, title: titleFor(n), xpInto: rem, xpNeeded, progress: rem / xpNeeded, toNext: xpNeeded - rem };
}

// ---------- character sheet ----------

/** The six stats, in display order. */
export const STATS = [
  { id: "wisdom", label: "Wisdom", emoji: "🦉" },
  { id: "curiosity", label: "Curiosity", emoji: "🔍" },
  { id: "courage", label: "Courage", emoji: "🦁" },
  { id: "bonds", label: "Bonds", emoji: "🤝" },
  { id: "resilience", label: "Resilience", emoji: "🌱" },
  { id: "awareness", label: "Self-awareness", emoji: "🪞" },
];

/** Stat bars 0..100 from points: round((1 - e^(-points/40)) * 100). */
export function stats(entries, cast) {
  const all = entries || [];
  const types = new Map((cast || []).map((c) => [c.id, c.type]));
  const linkedTo = (e, ...ts) => (e.castIds || []).some((id) => ts.includes(types.get(id)));
  const n = (fn) => all.filter(fn).length;
  const k = (kind) => n((e) => e.kind === kind);
  const resolved = n((e) => e.kind === "fight" && e.fight && e.fight.resolved);
  const points = {
    wisdom: 3 * n(hasLesson) + 2 * n((e) => e.review) + 2 * k("pattern") + all.reduce((s, e) => s + recalls(e), 0),
    curiosity: 2 * k("question") + 2 * k("curiosity") + n((e) => linkedTo(e, "interest")) + n(isAnswered),
    courage: 2 * k("decision") + 2 * k("change") + 2 * n((e) => e.size === "major"),
    bonds: n((e) => linkedTo(e, "person", "pet")) + 3 * resolved,
    resilience: 2 * k("setback") + 2 * k("oops") + 2 * resolved + 3 * n((e) => e.review && e.review.result === "worse") + 2 * n((e) => e.reframe),
    awareness: 2 * k("meta") + 2 * k("pattern") + n((e) => typeof e.feel === "number"),
  };
  return STATS.map((s) => ({ ...s, value: Math.round((1 - Math.exp(-points[s.id] / 40)) * 100) }));
}

const ARCHETYPES = {
  "wisdom+curiosity": "Curious Philosopher", "wisdom+courage": "Brave Sage", "wisdom+bonds": "Wise Friend",
  "wisdom+resilience": "Weathered Sage", "wisdom+awareness": "Quiet Philosopher", "curiosity+courage": "Bold Explorer",
  "curiosity+bonds": "Social Explorer", "curiosity+resilience": "Stubborn Explorer", "curiosity+awareness": "Inner Explorer",
  "courage+bonds": "Brave Heart", "courage+resilience": "Steady Warrior", "courage+awareness": "Clear-Eyed Pioneer",
  "bonds+resilience": "Loyal Anchor", "bonds+awareness": "Gentle Mirror", "resilience+awareness": "Rising Phoenix",
};
/** An identity title from the top two stats ("Open Book" before any stat has points). */
export function archetype(statList) {
  const order = STATS.map((s) => s.id);
  const top = [...(statList || [])].filter((s) => s.value > 0).sort((a, b) => b.value - a.value || order.indexOf(a.id) - order.indexOf(b.id));
  if (!top.length) return "Open Book";
  if (top.length === 1) top.push(STATS.find((s) => s.id !== top[0].id && order.indexOf(s.id) >= 0 && s.id === (top[0].id === "wisdom" ? "curiosity" : "wisdom")));
  const key = [top[0].id, top[1].id].sort((a, b) => order.indexOf(a) - order.indexOf(b)).join("+");
  return ARCHETYPES[key];
}

// ---------- badges ----------

/** {have, need, at}: `at` is the time the need-th event happened (times are ISO strings). */
function nth(times, needN) {
  const t = times.filter(Boolean).sort();
  return { have: t.length, need: needN, at: t.length >= needN ? t[needN - 1] : null };
}

const BADGES = [
  { id: "first-page", emoji: "📖", name: "First Page", hint: "Write your first entry.", check: (c) => nth(c.entries.map((e) => e.createdAt), 1) },
  { id: "full-deck", emoji: "🃏", name: "Full Deck", hint: "Use all 13 kinds of entry.", check: (c) => {
    const first = new Map();
    for (const e of c.entries) if (!first.has(e.kind) || e.createdAt < first.get(e.kind)) first.set(e.kind, e.createdAt);
    return nth(KINDS.map((k) => first.get(k.id)), KINDS.length);
  } },
  { id: "loop-closer", emoji: "🔒", name: "Loop Closer", hint: "Say how something went.", check: (c) => nth(c.entries.map((e) => e.review && e.review.at), 1) },
  { id: "oracle", emoji: "🔮", name: "Oracle", hint: "5 things went better than expected.", check: (c) => nth(c.entries.map((e) => e.review && e.review.result === "better" && e.review.at), 5) },
  { id: "honest-ledger", emoji: "📒", name: "Honest Ledger", hint: "Something went worse, and you wrote the lesson.", check: (c) => nth(c.entries.map((e) => e.review && e.review.result === "worse" && hasLesson(e) && e.review.at), 1) },
  { id: "fool-of-the-week", emoji: "🤡", name: "Fool of the Week", hint: "Log your first oops.", check: (c) => nth(c.kind("oops"), 1) },
  { id: "peacemaker", emoji: "🕊️", name: "Peacemaker", hint: "Sort out 3 fights.", check: (c) => nth(c.entries.map((e) => e.kind === "fight" && e.fight && e.fight.resolved && e.updatedAt), 3) },
  { id: "rabbit-hole", emoji: "🐇", name: "Rabbit Hole", hint: "5 curious finds on one interest.", check: (c) => {
    const per = new Map();
    for (const e of c.entries) {
      if (e.kind !== "curiosity") continue;
      for (const id of new Set(e.castIds || [])) if (c.types.get(id) === "interest") per.set(id, [...(per.get(id) || []), e.createdAt]);
    }
    const results = [...per.values()].map((t) => nth(t, 5));
    const at = results.map((r) => r.at).filter(Boolean).sort()[0] || null;
    return { have: Math.max(0, ...results.map((r) => r.have)), need: 5, at };
  } },
  { id: "big-questions", emoji: "❓", name: "Big Questions", hint: "Ask 10 weird questions.", check: (c) => nth(c.kind("question"), 10) },
  { id: "answer-seeker", emoji: "💡", name: "Answer Seeker", hint: "Answer 5 of your questions.", check: (c) => nth(c.entries.map((e) => isAnswered(e) && e.answer.at), 5) },
  { id: "pattern-spotter", emoji: "🔄", name: "Pattern Spotter", hint: "Name 3 patterns.", check: (c) => nth(c.kind("pattern"), 3) },
  { id: "mirror", emoji: "🪞", name: "Mirror", hint: "Write 5 meta entries.", check: (c) => nth(c.kind("meta"), 5) },
  { id: "cartographer", emoji: "🗺️", name: "Cartographer", hint: "Add 10 people or things.", check: (c) => nth(c.cast.map((x) => x.createdAt), 10) },
  { id: "pet-person", emoji: "🐾", name: "Pet Person", hint: "5 entries with a pet.", check: (c) => nth(c.entries.map((e) => (e.castIds || []).some((id) => c.types.get(id) === "pet") && e.createdAt), 5) },
  { id: "time-traveller", emoji: "⏳", name: "Time Traveller", hint: "Write about something from a year or more ago.", check: (c) => nth(c.entries.map((e) => e.createdAt && daysBetween(e.date, day(e.createdAt)) >= 365 && e.createdAt), 1) },
  { id: "chapter-book", emoji: "📚", name: "Chapter Book", hint: "Mark 10 entries as major.", check: (c) => nth(c.entries.map((e) => e.size === "major" && e.createdAt), 10) },
  { id: "century", emoji: "💯", name: "Century", hint: "Write 100 entries.", check: (c) => nth(c.entries.map((e) => e.createdAt), 100) },
  { id: "weigher", emoji: "⚖️", name: "Weigher", hint: "A decision with 3 pros and 3 cons.", check: (c) => nth(c.entries.map((e) => e.kind === "decision" && (e.pros || []).length >= 3 && (e.cons || []).length >= 3 && e.updatedAt), 1) },
  { id: "silver-lining", emoji: "🌤️", name: "Silver Lining", hint: "Find the lesson in a bad day.", check: (c) => nth(c.entries.map((e) => e.kind === "setback" && hasLesson(e) && e.review.at), 1) },
  { id: "regular", emoji: "📅", name: "Regular", hint: "Write in 4 different weeks.", check: (c) => {
    const first = new Map();
    for (const e of c.entries) {
      const d = day(e.createdAt);
      if (!d) continue;
      const w = weekStart(d);
      if (!first.has(w) || e.createdAt < first.get(w)) first.set(w, e.createdAt);
    }
    return nth([...first.values()], 4);
  } },
  { id: "deep-thinker", emoji: "💭", name: "Deep Thinker", hint: "Write 10 thoughts.", check: (c) => nth(c.kind("thought"), 10) },
  { id: "win-collector", emoji: "🏆", name: "Win Collector", hint: "Log 5 wins.", check: (c) => nth(c.kind("win"), 5) },
  { id: "crossroads", emoji: "🔀", name: "Crossroads", hint: "Write down 5 decisions.", check: (c) => nth(c.kind("decision"), 5) },
  { id: "student-of-life", emoji: "🎓", name: "Student of Life", hint: "Write 10 lessons.", check: (c) => nth(c.entries.map((e) => hasLesson(e) && e.review.at), 10) },
  { id: "remembered", emoji: "🧠", name: "Remembered", hint: "Revisit your lessons 10 times.", check: (c) => {
    const times = [];
    for (const e of c.entries) for (let i = 0; i < Math.min(recalls(e), 10); i++) times.push(e.recall.at || e.createdAt);
    return nth(times, 10);
  } },
];

/** The badge definitions (id, emoji, name, hint), in sticker-book order. */
export const BADGE_LIST = BADGES.map(({ id, emoji, name, hint }) => ({ id, emoji, name, hint }));

/** Every badge with earned, earnedAt (ISO|null) and progress 0..1. `today` is accepted for symmetry; badges never expire. */
export function badges(entries, cast, today) { // eslint-disable-line no-unused-vars
  const all = entries || [];
  const c = {
    entries: all,
    cast: cast || [],
    types: new Map((cast || []).map((x) => [x.id, x.type])),
    kind: (k) => all.map((e) => e.kind === k && e.createdAt),
  };
  return BADGES.map(({ id, emoji, name, hint, check }) => {
    const r = check(c);
    const earned = r.have >= r.need;
    return { id, emoji, name, hint, earned, earnedAt: earned ? r.at : null, progress: Math.min(1, r.have / r.need) };
  });
}

// ---------- weeks, quests, memories ----------

/** Entries written (createdAt) in each of the last 12 ISO weeks (Monday start), oldest first. Empty weeks have count 0. */
export function weeks(entries, today) {
  const last = weekStart(today);
  const out = [];
  for (let i = 11; i >= 0; i--) out.push({ weekStart: addDays(last, -7 * i), count: 0 });
  const at = new Map(out.map((w, i) => [w.weekStart, i]));
  for (const e of entries || []) {
    const d = day(e.createdAt) || e.date;
    const i = at.get(weekStart(d));
    if (i !== undefined) out[i].count++;
  }
  return out;
}

/** Activity per local day: {created, touched, reviewed, answered, recalled} entry lists. */
function dayIndex(entries) {
  const idx = new Map();
  const at = (d) => {
    if (!idx.has(d)) idx.set(d, { created: [], touched: [], reviewed: [], answered: [], recalled: [] });
    return idx.get(d);
  };
  for (const e of entries || []) {
    const c = day(e.createdAt), u = day(e.updatedAt);
    if (c) { at(c).created.push(e); at(c).touched.push(e); }
    if (u && u !== c) at(u).touched.push(e);
    if (e.review && day(e.review.at)) at(day(e.review.at)).reviewed.push(e);
    if (isAnswered(e) && day(e.answer.at)) at(day(e.answer.at)).answered.push(e);
    if (recalls(e) && day(e.recall.at)) at(day(e.recall.at)).recalled.push(e);
  }
  return idx;
}

const made = (kind) => (c) => c.created.some((e) => e.kind === kind);
/** The quest pool: done is derived from that day's activity. */
const QUESTS = [
  { id: "weird-question", text: "Ask one weird question", kind: "question", done: made("question") },
  { id: "close-loop", text: "Close one open loop", done: (c) => c.reviewed.length > 0 || c.answered.length > 0 || c.touched.some((e) => e.kind === "fight" && e.fight && e.fight.resolved) },
  { id: "small-win", text: "Log a small win", kind: "win", done: made("win") },
  { id: "name-pattern", text: "Name a pattern", kind: "pattern", done: made("pattern") },
  { id: "pros-cons", text: "Add pros and cons to a choice", kind: "decision", done: (c) => c.touched.some((e) => (e.pros || []).length > 0 && (e.cons || []).length > 0) },
  { id: "cast-entry", text: "Write about someone in your cast", done: (c) => c.created.some((e) => (e.castIds || []).length > 0) },
  { id: "oops-lesson", text: "Log a dumb moment and the lesson", kind: "oops", done: (c) => c.touched.some((e) => e.kind === "oops" && (hasLesson(e) || e.body || e.reframe)) },
  { id: "learned", text: "Write down something you learned", kind: "curiosity", done: made("curiosity") },
  { id: "thought", text: "Get one thought out of your head", kind: "thought", done: made("thought") },
  { id: "meta", text: "Notice how you've been thinking", kind: "meta", done: made("meta") },
  { id: "feel", text: "Note how a moment felt", done: (c) => c.created.some((e) => typeof e.feel === "number") },
  { id: "weigh-choice", text: "Write down a choice you're weighing", kind: "decision", done: made("decision") },
  { id: "longer-page", text: "Write a few sentences about your day", done: (c) => c.touched.some((e) => len(e.body) >= 60) },
  { id: "bad-day", text: "Be honest about something hard", kind: "setback", done: made("setback") },
  { id: "big-moment", text: "Mark a big moment as major", done: (c) => c.touched.some((e) => e.size === "major") },
  { id: "change", text: "Record something that changed", kind: "change", done: made("change") },
  { id: "answer", text: "Answer one of your old questions", done: (c) => c.answered.length > 0 },
  { id: "look-back", text: "Look back on a decision", done: (c) => c.reviewed.length > 0 },
  { id: "area", text: "Give an entry an area of life", done: (c) => c.touched.some((e) => e.area) },
  { id: "old-memory", text: "Write about a memory from years ago", done: (c, d) => c.created.some((e) => daysBetween(e.date, d) >= 365) },
  { id: "reframe", text: "Find another way to see a bad moment", done: (c) => c.touched.some((e) => e.reframe) },
  { id: "revisit", text: "Revisit one of your lessons", done: (c) => c.recalled.length > 0 },
];
const EMPTY_DAY = { created: [], touched: [], reviewed: [], answered: [], recalled: [] };

/** The 3 quests for day `d` from a prebuilt day index. */
function questsFrom(idx, d) {
  const c = idx.get(d) || EMPTY_DAY;
  return pick(QUESTS, 3, `${d}:quests`).map((q) => {
    const out = { id: q.id, text: q.text, done: !!q.done(c, d), xp: QUEST_XP };
    if (q.kind) out.kind = q.kind;
    return out;
  });
}

/** Today's 3 quests (same all day, chosen from the date), each {id, text, kind?, done, xp}. */
export function quests(entries, today) {
  return questsFrom(dayIndex(entries), today);
}

const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
/** Entries from the same MM-DD in earlier years, newest first. On 28 Feb of a non-leap year, 29 Feb entries count too. */
export function onThisDay(entries, today) {
  const year = today.slice(0, 4), md = today.slice(5);
  const days = [md];
  if (md === "02-28" && !isLeap(Number(year))) days.push("02-29");
  return (entries || []).filter((e) => e.date.slice(0, 4) < year && days.includes(e.date.slice(5)))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || "").localeCompare(a.createdAt || ""));
}

/** One entry at least 30 days old, picked from the date (stable all day); prefers ones without a review or answer. Null if none. */
export function resurface(entries, today) {
  const cutoff = addDays(today, -30);
  const old = (entries || []).filter((e) => e.date <= cutoff);
  const open = old.filter((e) => !e.review && !isAnswered(e));
  const pool = (open.length ? open : old).slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (!pool.length) return null;
  return pool[Math.floor(rng(`${today}:resurface`)() * pool.length)];
}

/** The prompt of the day {text, kind}, the same all day. */
export function promptOfDay(today) {
  const p = PROMPTS[Math.floor(rng(`${today}:prompt`)() * PROMPTS.length)];
  return { text: p.text, kind: p.kind };
}
