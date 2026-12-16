import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../js/recall.js";
import * as RU from "../js/rules.js";
import * as M from "../js/model.js";

const rule = (id, due, extra = {}) => ({ id, text: `Rule ${id}`, sources: [], status: "active", recall: { box: 0, due, n: 0 }, ...extra });
const lesson = (id, at, extra = {}) => ({ id, kind: "event", title: id, date: at.slice(0, 10), review: { at: `${at}T10:00:00.000Z`, lesson: "L", result: "better" }, ...extra });
const solved = (id, at, extra = {}) => ({ id, kind: "question", title: id, date: at, answer: { text: "A", at: `${at}T10:00:00.000Z` }, ...extra });

test("steps: 1, 3, 7, 21, 60, 180 days, the same as the lesson deck", () => {
  assert.deepEqual(R.STEPS, [1, 3, 7, 21, 60, 180]);
  assert.deepEqual(R.STEPS, M.RECALL_DAYS);
});

test("start: the first card comes tomorrow, whatever the clock type", () => {
  assert.deepEqual(R.start("2026-03-01"), { box: 0, due: "2026-03-02", n: 0 });
  assert.equal(R.start(new Date(2026, 0, 31, 23, 59)).due, "2026-02-01");
  assert.equal(R.start(new Date(2026, 11, 31, 8)).due, "2027-01-01");
});

test("advance: yes climbs 1,3,7,21,60,180 and then stays at 180; n counts the yeses", () => {
  let s = R.start("2026-01-01"), day = "2026-01-02";
  const gaps = [];
  for (let i = 0; i < 8; i++) { s = R.advance(s, "yes", day); gaps.push(M.daysBetween(day, s.due)); day = s.due; }
  assert.deepEqual(gaps, [3, 7, 21, 60, 180, 180, 180, 180]);
  assert.equal(s.box, 5); assert.equal(s.n, 8);
});

test("advance: not sure repeats the same step (same gap, same box, n unchanged)", () => {
  let s = { box: 3, due: "2026-05-01", n: 4 };
  s = R.advance(s, "unsure", "2026-05-01");
  assert.deepEqual(s, { box: 3, due: "2026-05-22", n: 4 });
  s = R.advance(R.start("2026-01-01"), "unsure", "2026-01-02");
  assert.deepEqual(s, { box: 0, due: "2026-01-03", n: 0 });
});

test("advance: changed my mind goes back to the first step; late answers count from the day answered", () => {
  assert.deepEqual(R.advance({ box: 4, due: "2026-05-01", n: 6 }, "changed", "2026-06-10"), { box: 0, due: "2026-06-11", n: 6 });
  assert.equal(R.advance({ box: 1, due: "2026-05-01", n: 1 }, "yes", "2026-09-01").due, "2026-09-08"); // 7 days after answering, not after it was due
});

test("advance: junk state is repaired, not trusted", () => {
  assert.deepEqual(R.advance(null, "yes", "2026-01-01"), { box: 1, due: "2026-01-04", n: 1 });
  assert.deepEqual(R.advance({ box: 99, n: -3 }, "yes", "2026-01-01"), { box: 5, due: "2026-06-30", n: 1 });
  assert.deepEqual(R.advance({ box: "x" }, "unsure", "2026-01-01"), { box: 0, due: "2026-01-02", n: 0 });
});

test("dueItems: rules, solved mysteries and lessons; not retired rules, not the future, not planned pages", () => {
  const data = {
    rules: [rule("a", "2026-06-02"), rule("b", "2026-06-10"), { id: "c", text: "old", status: "retired", sources: [] }],
    entries: [solved("q1", "2026-05-01"), solved("q2", "2026-06-01"), lesson("l1", "2026-05-20"), { ...lesson("l2", "2026-05-01"), status: "planned" }, { id: "open", kind: "question", title: "open", date: "2026-05-01" }],
  };
  const got = R.dueItems(data, "2026-06-05").map((x) => `${x.type}:${x.id}:${x.due}`);
  assert.deepEqual(got, ["mystery:q1:2026-05-02", "lesson:l1:2026-05-21", "mystery:q2:2026-06-02", "rule:a:2026-06-02"].sort((x, y) => x.split(":")[2].localeCompare(y.split(":")[2]) || ["rule", "mystery", "lesson"].indexOf(x.split(":")[0]) - ["rule", "mystery", "lesson"].indexOf(y.split(":")[0])));
  assert.deepEqual(R.dueItems(data, "2026-05-01"), []); // nothing is due: nothing to show
  assert.deepEqual(R.dueItems({}, "2026-05-01"), []);
});

