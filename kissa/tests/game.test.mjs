import { test } from "node:test";
import assert from "node:assert/strict";

/** Local noon of a date, as ISO (keeps fixtures on the same local day in every time zone). */
const noon = (d) => new Date(`${d}T12:00:00`).toISOString();
import * as G from "../js/game.js";
import { PROMPTS } from "../js/prompts.js";
import { KINDS, normalizeEntry } from "../js/model.js";

let n = 0;
const P = (date, extra = {}, created = noon(date)) =>
  ({ id: `e${++n}`, title: "t", date, kind: "event", size: "minor", feel: null, castIds: [], body: "", tags: [], pros: [], cons: [], reframe: "", createdAt: created, updatedAt: created, ...extra });

test("xpFor: every rule", () => {
  assert.equal(G.xpFor(P("2026-12-07")), 10);
  assert.equal(G.xpFor(P("2026-12-07", { size: "major" })), 20);
  assert.equal(G.xpFor(P("2026-12-07", { body: "x".repeat(60) })), 15);
  assert.equal(G.xpFor(P("2026-12-07", { body: "🍕".repeat(59) })), 10);
  assert.equal(G.xpFor(P("2026-12-07", { castIds: ["c"] })), 12);
  assert.equal(G.xpFor(P("2026-12-07", { pros: ["a", "b"], cons: ["c"] })), 15);
  assert.equal(G.xpFor(P("2026-12-07", { kind: "oops", reframe: "r" })), 15);
  assert.equal(G.xpFor(P("2026-12-07", { review: { at: "x", result: "mixed", lesson: "" } })), 30);
  assert.equal(G.xpFor(P("2026-12-07", { review: { at: "x", result: "worse", lesson: "L" } })), 40);
  assert.equal(G.xpFor(P("2026-12-07", { kind: "oops", review: { at: "x", result: "worse", lesson: "L" } })), 50);
  assert.equal(G.xpFor(P("2026-12-07", { kind: "question", answer: { text: "a", at: "x" } })), 25);
  assert.equal(G.xpFor(P("2026-12-07", { recall: { box: 1, due: "2026-12-10", n: 3 } })), 25);
});

test("totalXp: 0 entries is 0; first entry = 10 + welcome 10 (+ any quest)", () => {
  assert.equal(G.totalXp([]), 0);
  const first = [P("2026-12-07")];
  const quest = G.quests(first, "2026-12-07").filter((q) => q.done).length * G.QUEST_XP;
  assert.equal(G.totalXp(first), 20 + quest);
});

test("totalXp: daily cap 150 on entry XP, loop XP uncapped", () => {
  const day = (k, extra) => Array.from({ length: k }, () => P("2020-01-01", extra, noon("2020-01-01")));
  const questXp = (list) => G.quests(list, "2020-01-01").filter((q) => q.done).length * G.QUEST_XP;
  const many = day(30, { size: "major" }); // 30 × 20 = 600 → capped at 150
  assert.equal(G.totalXp(many), G.WELCOME_XP + 150 + questXp(many));
  const reviewed = day(30, { size: "major", review: { at: "2020-01-01T13:00:00.000Z", result: "mixed", lesson: "" } });
  assert.equal(G.totalXp(reviewed), G.WELCOME_XP + 150 + 30 * 20 + questXp(reviewed));
  // two different days each get their own cap
  const two = [...day(20, {}), P("2020-01-02", {}, noon("2020-01-02"))];
  const q2 = G.quests(two, "2020-01-02").filter((q) => q.done).length * G.QUEST_XP;
  assert.equal(G.totalXp(two), G.WELCOME_XP + 150 + 10 + questXp(two) + q2);
});

