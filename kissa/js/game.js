// Kissa: the game layer. Pure and derived: everything is computed from entries/cast each time, never stored.
// Deterministic given `today` ("YYYY-MM-DD"); "random" daily picks are seeded from the date string.
// Nothing here punishes absence: no streaks, no decay, no "lost" anything.

import { KINDS, today as dayOf, addDays, daysBetween, seededRandom, openLoops } from "./model.js";
import { t, promptList } from "./i18n.js";

export const DAILY_CAP = 150;   // entry XP per calendar day (anti-spam); review/answer XP is not capped
export const QUEST_XP = 15;
export const WELCOME_XP = 10;   // once the first entry exists (endowed progress)

// ---------- seeded picks ----------

/** `k` distinct items from `arr`, chosen by a generator seeded with `seed`. */
function pick(arr, k, seed) {
  const r = seededRandom(seed), a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, k);
}

// ---------- helpers ----------

export const PATH_XP = 10;      // "You chose a path"
/** Planned and skipped pages are not things that happened: no ink, no stats. */
const happened = (e) => !e.status || e.status === "happened";
const len = (s) => (typeof s === "string" ? Array.from(s).length : 0);
const hasLesson = (e) => !!(e.review && e.review.lesson);
const isAnswered = (e) => !!(e.answer && e.answer.text);
const recalls = (e) => (e.recall && Number.isInteger(e.recall.n) && e.recall.n > 0 ? e.recall.n : 0);
/** Map of cast id → type. */
const typesOf = (cast) => new Map((cast || []).map((c) => [c.id, c.type]));
/** Local day an ISO timestamp falls on, or null. */
const day = (iso) => (typeof iso === "string" && iso ? dayOf(iso) : null);

/** First day ("YYYY-MM-DD") of the week holding `date`; firstDay as in Intl weekInfo (1 = Monday, the default … 7 = Sunday). */
export function weekStart(date, firstDay = 1) {
  const [y, m, d] = date.split("-").map(Number);
  const back = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() - (firstDay % 7) + 7) % 7;
  return addDays(date, -back);
}

// ---------- XP ----------

