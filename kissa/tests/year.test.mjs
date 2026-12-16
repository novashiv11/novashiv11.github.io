import { test } from "node:test";
import assert from "node:assert/strict";
import * as Y from "../js/year.js";

let n = 0;
const P = (date, extra = {}) => ({ id: `p${++n}`, title: `Page ${n}`, date, kind: "event", size: "minor", castIds: [], ...extra });
const cast = [{ id: "sam", name: "Sam Lee", type: "person" }, { id: "kim", name: "Kim", type: "pet" }];
const paths = (chosenId = "a") => ({ offered: [{ id: "a", text: "x", type: "bold" }, { id: "b", text: "y", type: "safe" }], chosenId });
const many = (k, f = () => ({})) => Array.from({ length: k }, (_, i) => P(`2026-${String((i % 12) + 1).padStart(2, "0")}-05`, f(i)));

test("thin data: fewer than 10 pages has no story", () => {
  const s = Y.yearStory(many(9), cast, 2026);
  assert.equal(s.ready, false); assert.deepEqual(s.cards, []); assert.equal(s.pages, 9);
  assert.deepEqual(Y.yearsAvailable(many(9)), []);
  assert.deepEqual(Y.yearStory([], [], 2026).cards, []);
});

test("plain 10 pages: cover, busiest, kinds and closing only (no empty cards), at least 3", () => {
  const s = Y.yearStory(many(10), [], 2026);
  assert.equal(s.ready, true);
  assert.deepEqual(s.cards.map((c) => c.id), ["cover", "busiest", "kinds", "closing"]);
  assert.ok(s.cards.length >= Y.MIN_CARDS);
});

test("planted and other years do not count", () => {
  const es = [...many(10), P("2025-12-31"), P("2027-01-01"), P("2026-03-03", { status: "planned" })];
  const s = Y.yearStory(es, [], 2026);
  assert.equal(s.pages, 10);
  assert.deepEqual(Y.yearsAvailable(es), ["2026"]);
});

test("busiest month, per-month counts and tie goes to the earlier month", () => {
  const es = [...many(10), P("2026-07-01"), P("2026-07-02"), P("2026-07-03")];
  const b = Y.yearStory(es, [], 2026).cards.find((c) => c.id === "busiest");
  assert.equal(b.month, 7); assert.equal(b.count, 4); assert.equal(b.perMonth.length, 12); assert.equal(b.perMonth[6], 4);
  const t = Y.yearStory(many(12), [], 2026).cards.find((c) => c.id === "busiest");
  assert.equal(t.month, 1);
});

test("kinds: top 3 by count, ties by id", () => {
  const es = [...many(4, () => ({ kind: "win" })), ...many(3, () => ({ kind: "fight" })), ...many(2, () => ({ kind: "thought" })), ...many(2, () => ({ kind: "note" }))];
  const k = Y.yearStory(es, [], 2026).cards.find((c) => c.id === "kinds");
  assert.deepEqual(k.items, [{ kind: "win", count: 4 }, { kind: "fight", count: 3 }, { kind: "note", count: 2 }]);
});

test("cast: only characters that exist, top 3, no names when the cast is missing", () => {
  const es = many(10, (i) => ({ castIds: i < 6 ? ["sam", "gone"] : i < 8 ? ["kim"] : [] }));
  const c = Y.yearStory(es, cast, 2026).cards.find((x) => x.id === "cast");
  assert.deepEqual(c.items.map((x) => [x.name, x.count]), [["Sam Lee", 6], ["Kim", 2]]);
  const none = Y.yearStory(es, [], 2026);
  assert.ok(!none.cards.some((x) => x.id === "cast"));
  assert.ok(!JSON.stringify(none).includes("Sam"));
});

test("forks: skipped at 0; counts faced, taken and the again share", () => {
  assert.ok(!Y.yearStory(many(10), [], 2026).cards.some((c) => c.id === "forks"));
  const es = many(10, (i) => (i < 4 ? { kind: "decision", paths: paths(i === 3 ? null : "a"), review: i < 2 ? { result: "better", again: i === 0 ? "yes" : "no" } : null } : {}));
  const f = Y.yearStory(es, [], 2026).cards.find((c) => c.id === "forks");
  assert.deepEqual(f, { id: "forks", faced: 4, taken: 3, again: 50 });
  const noRev = Y.yearStory(many(10, (i) => (i < 2 ? { paths: paths() } : {})), [], 2026).cards.find((c) => c.id === "forks");
  assert.equal(noRev.again, null);
});