test("level curve and titles", () => {
  assert.deepEqual(G.level(0), { level: 1, title: "Blank Page", xpInto: 0, xpNeeded: 40, progress: 0, toNext: 40, nextTitle: "First Line" });
  assert.equal(G.level(20).progress, 0.5);
  assert.equal(G.level(39).level, 1);
  assert.equal(G.level(40).level, 2);
  assert.equal(G.level(40).xpNeeded, 70);
  assert.equal(G.level(109).level, 2);
  assert.equal(G.level(110).level, 3);
  assert.equal(G.level(110).title, "Scribbler");
  // sum of need(1..9) = 9*40 + 30*36 = 1440 → level 10
  assert.equal(G.level(1439).level, 9);
  assert.equal(G.level(1439).title, "Sage");
  assert.equal(G.level(1440).level, 10);
  assert.equal(G.level(1440).title, "Legend of your own life");
  assert.equal(G.level(99999).title, "Legend of your own life");
  assert.equal(G.level(-5).level, 1);
  assert.equal(G.level(NaN).xpInto, 0);
});

test("stats and archetype", () => {
  const empty = G.stats([], []);
  assert.deepEqual(empty.map((s) => s.id), ["wisdom", "curiosity", "courage", "bonds", "resilience", "awareness"]);
  assert.ok(empty.every((s) => s.value === 0 && s.hint));
  assert.equal(G.archetype(empty), G.EMPTY_ARCHETYPE);
  const list = Array.from({ length: 10 }, () => P("2026-01-01", { kind: "question" }))
    .concat(Array.from({ length: 5 }, () => P("2026-01-01", { kind: "decision" })));
  const s = G.stats(list, []);
  const v = Object.fromEntries(s.map((x) => [x.id, x.value]));
  assert.equal(v.curiosity, Math.round((1 - Math.exp(-20 / 40)) * 100));
  assert.ok(v.curiosity > v.courage && v.courage > 0);
  assert.equal(G.archetype(s), "Explorer");
  // ties break by fixed stat order
  const tie = G.STATS.map((x) => ({ ...x, value: 50 }));
  assert.equal(G.archetype(tie), "Curious Philosopher");
  assert.ok(s.every((x) => x.value >= 0 && x.value <= 100));
});

test("badges: 29 in order, earning, earnedAt and progress", () => {
  const b0 = G.badges([], [], "2026-12-07");
  assert.equal(b0.length, 29);
  assert.equal(b0[b0.length - 1].id, "unfinished-masterpiece");
  assert.ok(b0.every((b) => !b.earned && b.earnedAt === null && b.progress === 0 && b.hint));
  const list = [
    P("2026-01-01", { kind: "oops" }, noon("2026-01-01")),
    P("2026-01-08", { kind: "pattern" }, noon("2026-01-08")),
    P("2026-01-15", { kind: "pattern" }, noon("2026-01-15")),
  ];
  const by = (bs) => Object.fromEntries(bs.map((x) => [x.id, x]));
  const b = by(G.badges(list, [], "2026-12-07"));
  assert.equal(b["first-page"].earned, true);
  assert.equal(b["first-page"].earnedAt, noon("2026-01-01"));
  assert.equal(b["fool-of-the-week"].earned, true);
  assert.equal(b["pattern-spotter"].earned, false);
  assert.equal(b["pattern-spotter"].have, 2);
  assert.equal(b["pattern-spotter"].need, 3);
  assert.ok(Math.abs(b["pattern-spotter"].progress - 2 / 3) < 1e-9);
  assert.equal(b["regular"].progress, 0.75);
  assert.equal(b["full-deck"].progress, 2 / 13);
  assert.equal(b["unfinished-masterpiece"].have, 3);
  // un-earning: derived, so removing pages locks it again
  assert.equal(by(G.badges(list.slice(1), [], "2026-12-07"))["fool-of-the-week"].earned, false);
});