/** XP that counts toward the daily cap: writing the entry itself (plus reframe). */
function entryXp(e) {
  if (!happened(e)) return 0;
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
  if (!happened(e)) return 0;
  let xp = 0;
  if (e.paths && e.paths.chosenId) xp += PATH_XP;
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

/**
 * Total XP: entry and recall XP capped at 150 per calendar day (day written; recalls on the day the entry was last
 * saved), loop XP uncapped, plus quest XP for every day with activity and a one-time welcome bonus once an entry exists.
 * `cast` is optional (only the "Link a find to an interest" quest needs it).
 */
export function totalXp(entries, cast) {
  const all = entries || [];
  if (!all.length) return 0;
  const perDay = new Map();
  const add = (d, xp) => { if (d) perDay.set(d, (perDay.get(d) || 0) + xp); };
  let total = WELCOME_XP;
  for (const e of all) {
    add(day(e.createdAt) || e.date, entryXp(e));
    if (recalls(e)) add(day(e.updatedAt) || day(e.createdAt) || e.date, 5 * recalls(e)); // recall has no time of its own
    total += loopXp(e);
  }
  for (const xp of perDay.values()) total += Math.min(DAILY_CAP, xp);
  const idx = dayIndex(all), types = typesOf(cast);
  for (const d of idx.keys()) total += questsFrom(idx, d, types, hookTargets(all, d, cast)).filter((q) => q.done).length * QUEST_XP;
  return total;
}

const TITLE_COUNT = 9;
/** XP needed to go from level n to n+1. */
export const need = (n) => 40 + 30 * (n - 1);
/** The title for a level (10 and up: "Legend of your own life"; the UI shows the number next to it). */
export function titleFor(n) {
  return n <= TITLE_COUNT ? t(`title.${Math.max(1, n)}`) : t("title.legend");
}

/** Level from total XP: {level, title, xpInto, xpNeeded, progress 0..1, toNext, nextTitle}. */
export function level(xp) {
  let rem = Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0, n = 1;
  while (rem >= need(n)) { rem -= need(n); n++; }
  const xpNeeded = need(n);
  return { level: n, title: titleFor(n), xpInto: rem, xpNeeded, progress: rem / xpNeeded, toNext: xpNeeded - rem, nextTitle: titleFor(n + 1) };
}

// ---------- character sheet ----------

/** The six stats, in display order. */
export const STATS = [["wisdom", "🦉"], ["curiosity", "🔍"], ["courage", "🦁"], ["bonds", "🤝"], ["resilience", "🌱"], ["awareness", "🪞"]].map(([id, emoji]) => {
  const st = { id, emoji };
  for (const f of ["label", "hint"]) Object.defineProperty(st, f, { get: () => t(`stat.${id}.${f}`), enumerable: true });
  return st;
});

/** Stat bars 0..100 from points: round((1 - e^(-points/40)) * 100). */
export function stats(entries, cast) {
  const all = (entries || []).filter(happened);
  const types = typesOf(cast);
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
  // Explicit trait points from chosen roads and epilogues, on top of the derived ones (never below 0).
  for (const e of all) {
    for (const [k, v] of Object.entries(e.traits || {})) { const id = k === "selfAwareness" ? "awareness" : k; if (id in points && Number.isFinite(v)) points[id] += v; }
  }
  return STATS.map((s) => ({ ...s, value: Math.max(0, Math.min(100, Math.round((1 - Math.exp(-points[s.id] / 40)) * 100))) }));
}

export const EMPTY_ARCHETYPE = "A story just starting"; // English; archetype() returns the active language's line
/** An identity title from the top two stats (ties break by STATS order); EMPTY_ARCHETYPE while every stat is 0. */
export function archetype(statList) {
  const order = STATS.map((s) => s.id);
  const top = [...(statList || [])].filter((s) => order.includes(s.id))
    .sort((a, b) => b.value - a.value || order.indexOf(a.id) - order.indexOf(b.id));
  if (top.length < 2 || !(top[0].value > 0)) return t("arch.empty");
  const key = [top[0].id, top[1].id].sort((a, b) => order.indexOf(a) - order.indexOf(b)).join("+");
  return t(`arch.${key.replace("+", "_")}`);
}

// ---------- badges ----------

/** {have, need, at}: `at` is the time the need-th event happened (times are ISO strings). */
function nth(times, needN) {
  const t = times.filter(Boolean).sort();
  return { have: t.length, need: needN, at: t.length >= needN ? t[needN - 1] : null };
}
/** The best of several groups (e.g. per interest): most progress, and the earliest time any group got there. */
function best(groups, needN) {
  const rs = groups.map((t) => nth(t, needN));
  return { have: Math.max(0, ...rs.map((r) => r.have)), need: needN, at: rs.map((r) => r.at).filter(Boolean).sort()[0] || null };
}

const BADGES = [
  { id: "first-page", emoji: "📄", check: (c) => nth(c.entries.map((e) => e.createdAt), 1) },
  { id: "full-deck", emoji: "🃏", check: (c) => {
    const first = new Map();
    for (const e of c.entries) if (e.createdAt && (!first.has(e.kind) || e.createdAt < first.get(e.kind))) first.set(e.kind, e.createdAt);
    const deck = KINDS.filter((k) => k.id !== "belief"); // the original 13: "Changed my mind" (2.2) never un-earns a Full Deck
    return nth(deck.map((k) => first.get(k.id)), deck.length);
  } },
  { id: "loop-closer", emoji: "➰", check: (c) => nth(c.entries.map((e) => e.review && e.review.at), 1) },
  { id: "oracle", emoji: "🔮", check: (c) => nth(c.entries.map((e) => e.review && e.review.result === "better" && e.review.at), 5) },
  { id: "honest-ledger", emoji: "📒", check: (c) => nth(c.entries.map((e) => e.review && e.review.result === "worse" && hasLesson(e) && e.review.at), 1) },
  { id: "fool-of-the-week", emoji: "🤡", check: (c) => nth(c.kind("oops"), 1) },
  { id: "peacemaker", emoji: "🕊️", check: (c) => nth(c.entries.map((e) => e.kind === "fight" && e.fight && e.fight.resolved && e.updatedAt), 3) },
  { id: "rabbit-hole", emoji: "🐇", check: (c) => {
    const per = new Map();
    for (const e of c.entries) {
      if (e.kind !== "curiosity") continue;
      for (const id of new Set(e.castIds || [])) if (c.types.get(id) === "interest") per.set(id, [...(per.get(id) || []), e.createdAt]);
    }
    return best([...per.values()], 5);
  } },
  { id: "big-questions", emoji: "🌌", check: (c) => nth(c.kind("question"), 10) },
  { id: "answer-seeker", emoji: "🧭", check: (c) => nth(c.entries.map((e) => isAnswered(e) && e.answer.at), 5) },
  { id: "pattern-spotter", emoji: "🧩", check: (c) => nth(c.kind("pattern"), 3) },
  { id: "mirror", emoji: "🪞", check: (c) => nth(c.kind("meta"), 5) },
  { id: "cartographer", emoji: "🗺️", check: (c) => nth(c.cast.map((x) => x.createdAt), 10) },
  { id: "pet-person", emoji: "🐾", check: (c) => nth(c.entries.map((e) => (e.castIds || []).some((id) => c.types.get(id) === "pet") && e.createdAt), 5) },
  { id: "time-traveller", emoji: "⏳", check: (c) => nth(c.entries.map((e) => e.createdAt && daysBetween(e.date, day(e.createdAt)) >= 365 && e.createdAt), 1) },
  { id: "chapter-book", emoji: "📚", check: (c) => nth(c.entries.map((e) => e.size === "major" && e.createdAt), 10) },
  { id: "century", emoji: "💯", check: (c) => nth(c.entries.map((e) => e.createdAt), 100) },
  { id: "weigher", emoji: "⚖️", check: (c) => nth(c.entries.map((e) => e.kind === "decision" && (e.pros || []).length >= 3 && (e.cons || []).length >= 3 && e.updatedAt), 1) },
  { id: "silver-lining", emoji: "🌦️", check: (c) => nth(c.entries.map((e) => e.kind === "setback" && hasLesson(e) && e.review.at), 1) },
  { id: "regular", emoji: "📅", check: (c) => {
    const first = new Map();
    for (const e of c.entries) {
      const d = day(e.createdAt);
      if (!d) continue;
      const w = weekStart(d);
      if (!first.has(w) || e.createdAt < first.get(w)) first.set(w, e.createdAt);
    }
    return nth([...first.values()], 4);
  } },
  { id: "small-wins", emoji: "🎖️", check: (c) => nth(c.kind("win"), 10) },
  { id: "inner-circle", emoji: "🫶", check: (c) => {
    const per = new Map();
    for (const e of c.entries) for (const id of new Set(e.castIds || [])) if (c.types.get(id) === "person") per.set(id, [...(per.get(id) || []), e.createdAt]);
    return best([...per.values()], 10);
  } },
  { id: "shape-shifter", emoji: "🦋", check: (c) => nth(c.kind("change"), 3) },
  { id: "long-form", emoji: "✍️", check: (c) => nth(c.entries.map((e) => len(e.body) > 500 && e.updatedAt), 1) },
  { id: "remembered", emoji: "🧠", check: (c) => {
    const times = []; // recall has no timestamps: each recall is dated by the entry's last save
    for (const e of c.entries) for (let i = 0; i < Math.min(recalls(e), 10); i++) times.push(e.updatedAt || e.createdAt);
    return nth(times, 10);
  } },
  { id: "choose-your-own-adventure", emoji: "🔀", check: (c) => nth(c.entries.map((e) => e.kind === "decision" && e.paths && e.paths.chosenId && e.paths.at), 5) },
  { id: "road-not-taken", emoji: "🍂", check: (c) => nth(c.looks || [], 3) },
  { id: "plot-armour", emoji: "🛡️", check: (c) => nth(c.entries.map((e) => e.parentId && happened(e) && e.updatedAt), 5) },
  { id: "unfinished-masterpiece", emoji: "🖋️", check: (c) => nth(c.entries.map((e) => e.createdAt), 365) },
];

/** Adds lazy `name` and `hint` (active language) to a badge-like object. */
function badgeWords(o) {
  for (const f of ["name", "hint"]) Object.defineProperty(o, f, { get: () => t(`badge.${o.id}.${f}`), enumerable: true });
  return o;
}

/** The badge definitions (id, emoji, name, hint), in sticker-book order. */
export const BADGE_LIST = BADGES.map(({ id, emoji }) => badgeWords({ id, emoji }));

/**
 * Every badge, in sticker-book order: {id, emoji, name, hint, earned, earnedAt (ISO|null), progress 0..1, have, need}.
 * Derived each time, so deleting pages quietly un-earns a badge. `today` is accepted for symmetry; badges never expire.
 */
export function badges(entries, cast, today, extra = {}) { // eslint-disable-line no-unused-vars
  const all = entries || [];
  const looks = Array.from({ length: Math.max(0, Math.min(1000, Math.floor(Number(extra.looks) || 0))) }, (_, i) => `look-${String(i).padStart(4, "0")}`);
  const c = { entries: all, looks, cast: cast || [], types: typesOf(cast), kind: (k) => all.map((e) => e.kind === k && e.createdAt) };
  return BADGES.map(({ id, emoji, check }) => {
    const r = check(c);
    const earned = r.have >= r.need;
    return { id, emoji, name: t(`badge.${id}.name`), hint: t(`badge.${id}.hint`), earned, earnedAt: earned ? r.at : null, progress: Math.min(1, r.have / r.need), have: Math.min(r.have, r.need), need: r.need };
  });
}

// ---------- weeks, quests, memories ----------

/** Entries written (createdAt) in each of the last 12 weeks (Monday start unless firstDay says otherwise), oldest first. Empty weeks count 0. */
export function weeks(entries, today, firstDay = 1) {
  const last = weekStart(today, firstDay);
  const out = [];
  for (let i = 11; i >= 0; i--) out.push({ weekStart: addDays(last, -7 * i), count: 0 });
  const at = new Map(out.map((w, i) => [w.weekStart, i]));
  for (const e of entries || []) {
    const d = day(e.createdAt) || e.date;
    const i = at.get(weekStart(d, firstDay));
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
    if (recalls(e) && u) at(u).recalled.push(e); // a recall saves the entry, so it lands on updatedAt's day
  }
  return idx;
}

const made = (kind) => (c) => c.created.some((e) => e.kind === kind);
const yearsAgo = (e, d) => daysBetween(e.date, d) >= 365;
/** The quest pool (exact texts from SPEC §1). `done(c, day, types)` is derived from that day's activity. */
const QUESTS = [
  { id: "weird-question", kind: "question", done: made("question") },
  { id: "close-loop", done: (c) => c.reviewed.length > 0 || c.answered.length > 0 || c.touched.some((e) => e.kind === "fight" && e.fight && e.fight.resolved) },
  { id: "small-win", kind: "win", done: made("win") },
  { id: "name-pattern", kind: "pattern", done: made("pattern") },
  { id: "pros-cons", kind: "decision", done: (c) => c.touched.some((e) => (e.pros || []).length > 0 && (e.cons || []).length > 0) },
  { id: "cast-page", done: (c) => c.created.some((e) => (e.castIds || []).length > 0) },
  { id: "oops-lesson", kind: "oops", done: (c) => c.touched.some((e) => e.kind === "oops" && (hasLesson(e) || e.reframe || len(e.body) > 0)) },
  { id: "curious-find", kind: "curiosity", done: made("curiosity") },
  { id: "meta", kind: "meta", done: made("meta") },
  { id: "thought", kind: "thought", done: made("thought") },
  { id: "today", kind: "event", done: (c, d) => c.created.some((e) => e.date === d) },
  { id: "old-change", kind: "change", done: (c, d) => c.created.some((e) => e.kind === "change" && yearsAgo(e, d)) },
  { id: "bad-day", kind: "setback", done: made("setback") },
  { id: "answer", done: (c) => c.answered.length > 0 },
  { id: "feel", done: (c) => c.created.some((e) => typeof e.feel === "number") },
  { id: "lesson", done: (c) => c.reviewed.some(hasLesson) },
  { id: "future-note", kind: "note", done: made("note") },
  { id: "long-ago", done: (c, d) => c.created.some((e) => yearsAgo(e, d)) },
  { id: "interest-find", kind: "curiosity", done: (c, d, types) => c.touched.some((e) => e.kind === "curiosity" &&
    (e.castIds || []).some((id) => (types.size ? types.get(id) === "interest" : true))) },
  { id: "major", done: (c) => c.touched.some((e) => e.size === "major") },
];
/** The quest definitions (id, text, kind?), in pool order. */
export const QUEST_LIST = QUESTS.map(({ id, kind }) => {
  const q = kind ? { id, kind } : { id };
  Object.defineProperty(q, "text", { get: () => t(`quest.${id}`), enumerable: true });
  return q;
});
const EMPTY_DAY = { created: [], touched: [], reviewed: [], answered: [], recalled: [] };

/**
 * What a hook can point at today: the oldest open loop (`loop`: {type: "review"|"answer"|"fight", entry}), the oldest
 * unanswered mystery (`question`) and the oldest fork still without a lesson (`fork`). Each is null when there is none.
 */
export function hookTargets(entries, today, cast) {
  const all = (entries || []).filter((e) => !e.status || e.status === "happened");
  const loops = openLoops(all, today);
  const items = [...loops.dueReviews.map((entry) => ({ type: "review", entry })), ...loops.openQuestions.map((entry) => ({ type: "answer", entry })), ...loops.unresolvedFights.map((entry) => ({ type: "fight", entry }))]
    .sort((x, y) => (x.entry.date < y.entry.date ? -1 : x.entry.date > y.entry.date ? 1 : 0));
  const fork = all.filter((e) => e.kind === "decision" && !hasLesson(e)).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0))[0] || null;
  return { loop: items[0] || null, question: loops.openQuestions[0] || null, fork, cast: (cast || []).filter((c) => !c.archived) };
}
// A hook is only offered when it can be finished today (it still counts if it was done earlier today).
const AVAILABLE = {
  "close-loop": (g) => !!g.loop,
  answer: (g) => !!g.question,
  lesson: (g) => !!g.fork,
  "cast-page": (g) => g.cast.length > 0,
  "interest-find": (g) => g.cast.some((c) => c.type === "interest"),
};