test("felt: needs 5 felt pages; averages by month; happiest month", () => {
  assert.ok(!Y.yearStory(many(10, (i) => (i < 4 ? { feel: 2 } : {})), [], 2026).cards.some((c) => c.id === "felt"));
  const es = many(12, (i) => ({ feel: i === 2 ? 2 : i === 5 ? 1 : -1 }));
  const f = Y.yearStory(es, [], 2026).cards.find((c) => c.id === "felt");
  assert.equal(f.happiest, 3); assert.equal(f.happiestAvg, 2); assert.equal(f.months[5], 1); assert.equal(f.months.length, 12); assert.equal(f.felt, 12);
});

test("learned: up to 3 morals and answers as written", () => {
  const rv = (lesson) => ({ at: "2026-12-01T00:00:00Z", result: "better", what: "", lesson, again: null });
  const es = many(10, (i) => (i < 5 ? { review: rv(`Lesson ${i}`) } : i === 5 ? { kind: "question", answer: { text: "The river is green", at: "2026-12-01T00:00:00Z" } } : {}));
  const l = Y.yearStory(es, [], 2026).cards.find((c) => c.id === "learned");
  assert.equal(l.items.length, 3);
  assert.ok(l.items.every((x) => x.text && x.title));
  assert.ok(!Y.yearStory(many(10), [], 2026).cards.some((c) => c.id === "learned"));
});

test("determinism and no mutation", () => {
  const es = many(14, (i) => ({ feel: (i % 5) - 2, castIds: ["sam"], kind: i % 3 ? "win" : "note" }));
  const snap = JSON.stringify(es);
  assert.deepEqual(Y.yearStory(es, cast, 2026), Y.yearStory([...es].reverse(), cast, 2026));
  assert.equal(JSON.stringify(es), snap);
});

test("closing names the next year; offerYear windows", () => {
  const es = many(10);
  const c = Y.yearStory(es, [], 2026).cards.at(-1);
  assert.equal(c.id, "closing"); assert.equal(c.next, "2027");
  assert.equal(Y.offerYear(es, "2026-12-01"), "2026"); assert.equal(Y.offerYear(es, "2026-12-31"), "2026");
  assert.equal(Y.offerYear(es, "2026-11-30"), null);
  assert.equal(Y.offerYear(es, "2027-01-15"), "2026"); assert.equal(Y.offerYear(es, "2027-01-16"), null);
  assert.equal(Y.offerYear(many(9), "2026-12-10"), null);
});

test("initials", () => {
  assert.equal(Y.initials("Sam Lee"), "S.L."); assert.equal(Y.initials("kim"), "K."); assert.equal(Y.initials(""), "?");
  assert.equal(Y.initials("आरव शर्मा"), "आ.श.");
});

test("pictures: a card with up to 6 photo ids, newest pages first, only with 3 or more photos", () => {
  assert.ok(!Y.yearStory(many(10, (i) => (i < 2 ? { photoIds: [`p${i}`] } : {})), [], 2026).cards.some((c) => c.id === "pictures"));
  const es = many(12, (i) => ({ photoIds: i % 2 ? [`a${i}`, `b${i}`] : [] }));
  const s = Y.yearStory(es, [], 2026), c = s.cards.find((x) => x.id === "pictures");
  assert.equal(c.count, 12); assert.equal(c.ids.length, 6);
  assert.deepEqual(c.ids, ["a11", "b11", "a9", "b9", "a7", "b7"]);
  assert.equal(s.cards.at(-2).id, "pictures"); assert.equal(s.cards.at(-1).id, "closing");
  assert.deepEqual(Y.yearStory(es, [], 2026), Y.yearStory([...es].reverse(), [], 2026));
});

test("rules: a card only when rules were written that year, up to 3, newest first, retired ones left out", () => {
  const R = (id, createdAt, extra = {}) => ({ id, text: `Rule ${id} [[x]]`, status: "active", createdAt, ...extra });
  const rules = [R("a", "2026-02-01T10:00:00Z"), R("b", "2026-05-01T10:00:00Z"), R("c", "2026-07-01T10:00:00Z"), R("d", "2026-09-01T10:00:00Z"), R("old", "2025-12-31T10:00:00Z"), R("gone", "2026-03-01T10:00:00Z", { status: "retired" })];
  const s = Y.yearStory(many(10), [], 2026, rules);
  const c = s.cards.find((x) => x.id === "rules");
  assert.equal(c.count, 4); assert.deepEqual(c.items.map((i) => i.text), ["Rule d x", "Rule c x", "Rule b x"]);
  assert.deepEqual(s.cards.map((x) => x.id).filter((x) => x === "rules" || x === "closing"), ["rules", "closing"]);
  assert.ok(!Y.yearStory(many(10), [], 2026).cards.some((x) => x.id === "rules"));
  assert.ok(!Y.yearStory(many(10), [], 2026, [rules[4]]).cards.some((x) => x.id === "rules"));
});