test("badges: full deck, time traveller, rabbit hole, remembered, weigher, masterpiece", () => {
  const cast = [{ id: "chess", type: "interest", name: "Chess" }, { id: "sam", type: "person", name: "Sam" }];
  const list = KINDS.map((k, i) => P("2026-02-01", { kind: k.id }, `2026-02-01T10:${String(10 + i)}:00.000Z`));
  list.push(P("2020-05-05", {}, noon("2026-03-01")));
  for (let i = 0; i < 5; i++) list.push(P("2026-04-01", { kind: "curiosity", castIds: ["chess"] }, noon(`2026-04-0${i + 1}`)));
  list.push(P("2026-05-01", { review: { at: "x", lesson: "L", result: "better" }, recall: { box: 3, due: "2027-01-01", n: 10 } }, noon("2026-05-01")));
  list.push(P("2026-06-01", { kind: "decision", pros: ["a", "b", "c"], cons: ["d", "e", "f"] }));
  const b = Object.fromEntries(G.badges(list, cast, "2026-12-07").map((x) => [x.id, x]));
  assert.equal(b["full-deck"].earned, true);
  assert.equal(b["full-deck"].earnedAt, "2026-02-01T10:23:00.000Z"); // the 13 original kinds: the 14th ("belief") is not needed
  assert.equal(b["time-traveller"].earned, true);
  assert.equal(b["rabbit-hole"].earned, true);
  assert.equal(b["rabbit-hole"].earnedAt, noon("2026-04-05"));
  assert.equal(b["remembered"].earned, true);
  assert.equal(b["weigher"].earned, true);
  assert.equal(b["unfinished-masterpiece"].earned, false);
  const year = Array.from({ length: 365 }, (_, i) => P("2026-01-01", {}, new Date(Date.UTC(2026, 0, 1) + i * 864e5).toISOString()));
  const m = G.badges(year, [], "2026-12-31").find((x) => x.id === "unfinished-masterpiece");
  assert.equal(m.earned, true);
  assert.equal(m.progress, 1);
});

test("weeks: 12 Monday weeks, oldest first, empty weeks count 0", () => {
  const w0 = G.weeks([], "2026-12-07"); // a Monday
  assert.equal(w0.length, 12);
  assert.equal(w0[11].weekStart, "2026-12-07");
  assert.equal(w0[0].weekStart, "2026-09-21");
  assert.ok(w0.every((w) => w.count === 0));
  const w = G.weeks([P("2026-12-06", {}, noon("2026-12-06")), P("2026-12-09", {}, noon("2026-12-09")), P("2020-01-01", {}, noon("2020-01-01"))], "2026-12-09");
  assert.equal(w[11].count, 1);
  assert.equal(w[10].count, 1);
  assert.equal(w.reduce((s, x) => s + x.count, 0), 2);
  assert.equal(G.weekStart("2026-12-13"), "2026-12-07");
  assert.equal(G.weekStart("2026-12-13", 7), "2026-12-13"); // Sunday start
  assert.equal(G.weeks([], "2026-12-09", 7)[11].weekStart, "2026-12-06");
});

test("quests: 3 distinct, stable all day, done derived from that day", () => {
  const q1 = G.quests([], "2026-12-07");
  assert.equal(q1.length, 3);
  assert.equal(new Set(q1.map((q) => q.id)).size, 3);
  assert.deepEqual(G.quests([], "2026-12-07"), q1);
  assert.ok(q1.every((q) => q.xp === 15 && q.done === false && q.text));
  const days = Array.from({ length: 30 }, (_, i) => G.quests([], `2026-11-${String(i + 1).padStart(2, "0")}`).map((q) => q.id).join());
  assert.ok(new Set(days).size > 5);
  assert.equal(G.QUEST_LIST.length, 20);
  // find a day whose quests include "weird-question", then check it gets done only by a question written that day
  let d = null;
  for (let i = 1; i <= 400 && !d; i++) {
    const day = new Date(Date.UTC(2026, 0, i)).toISOString().slice(0, 10);
    if (G.quests([], day).some((q) => q.id === "weird-question")) d = day;
  }
  assert.ok(d);
  const done = (list) => G.quests(list, d).find((q) => q.id === "weird-question").done;
  assert.equal(done([P(d, { kind: "question" }, noon(d))]), true);
  assert.equal(done([P(d, { kind: "question" }, noon("2019-01-01"))]), false);
  assert.equal(done([P(d, { kind: "event" }, noon(d))]), false);
});