test("dueItems: a page's own recall state wins; a lesson that became a rule is not asked twice", () => {
  const data = { rules: [], entries: [solved("q", "2026-05-01", { recall: { box: 2, due: "2026-07-01", n: 2 } }), lesson("l", "2026-05-01", { recall: { box: 1, due: "2026-06-04", n: 1 } })] };
  assert.deepEqual(R.dueItems(data, "2026-06-05").map((x) => x.id), ["l"]);
  const withRule = { ...data, rules: [rule("r", "2026-06-05", { sources: [{ id: "l", field: "lesson" }] })] };
  assert.deepEqual(R.dueItems(withRule, "2026-06-05").map((x) => `${x.type}:${x.id}`), ["rule:r"]);
});

test("pickToday: the most overdue first; one card a day; nothing when nothing is due", () => {
  const data = { rules: [rule("late", "2026-06-01"), rule("later", "2026-06-04")], entries: [] };
  assert.equal(R.pickToday(data, "2026-06-05", null).id, "late");
  assert.equal(R.pickToday(data, "2026-06-05", "2026-06-05"), null); // already dealt with today
  assert.equal(R.pickToday(data, "2026-06-05", "2026-06-04").id, "late"); // yesterday's does not count
  assert.equal(R.pickToday(data, "2026-05-30", null), null);
});

test("injectable clock: Date, ISO string, ms and plain day all give the same day", () => {
  const d = new Date(2026, 5, 5, 13, 0);
  assert.equal(R.dayOf(d), "2026-06-05"); assert.equal(R.dayOf(d.getTime()), "2026-06-05"); assert.equal(R.dayOf("2026-06-05"), "2026-06-05");
  const data = { rules: [rule("a", "2026-06-05")], entries: [] };
  assert.equal(R.pickToday(data, d, null).id, "a");
  assert.equal(R.pickToday(data, new Date(2026, 5, 4, 23, 59), null), null);
});

test("a year on a mocked clock: never two cards a day, every answer follows the schedule, skipping loses nothing", () => {
  let rules = [RU.handWritten("Sleep on it", "2026-01-01"), RU.handWritten("Drink water", "2026-01-01")];
  const log = [];
  let last = null;
  const day = (i) => M.addDays("2026-01-01", i);
  for (let i = 0; i < 400; i++) {
    const now = day(i), pick = R.pickToday({ rules, entries: [] }, now, last);
    if (!pick) continue;
    last = now;
    const r = rules.find((x) => x.id === pick.id);
    const how = i % 11 === 0 ? "skip" : i % 7 === 0 ? "unsure" : "yes";
    log.push([now, pick.id, how]);
    if (how !== "skip") { const next = R.advance(r.recall, how, now); assert.ok(next.due > now); rules = rules.map((x) => (x.id === r.id ? { ...x, recall: next } : x)); }
  }
  assert.equal(new Set(log.map((l) => l[0])).size, log.length, "one card per day at most");
  assert.ok(log.length >= 10 && log.length <= 120, `${log.length} cards in 400 days`);
  for (const r of rules) assert.ok(r.recall.box >= 3, `rule reached box ${r.recall.box}`);
});

test("rules helpers: promote, merge keeps every source, retire links the page, split orders", () => {
  const e = { id: "p1", title: "P", review: { lesson: "Slow is fine", at: "2026-01-01T10:00:00.000Z" }, reframe: "Funny later" };
  assert.deepEqual(RU.promotable(e), [{ field: "lesson", text: "Slow is fine" }, { field: "reframe", text: "Funny later" }]);
  assert.deepEqual(RU.promotable({ id: "x" }), []);
  const a = RU.fromPage(e, "lesson", "Slow is fine", "2026-02-01");
  assert.deepEqual(a.sources, [{ id: "p1", field: "lesson" }]); assert.equal(a.recall.due, "2026-02-02");
  assert.equal(RU.promotedFrom([a], "p1", "lesson").id, a.id); assert.equal(RU.promotedFrom([a], "p1", "reframe"), null);
  const b = { ...RU.handWritten("Rest", "2026-02-01"), sources: [{ id: "p2", field: "" }, { id: "p1", field: "lesson" }] };
  const m = RU.merge(a, b, "Slow and rested");
  assert.equal(m.id, a.id); assert.equal(m.text, "Slow and rested"); assert.deepEqual(m.sources, [{ id: "p1", field: "lesson" }, { id: "p2", field: "" }]);
  const r = RU.retire(m, "belief1", "2026-03-03");
  assert.equal(r.status, "retired"); assert.equal(r.changedBy, "belief1"); assert.equal(r.retiredAt, "2026-03-03"); assert.ok(!("recall" in r)); assert.equal(r.text, m.text);
  assert.equal(RU.retire(m, "", "2026-03-03").changedBy, null);
  const s = RU.split([{ ...a, createdAt: "2026-01-01T00:00:00Z" }, { ...b, createdAt: "2026-02-01T00:00:00Z" }, { ...r, id: "z", createdAt: "x" }]);
  assert.deepEqual(s.live.map((x) => x.id), [b.id, a.id]); assert.deepEqual(s.gone.map((x) => x.id), ["z"]);
});