/** The 3 quests for day `d` from a prebuilt day index: the date shuffles the whole pool, the first 3 that can be done are kept. */
function questsFrom(idx, d, types, targets) {
  const c = idx.get(d) || EMPTY_DAY;
  const out = [];
  for (const q of pick(QUESTS, QUESTS.length, `${d}:quests`)) {
    const done = !!q.done(c, d, types);
    if (!done && targets && AVAILABLE[q.id] && !AVAILABLE[q.id](targets)) continue;
    const o = { id: q.id, text: t(`quest.${q.id}`), done, xp: QUEST_XP };
    if (q.kind) o.kind = q.kind;
    out.push(o);
    if (out.length === 3) break;
  }
  return out;
}

/** Whether hook `id` is done on day `today` (whether or not it is one of today's three). */
export function hookDone(id, entries, today, cast) {
  const q = QUESTS.find((x) => x.id === id);
  return !!q && !!q.done(dayIndex(entries).get(today) || EMPTY_DAY, today, typesOf(cast));
}

/** Today's 3 quests (same all day, chosen from the date), each {id, text, kind?, done, xp}. `cast` is optional. */
export function quests(entries, today, cast) {
  return questsFrom(dayIndex(entries), today, typesOf(cast), hookTargets(entries, today, cast));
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
  return pool[Math.floor(seededRandom(`${today}:resurface`)() * pool.length)];
}