test("onThisDay across years and leap day", () => {
  const list = [P("2024-02-29"), P("2025-02-28"), P("2023-12-07"), P("2026-12-07"), P("2020-02-29")];
  assert.deepEqual(G.onThisDay(list, "2026-12-07").map((e) => e.date), ["2023-12-07"]);
  assert.deepEqual(G.onThisDay(list, "2028-02-29").map((e) => e.date), ["2024-02-29", "2020-02-29"]);
  assert.deepEqual(G.onThisDay(list, "2027-02-28").map((e) => e.date), ["2025-02-28", "2024-02-29", "2020-02-29"]);
  assert.deepEqual(G.onThisDay(list, "2028-02-28").map((e) => e.date), ["2025-02-28"]);
  assert.deepEqual(G.onThisDay([], "2026-12-07"), []);
});

test("resurface: ≥30 days old, same pick all day, prefers open pages", () => {
  assert.equal(G.resurface([], "2026-12-07"), null);
  assert.equal(G.resurface([P("2026-12-01")], "2026-12-07"), null);
  const list = Array.from({ length: 20 }, (_, i) => P(`2026-0${(i % 9) + 1}-10`));
  const a = G.resurface(list, "2026-12-07");
  assert.ok(a && a.date <= "2026-11-07");
  assert.equal(G.resurface([...list].reverse(), "2026-12-07").id, a.id);
  const reviewed = P("2025-01-01", { review: { at: "x", result: "better", lesson: "" } });
  const open = P("2025-01-02");
  for (let i = 1; i <= 20; i++) assert.equal(G.resurface([reviewed, open], `2026-12-${String(i).padStart(2, "0")}`).id, open.id);
  assert.equal(G.resurface([reviewed], "2026-12-07").id, reviewed.id);
});

test("promptOfDay and prompts list", () => {
  assert.ok(PROMPTS.length >= 55);
  const kinds = new Set(PROMPTS.map((p) => p.kind));
  for (const k of KINDS) assert.ok(kinds.has(k.id), k.id);
  for (const p of PROMPTS) assert.ok(p.text.split(/\s+/).length <= 12, p.text);
  const p = G.promptOfDay("2026-12-07");
  assert.deepEqual(G.promptOfDay("2026-12-07"), p);
  assert.ok(PROMPTS.some((x) => x.text === p.text));
  const custom = [{ text: "Hola", kind: "note" }];
  assert.deepEqual(G.promptOfDay("2026-12-07", custom), { text: "Hola", kind: "note" });
  assert.deepEqual(G.promptOfDay("2026-12-07", []), p);
});

