import { test } from "node:test";
import assert from "node:assert/strict";
import * as I from "../js/insights.js";

let n = 0;
const P = (date, extra = {}) => ({ id: `p${++n}`, title: `Page ${n}`, date, kind: "event", size: "minor", castIds: [], ...extra });
const cast = [{ id: "sam", name: "Sam", type: "person" }, { id: "alex", name: "Alex", type: "person" }, { id: "past", name: "Before", type: "job", until: "2026-01-01" }]; // "old" = a deleted character (not in cast);
const T = "2026-12-07";
const rev = (result, extra = {}) => ({ at: "2026-12-01T00:00:00Z", result, what: "", lesson: "", again: null, ...extra });
const paths = (type) => ({ offered: [{ id: "a", text: "x", type }, { id: "b", text: "y", type: "other" }], chosenId: "a" });

test("ask returns six answers in order, each with the shape", () => {
  const a = I.ask([], [], T);
  assert.deepEqual(a.map((x) => x.id), I.QUESTIONS);
  for (const x of a) { assert.equal(x.ready, false); assert.ok(x.need >= 1); assert.deepEqual(x.items, []); }
});

test("recurring: 0, 1, many", () => {
  assert.deepEqual(I.recurring([], cast, T), { id: "recurring", ready: false, need: 3, items: [] });
  assert.equal(I.recurring([P(T)], cast, T).need, 2);
  const es = [P("2026-12-01", { title: "Garden walk", castIds: ["sam", "old"] }), P("2026-12-02", { title: "Garden plans", castIds: ["sam"] }), P("2026-12-03", { title: "garden again aur", kind: "win", castIds: ["sam"] })];
  const r = I.recurring(es, cast, T);
  assert.equal(r.ready, true);
  assert.equal(r.items.length, 3);
  assert.deepEqual(r.items[0], { type: "cast", key: "sam", name: "Sam", count: 3 });
  assert.deepEqual(r.items[1], { type: "word", key: "garden", count: 3 });
  assert.ok(!JSON.stringify(r).includes("Gone"));
});

test("recurring: 90-day window, planned ignored, stop words, short words, Devanagari", () => {
  const old = P("2026-09-01", { title: "ancient ancient" });
  const edge = P("2026-09-09", { title: "boundary", kind: "win" }); // today-89
  const out = P("2026-09-08", { title: "boundary", kind: "oops" });
  const planned = P(T, { title: "boundary", status: "planned" });
  const r = I.recurring([old, edge, out, planned, P(T, { title: "boundary", kind: "note" }), P(T, { title: "other thing", kind: "meta" })], [], T);
  assert.deepEqual(r.items.filter((x) => x.type === "word"), [{ type: "word", key: "boundary", count: 2 }]);
  assert.deepEqual(I.wordsOf("hai ka aur nahi mein main THE cat"), []);
  assert.deepEqual(I.wordsOf("घर घर परिवार"), ["परिवार"]);
  assert.deepEqual(I.wordsOf("Café ÉCOLE"), ["café", "école"]);
});

test("bestCompany: needs 3 felt pages; ranks by average; skips deleted cast", () => {
  assert.equal(I.bestCompany([], cast).need, 3);
  assert.equal(I.bestCompany([P(T, { feel: 2, castIds: ["sam"] })], cast).need, 2);
  const es = [P(T, { feel: 2, castIds: ["sam", "old"] }), P(T, { feel: 1, castIds: ["alex"] }), P(T, { feel: 2, castIds: ["sam"] }), P(T, { castIds: ["alex"] }), P(T, { feel: 2, status: "skipped", castIds: ["alex"] })];
  const r = I.bestCompany(es, cast);
  assert.equal(r.ready, true);
  assert.deepEqual(r.items.map((x) => [x.castId, x.avg, x.count]), [["sam", 2, 2], ["alex", 1, 1]]);
  assert.ok(!JSON.stringify(r).includes("Gone"));
});