/** The prompt of the day {text, kind}, the same all day; `list` is a locale's prompt list (English fallback). */
export function promptOfDay(today, list = promptList()) {
  const src = Array.isArray(list) && list.length ? list : promptList();
  const p = src[Math.floor(seededRandom(`${today}:prompt`)() * src.length)];
  return { text: p.text, kind: p.kind };
}

// ---------- the living cover ----------

const hex = (h, s, l) => {
  // HSL (deg, %, %) → "#rrggbb"
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, "0");
  return `#${f(0)}${f(8)}${f(4)}`;
};

/**
 * The book's cover, made only from the user's data: {seed (uint32, stable for the same pages), palette [paper, accent, ink]
 * (calm blue at avg feel -2 → warm gold at +2; neutral when no feelings), motifs [{kind, weight}] (share of pages, desc),
 * density 0..1 (from page count), title (the character arc), subtitle ("Volume {year} · {n} pages", this year's pages),
 * year, pages}. Deterministic: same entries and today give the same cover.
 */
export function cover(entries, cast, today) {
  const all = (entries || []).filter(happened);
  const ids = all.map((e) => e.id).sort();
  const r = seededRandom(`cover:${ids.join("|")}`);
  const seed = Math.floor(r() * 4294967296);
  const feels = all.map((e) => e.feel).filter((f) => typeof f === "number");
  const warm = feels.length ? (feels.reduce((s, f) => s + f, 0) / feels.length + 2) / 4 : 0.5; // 0 calm … 1 warm
  const hue = Math.round(210 - 168 * warm + (r() - 0.5) * 16); // 210 blue → 42 gold, ±8 jitter
  const sat = feels.length ? 55 : 20;
  const palette = [hex((hue + 360) % 360, sat - 15, 90), hex((hue + 360) % 360, sat, 52), hex((hue + 345) % 360, sat - 10, 22)];
  const counts = new Map();
  for (const e of all) counts.set(e.kind, (counts.get(e.kind) || 0) + 1);
  const order = KINDS.map((k) => k.id);
  const motifs = [...counts.entries()].filter(([k]) => order.includes(k))
    .map(([kind, n]) => ({ kind, weight: Math.round((n / all.length) * 1000) / 1000 }))
    .sort((a, b) => b.weight - a.weight || order.indexOf(a.kind) - order.indexOf(b.kind));
  const density = Math.round((1 - Math.exp(-all.length / 120)) * 1000) / 1000;
  const year = today.slice(0, 4);
  const pages = all.filter((e) => typeof e.date === "string" && e.date.startsWith(`${year}-`)).length;
  return {
    seed, palette, motifs, density,
    title: archetype(stats(all, cast)),
    subtitle: `${t("story.volume", { year })} · ${t("story.count", { n: pages })}`,
    year: Number(year), pages,
  };
}