test("cover: deterministic, palette from feeling, motifs and density", () => {
  const c0 = G.cover([], [], "2026-12-07");
  assert.equal(c0.palette.length, 3);
  assert.deepEqual(c0.motifs, []);
  assert.equal(c0.density, 0);
  assert.equal(c0.title, G.EMPTY_ARCHETYPE);
  assert.equal(c0.subtitle, "Volume 2026 · 0 pages");
  const sad = [P("2026-01-01", { feel: -2, kind: "question" }), P("2026-01-02", { feel: -2, kind: "question" }), P("2026-01-03", { feel: -2 })];
  const happy = sad.map((e) => ({ ...e, feel: 2 }));
  const cs = G.cover(sad, [], "2026-12-07"), ch = G.cover(happy, [], "2026-12-07");
  assert.deepEqual(G.cover(sad, [], "2026-12-07"), cs);
  assert.deepEqual(G.cover([...sad].reverse(), [], "2026-12-07"), cs);
  for (const c of cs.palette.concat(ch.palette)) assert.match(c, /^#[0-9a-f]{6}$/);
  const hueBlue = parseInt(cs.palette[1].slice(5, 7), 16) > parseInt(cs.palette[1].slice(1, 3), 16); // blue > red
  const hueGold = parseInt(ch.palette[1].slice(1, 3), 16) > parseInt(ch.palette[1].slice(5, 7), 16); // red > blue
  assert.ok(hueBlue && hueGold);
  assert.deepEqual(cs.motifs, [{ kind: "question", weight: 0.667 }, { kind: "event", weight: 0.333 }]);
  assert.ok(cs.density > 0 && cs.density < 1);
  assert.equal(cs.subtitle, "Volume 2026 · 3 pages");
  assert.equal(G.cover(sad.slice(0, 1), [], "2026-12-07").subtitle, "Volume 2026 · 1 page");
  assert.notEqual(G.cover(sad.slice(1), [], "2026-12-07").seed, cs.seed);
});

test("game works on normalized entries end to end", () => {
  const e = normalizeEntry({ title: "Took the job", kind: "decision", size: "major", pros: ["a", "b", "c"] }, noon("2026-12-07"));
  assert.equal(G.xpFor(e), 10 + 10 + 5);
  assert.ok(G.totalXp([e]) >= 35);
});

// ---------- plot hooks: only hooks that can be finished are offered ----------
const everyDay = (list, cast, from = "2026-01-01", days = 200) => {
  const seen = new Set();
  const d0 = new Date(`${from}T12:00:00Z`);
  for (let i = 0; i < days; i++) {
    const d = new Date(d0.getTime() + i * 86400000).toISOString().slice(0, 10);
    for (const q of G.quests(list, d, cast)) seen.add(q.id);
  }
  return seen;
};
test("hooks: no close-loop, answer, lesson, cast-page or interest-find without something to act on", () => {
  const plain = [P("2026-12-01"), P("2026-12-02", { kind: "win" })];
  const seen = everyDay(plain, []);
  for (const id of ["close-loop", "answer", "lesson", "cast-page", "interest-find"]) assert.ok(!seen.has(id), id);
  assert.ok(seen.has("small-win"));
  for (const d of ["2026-12-08", "2026-12-09", "2026-12-10"]) assert.equal(G.quests(plain, d, []).length, 3);
});
test("hooks: each becomes available when its target exists", () => {
  const cast = [{ id: "c1", name: "Sam", type: "person" }, { id: "c2", name: "Chess", type: "interest" }];
  assert.ok(everyDay([P("2026-12-01")], cast).has("cast-page"));
  assert.ok(everyDay([P("2026-12-01")], cast).has("interest-find"));
  assert.ok(!everyDay([P("2026-12-01")], [cast[0]]).has("interest-find"));
  assert.ok(everyDay([P("2026-12-01", { kind: "question" })], []).has("answer"));
  assert.ok(everyDay([P("2026-12-01", { kind: "fight", fight: { about: "x", resolved: false } })], []).has("close-loop"));
  assert.ok(everyDay([P("2026-12-01", { kind: "decision", decision: { reviewBy: "2026-12-02" } })], []).has("lesson"));
  assert.ok(!everyDay([P("2026-12-01", { kind: "decision", review: { at: noon("2026-12-02"), result: "better", lesson: "ok" } })], []).has("lesson"));
});
test("hooks: deterministic, and a hook finished today stays on the list", () => {
  const list = [P("2026-12-01", { kind: "question" })];
  assert.deepEqual(G.quests(list, "2026-12-08", []), G.quests(list, "2026-12-08", []));
  const day = [...Array(40)].map((_, i) => `2026-12-${String(i % 28 + 1).padStart(2, "0")}`).find((d) => G.quests(list, d, []).some((q) => q.id === "answer"));
  assert.ok(day);
  const answered = [{ ...list[0], answer: { text: "yes", at: noon(day) }, updatedAt: noon(day) }];
  assert.ok(G.quests(answered, day, []).some((q) => q.id === "answer" && q.done), "answered hook disappeared");
});
test("hookTargets: oldest open loop, oldest unanswered mystery, oldest fork without a lesson", () => {
  const q1 = P("2026-11-02", { kind: "question" }), f1 = P("2026-11-01", { kind: "fight", fight: { about: "x", resolved: false } }), d1 = P("2026-10-01", { kind: "decision", decision: { reviewBy: "2026-12-30" } });
  const g = G.hookTargets([q1, f1, d1], "2026-12-08", []);
  assert.equal(g.loop.entry.id, f1.id); assert.equal(g.loop.type, "fight");
  assert.equal(g.question.id, q1.id); assert.equal(g.fork.id, d1.id);
  const none = G.hookTargets([P("2026-12-01")], "2026-12-08", []);
  assert.equal(none.loop, null); assert.equal(none.question, null); assert.equal(none.fork, null);
});