test("fights: 0, 1, many; grouped by cast; words fallback", () => {
  assert.deepEqual(I.fights([], cast), { id: "fights", ready: false, need: 1, items: [], total: 0, resolved: 0 });
  const one = I.fights([P(T, { kind: "fight", castIds: ["sam"] })], cast);
  assert.equal(one.ready, true); assert.equal(one.resolved, 0);
  const es = [P(T, { kind: "fight", castIds: ["sam", "old"], fight: { resolved: true } }), P(T, { kind: "fight", castIds: ["sam"], fight: { resolved: false } }), P(T, { kind: "fight", castIds: ["alex"] }), P(T, { kind: "fight", status: "planned", castIds: ["alex"] })];
  const r = I.fights(es, cast);
  assert.equal(r.total, 3); assert.equal(r.resolved, 1);
  assert.deepEqual(r.items[0], { type: "cast", key: "sam", name: "Sam", count: 2, resolved: 1 });
  assert.ok(!JSON.stringify(r).includes("Gone"));
  const w = I.fights([P(T, { kind: "fight", title: "Money argument" }), P(T, { kind: "fight", title: "More money talk" })], cast);
  assert.deepEqual(w.items, [{ type: "word", key: "money", count: 2 }]);
});

test("forks: 0, 1, many; results, again, best and worst road", () => {
  assert.equal(I.forks([]).need, 1);
  assert.equal(I.forks([P(T, { paths: paths("brave") })]).ready, false); // chosen but no epilogue yet
  const es = [
    P(T, { paths: paths("brave"), review: rev("better", { again: "yes" }) }),
    P(T, { paths: paths("brave"), review: rev("better", { again: "yes" }) }),
    P(T, { paths: paths("safe"), review: rev("worse", { again: "no" }) }),
    P(T, { paths: paths("safe"), review: rev("mixed"), status: "skipped" }),
  ];
  const r = I.forks(es);
  assert.equal(r.ready, true); assert.equal(r.total, 3);
  assert.deepEqual(r.items.filter((x) => x.type === "result").map((x) => [x.key, x.count]), [["better", 2], ["worse", 1]]);
  assert.deepEqual(r.items.filter((x) => x.type === "again").map((x) => [x.key, x.count]), [["yes", 2], ["no", 1]]);
  assert.equal(r.items.find((x) => x.type === "best").key, "brave");
  assert.equal(r.items.find((x) => x.type === "worst").key, "safe");
  const single = I.forks([es[0]]);
  assert.ok(!single.items.some((x) => x.type === "best"));
});

test("happiest: needs 5 felt pages; weekday and kind averages", () => {
  assert.equal(I.happiest([]).need, 5);
  assert.equal(I.happiest([P(T, { feel: 1 })]).need, 4);
  // 2026-12-07 is Monday (1), 12-08 Tuesday (2)
  const es = [P("2026-12-07", { feel: 2 }), P("2026-11-30", { feel: 1 }), P("2026-12-08", { feel: -1, kind: "setback" }), P("2026-12-08", { feel: -2, kind: "setback" }), P("2026-12-06", { feel: 0, kind: "win" }), P("2026-12-06", { status: "planned", feel: 2 })];
  const r = I.happiest(es);
  assert.equal(r.ready, true);
  const wd = r.items.filter((x) => x.type === "weekday");
  assert.deepEqual(wd[0], { type: "weekday", key: 1, avg: 1.5, n: 2 });
  assert.equal(wd[wd.length - 1].key, 2);
  assert.equal(r.items.filter((x) => x.type === "kind")[0].key, "event");
});

test("lessons: 0, 1, many; newest 3; morals and solved mysteries", () => {
  assert.equal(I.lessons([]).need, 1);
  const one = I.lessons([P("2026-12-01", { review: rev("better", { lesson: "Slow down" }) })]);
  assert.equal(one.ready, true); assert.equal(one.items[0].type, "moral"); assert.equal(one.items[0].text, "Slow down");
  const es = [
    P("2026-12-01", { review: rev("better", { lesson: "a" }) }), P("2026-12-05", { kind: "question", answer: { text: "because", at: "x" } }),
    P("2026-12-03", { review: rev("better", { lesson: "b" }) }), P("2026-12-04", { review: rev("better", { lesson: "c" }) }),
    P("2026-12-06", { review: rev("better", { lesson: "z" }), status: "skipped" }), P("2026-12-07", { review: rev("better") }),
  ];
  const r = I.lessons(es);
  assert.deepEqual(r.items.map((x) => x.date), ["2026-12-05", "2026-12-04", "2026-12-03"]);
  assert.equal(r.items[0].type, "mystery");
});

test("titles pass through unchanged: 140 chars, script tag, emoji", () => {
  const long = "x".repeat(140), script = "<script>alert(1)</script>", emoji = "🔥🎉 party 👨‍👩‍👧";
  const es = [long, script, emoji].map((title, i) => P(`2026-12-0${i + 1}`, { title, review: rev("better", { lesson: "l" }) }));
  const r = I.lessons(es);
  assert.deepEqual(r.items.map((x) => x.title).sort(), [long, script, emoji].sort());
  assert.equal(r.items.find((x) => x.title === long).title.length, 140);
  assert.ok(I.recurring(es, [], T).ready);
});

test("deterministic and does not mutate input", () => {
  const es = [P(T, { title: "Garden", feel: 1, castIds: ["sam"] }), P(T, { title: "Garden", feel: 2, castIds: ["sam"] }), P(T, { title: "Garden", feel: 2, castIds: ["sam"] })];
  const snap = JSON.stringify(es);
  assert.deepEqual(I.ask(es, cast, T), I.ask(es, cast, T));
  assert.equal(JSON.stringify(es), snap);
});

test("a character who left the story (until set) can still be named", () => {
  const es = [1, 2, 3].map(() => P(T, { feel: 2, castIds: ["past"] }));
  assert.equal(I.bestCompany(es, cast).items[0].name, "Before");
});

test("weekStart and weekId (Monday weeks, ISO ids)", () => {
  assert.equal(I.weekStart("2026-12-07"), "2026-12-07");
  assert.equal(I.weekStart("2026-12-13"), "2026-12-07");
  assert.equal(I.weekStart("2026-12-14"), "2026-12-14");
  assert.equal(I.weekId("2026-12-07"), "2026-W50");
  assert.equal(I.weekId("2026-12-13"), "2026-W50");
  assert.equal(I.weekId("2026-12-14"), "2026-W51");
  assert.equal(I.weekId("2027-01-01"), "2026-W53");
  assert.equal(I.weekId("2024-12-30"), "2025-W01");
});

test("finale: needs 3 pages last week, once per week, no shaming", () => {
  const mon = "2026-12-14"; // last week = 2026-12-07 .. 2026-12-13
  assert.equal(I.finale([], [], mon, null), null);
  const two = [P("2026-12-08"), P("2026-12-09")];
  assert.equal(I.finale(two, cast, mon, null), null);
  const three = [P("2026-12-07"), P("2026-12-09"), P("2026-12-13"), P("2026-12-14"), P("2026-12-01")];
  const f = I.finale(three, cast, mon, null);
  assert.equal(f.weekId, "2026-W51");
  assert.equal(f.pages, 3);
  assert.equal(f.from, "2026-12-07"); assert.equal(f.to, "2026-12-13");
  assert.ok(f.ink > 0);
  assert.equal(f.road, null); assert.equal(f.closed, null); assert.equal(f.line, "steady");
  assert.equal(I.finale(three, cast, mon, "2026-W51"), null, "already seen this week");
  assert.ok(I.finale(three, cast, "2026-12-16", "2026-W50"), "Wednesday still shows once");
  assert.equal(I.finale(three, cast, "2026-12-10", null), null, "that week's own pages are not last week's");
});

test("finale: a road, a closed cliffhanger, planned scenes ignored, odd titles stay text", () => {
  const mon = "2026-12-14";
  const bad = '<script>alert(1)</script>' + "x".repeat(140);
  const es = [
    P("2026-12-08", { title: bad, kind: "decision", paths: paths("patient"), review: rev("better", { at: "2026-12-10T10:00:00Z" }) }),
    P("2026-12-09"), P("2026-12-10"), P("2026-12-11", { status: "planned" }),
  ];
  const f = I.finale(es, cast, mon, null);
  assert.equal(f.pages, 3);
  assert.equal(f.road.title, bad);
  assert.equal(f.road.chosen.type, "patient");
  assert.equal(f.closed.type, "review");
  assert.equal(f.line, "closed");
  assert.equal(I.finale(es.slice(0, 1).concat(es.slice(1, 3), [P("2026-12-12")]), cast, mon, null).pages, 4);
});
