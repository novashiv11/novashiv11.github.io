import { test } from "node:test";
import assert from "node:assert/strict";

/** Local noon of a date, as ISO (keeps fixtures on the same local day in every time zone). */
const noon = (d) => new Date(`${d}T12:00:00`).toISOString();
import * as M from "../js/model.js";

const NOW = noon("2026-12-07");
const E = (o) => M.normalizeEntry({ title: "t", ...o }, NOW);

test("lists: 14 kinds in 3 groups, unique ids, story labels", () => {
  assert.equal(M.KINDS.length, 14);
  assert.equal(new Set(M.KINDS.map((k) => k.id)).size, 14);
  for (const k of M.KINDS) assert.ok(M.KIND_GROUPS.some((g) => g.id === k.group) && k.label && k.plain && k.emoji && k.hint);
  assert.equal(M.KINDS.find((k) => k.id === "question").label, "Mystery");
  assert.deepEqual(M.CAST_TYPES.map((c) => c.id), ["person", "pet", "interest", "job", "place", "group", "other"]);
  assert.equal(M.CAST_TYPES.find((c) => c.id === "interest").group, "Subplots");
  assert.equal(M.AREAS.length, 11);
  assert.deepEqual(M.FEELS.map((f) => f.value), [-2, -1, 0, 1, 2]);
  assert.deepEqual(M.RESULTS.map((r) => r.id), ["better", "as-expected", "mixed", "worse"]);
  assert.deepEqual(M.RECALL_DAYS, [1, 3, 7, 21, 60, 180]);
});

test("today, addDays, daysBetween, validDate", () => {
  assert.match(M.today(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(M.today(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
  assert.equal(M.addDays("2024-02-28", 1), "2024-02-29");
  assert.equal(M.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(M.addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(M.daysBetween("2025-12-07", "2026-12-07"), 365);
  assert.equal(M.validDate("2026-02-29"), null);
  assert.equal(M.validDate("2024-02-29"), "2024-02-29");
  assert.equal(M.validDate("7/12/2026"), null);
});

test("newId is unique and string", () => {
  const a = M.newId(), b = M.newId();
  assert.equal(typeof a, "string");
  assert.notEqual(a, b);
});

test("monthLabel via Intl, injectable formatter", () => {
  assert.equal(M.monthLabel("2026-12"), "December 2026");
  assert.equal(M.monthLabel("bad"), "bad");
  assert.ok(M.monthLabel("2026-12", "es").toLowerCase().includes("diciembre"));
});

test("normalizeEntry: empty title throws, defaults, clamps, enums", () => {
  assert.throws(() => M.normalizeEntry({ title: "   " }), /title/);
  assert.throws(() => M.normalizeEntry(null), /title/);
  const e = M.normalizeEntry({ title: "  Hi  ", kind: "nope", size: "huge", feel: 7, area: "space", junk: 1 }, NOW);
  assert.equal(e.title, "Hi");
  assert.equal(e.kind, "event");
  assert.equal(e.size, "minor");
  assert.equal(e.feel, null);
  assert.equal(e.area, null);
  assert.equal(e.date, M.today(NOW));
  assert.equal(e.junk, undefined);
  assert.deepEqual([e.castIds, e.tags, e.pros, e.cons, e.body, e.reframe], [[], [], [], [], "", ""]);
  assert.equal(e.createdAt, NOW);
  assert.equal(e.updatedAt, NOW);
  assert.equal(M.normalizeEntry({ title: "x".repeat(200) }).title.length, 140);
  assert.equal(M.normalizeEntry({ title: "x", feel: "-1" }).feel, -1);
  assert.equal(M.normalizeEntry({ title: "x", feel: 1.5 }).feel, null);
  assert.equal(M.normalizeEntry({ title: "x", body: "b".repeat(5000) }).body.length, 4000);
});

test("normalizeEntry keeps valid id/createdAt, replaces invalid ones", () => {
  const e = M.normalizeEntry({ id: "abc", title: "x", createdAt: "2025-01-01T00:00:00.000Z" }, NOW);
  assert.equal(e.id, "abc");
  assert.equal(e.createdAt, "2025-01-01T00:00:00.000Z");
  const f = M.normalizeEntry({ id: 5, title: "x", createdAt: "yesterday" }, NOW);
  assert.notEqual(f.id, 5);
  assert.equal(f.createdAt, NOW);
});

test("normalizeEntry: unicode/emoji titles are clamped by code point", () => {
  const e = M.normalizeEntry({ title: "🍕".repeat(150) });
  assert.equal(Array.from(e.title).length, 140);
  assert.ok(!/[\uD800-\uDBFF]$/.test(e.title));
  assert.equal(M.normalizeEntry({ title: "किस्सा 🎉" }).title, "किस्सा 🎉");
});

test("normalizeEntry: decision/fight only on their kind", () => {
  const d = E({ kind: "decision", decision: { chose: " A ", reviewBy: "2027-01-07", extra: 1 }, fight: { about: "x" } });
  assert.deepEqual(d.decision, { options: "", chose: "A", why: "", expect: "", reviewBy: "2027-01-07" });
  assert.equal(d.fight, undefined);
  const f = E({ kind: "fight", fight: { resolved: "true", about: "rent" }, decision: { chose: "x" } });
  assert.equal(f.fight.resolved, true);
  assert.equal(f.decision, undefined);
  assert.equal(E({ kind: "event", decision: { chose: "x" } }).decision, undefined);
  assert.equal(E({ kind: "decision", decision: { reviewBy: "soon" } }).decision.reviewBy, null);
});

test("normalizeEntry: tags, castIds, pros/cons lists", () => {
  const e = E({ tags: " a, #b ,A,, 🎉 ", castIds: ["c1", "c1", "", 3, "c2"], pros: ["  one ", "one", "", "p".repeat(300)], cons: "x\ny" });
  assert.deepEqual(e.tags, ["a", "b", "🎉"]);
  assert.deepEqual(e.castIds, ["c1", "c2"]);
  assert.deepEqual(e.pros, ["one", "p".repeat(200)]);
  assert.deepEqual(e.cons, ["x", "y"]);
  assert.equal(E({ pros: Array.from({ length: 30 }, (_, i) => `p${i}`) }).pros.length, 20);
});

test("normalizeEntry: reframe only on setback/oops/thought/fight, ≤1000", () => {
  assert.equal(E({ kind: "oops", reframe: " kinder " }).reframe, "kinder");
  assert.equal(E({ kind: "event", reframe: "x" }).reframe, "");
  assert.equal(E({ kind: "thought", reframe: "r".repeat(1500) }).reframe.length, 1000);
});

test("normalizeReview, normalizeAnswer, normalizeRecall", () => {
  const r = M.normalizeReview({ result: "great", again: "sure", lesson: " L " }, NOW);
  assert.deepEqual(r, { at: NOW, result: "as-expected", what: "", lesson: "L", again: null });
  assert.equal(M.normalizeReview({ result: "worse", again: "no" }).result, "worse");
  const e = E({ review: { result: "better" }, answer: { text: "a".repeat(5000) } });
  assert.equal(e.review.result, "better");
  assert.equal(e.answer.text.length, 5000);
  assert.equal(E({ answer: { text: "  " } }).answer, undefined);
  assert.deepEqual(M.normalizeRecall({ box: 9, due: "x", n: -1 }, NOW), { box: 5, due: M.today(NOW), n: 0 });
  assert.deepEqual(E({ recall: { box: 2, due: "2027-01-01", n: 3, at: "junk" } }).recall, { box: 2, due: "2027-01-01", n: 3 });
});

test("normalizeCast: empty name throws, defaults, clamps", () => {
  assert.throws(() => M.normalizeCast({ name: "" }), /name/);
  const c = M.normalizeCast({ name: " Sam ", type: "alien", since: "2020-13-01", archived: 1, x: 1 }, NOW);
  assert.equal(c.name, "Sam");
  assert.equal(c.type, "person");
  assert.equal(c.since, null);
  assert.equal(c.archived, true);
  assert.equal(c.x, undefined);
  assert.equal(M.normalizeCast({ name: "n".repeat(100) }).name.length, 80);
  assert.equal(M.normalizeCast({ name: "Chess", type: "interest" }).type, "interest");
});

test("normalizeSetting", () => {
  assert.deepEqual(M.normalizeSetting({ key: "theme", value: "neon" }), { key: "theme", value: "system" });
  assert.deepEqual(M.normalizeSetting({ key: "theme", value: "dark" }), { key: "theme", value: "dark" });
  assert.equal(M.normalizeSetting({ key: "x", value: { a: 1 } }), null);
  assert.equal(M.normalizeSetting({ value: 1 }), null);
});

test("guessKind: SPEC QC8 cases and edges", () => {
  const cases = {
    "Why do socks vanish?": "question", "ugh, locked myself out": "oops", "Should I take the course": "decision",
    "argued with the neighbour upstairs": "fight", "I always get tired at 3pm": "pattern", "I think tea beats coffee": "thought",
    "TIL snails sleep for years": "curiosity", "finally fixed the bike": "win", "Lunch with Sam": "event",
    "🍕": "event", "": "event", "I won't go": "event", "until tomorrow": "event", "tea vs coffee": "decision",
    "Oops, salt in tea": "oops", "did you know octopuses have 3 hearts": "curiosity",
  };
  for (const [t, k] of Object.entries(cases)) assert.equal(M.guessKind(t), k, t);
});

const D = (id, date, extra = {}) => ({ id, title: id, date, createdAt: `${date}T10:00:00.000Z`, kind: "event", castIds: [], tags: [], ...extra });

test("dueReviews: boundary = today, oldest first, reviewed excluded", () => {
  const list = [
    D("a", "2026-01-01", { kind: "decision", decision: { reviewBy: "2026-12-07" } }),
    D("b", "2026-01-01", { kind: "decision", decision: { reviewBy: "2026-12-08" } }),
    D("c", "2026-01-01", { kind: "decision", decision: { reviewBy: "2026-11-01" } }),
    D("d", "2026-01-01", { kind: "decision", decision: { reviewBy: "2026-10-01" }, review: { result: "better" } }),
    D("e", "2026-01-01", { kind: "decision", decision: { reviewBy: null } }),
  ];
  assert.deepEqual(M.dueReviews(list, "2026-12-07").map((e) => e.id), ["c", "a"]);
  assert.deepEqual(M.dueReviews([], "2026-12-07"), []);
});

test("openLoops", () => {
  const list = [
    D("q1", "2026-02-01", { kind: "question" }),
    D("q2", "2026-01-01", { kind: "question" }),
    D("q3", "2026-01-01", { kind: "question", answer: { text: "yes", at: NOW } }),
    D("f1", "2026-01-01", { kind: "fight", fight: { resolved: false } }),
    D("f2", "2026-01-01", { kind: "fight", fight: { resolved: true } }),
    D("r", "2026-01-01", { kind: "decision", decision: { reviewBy: "2026-12-01" } }),
  ];
  const l = M.openLoops(list, "2026-12-07");
  assert.deepEqual(l.openQuestions.map((e) => e.id), ["q2", "q1"]);
  assert.deepEqual(l.unresolvedFights.map((e) => e.id), ["f1"]);
  assert.deepEqual(l.dueReviews.map((e) => e.id), ["r"]);
  assert.equal(l.total, 4);
});

test("dueLessons and nextRecall", () => {
  const list = [
    D("a", "2026-01-01", { review: { at: noon("2026-12-06"), lesson: "L1" } }), // first due 12-07
    D("b", "2026-01-01", { review: { at: noon("2026-12-07"), lesson: "L2" } }), // due 12-08
    D("c", "2026-01-01", { review: { at: noon("2026-01-01"), lesson: "" } }),
    D("d", "2026-01-01", { review: { at: noon("2026-01-01"), lesson: "L4" }, recall: { box: 2, due: "2026-12-01", n: 2 } }),
    D("e", "2026-01-01", { review: { at: noon("2026-01-01"), lesson: "L5" }, recall: { box: 3, due: "2027-01-01", n: 3 } }),
  ];
  assert.deepEqual(M.dueLessons(list, "2026-12-07").map((e) => e.id), ["d", "a"]);
  assert.deepEqual(M.nextRecall(undefined, true, "2026-12-07"), { box: 1, due: "2026-12-10", n: 1 });
  assert.deepEqual(M.nextRecall({ box: 2, due: "x", n: 4 }, true, "2026-12-07"), { box: 3, due: "2026-12-28", n: 5 });
  assert.deepEqual(M.nextRecall({ box: 5, n: 1 }, true, "2026-12-07"), { box: 5, due: M.addDays("2026-12-07", 180), n: 2 });
  assert.deepEqual(M.nextRecall({ box: 4, n: 1 }, false, "2026-12-07"), { box: 0, due: "2026-12-08", n: 2 });
});

test("filterEntries: q over nested text, filters, groups", () => {
  const list = [
    D("a", "2026-01-01", { title: "Dinner", kind: "decision", decision: { options: "Stay or GO", chose: "", why: "", expect: "", reviewBy: null }, area: "work" }),
    D("b", "2026-01-02", { title: "Rent", kind: "fight", fight: { about: "the BILL", myPart: "", resolved: false, howResolved: "" }, castIds: ["c1"], size: "major" }),
    D("c", "2026-01-03", { title: "Pizza 🍕", tags: ["food"], pros: ["cheap"], answer: { text: "Mozzarella" } }),
    D("d", "2026-01-04", { kind: "question", title: "Why?" }),
  ];
  const ids = (f) => M.filterEntries(list, f).map((e) => e.id);
  assert.deepEqual(ids({ q: "go" }), ["a"]);
  assert.deepEqual(ids({ q: "bill" }), ["b"]);
  assert.deepEqual(ids({ q: "🍕" }), ["c"]);
  assert.deepEqual(ids({ q: "FOOD cheap" }), ["c"]);
  assert.deepEqual(ids({ q: "mozzarella" }), ["c"]);
  assert.deepEqual(ids({ q: "zzz" }), []);
  assert.deepEqual(ids({ q: "  " }), ["a", "b", "c", "d"]);
  assert.deepEqual(ids({ kind: "fight" }), ["b"]);
  assert.deepEqual(ids({ kind: "mind" }), ["d"]);
  assert.deepEqual(ids({ kind: "happened" }), ["b", "c"]);
  assert.deepEqual(ids({ kind: "all", area: "work" }), ["a"]);
  assert.deepEqual(ids({ castId: "c1", size: "major" }), ["b"]);
});

test("filterEntries: accent/case-insensitive search in es, hi, ar", () => {
  const list = [
    D("es", "2026-01-01", { title: "Café con mi Suegra en Árbol" }),
    D("hi", "2026-01-02", { title: "किस्सा", body: "आज चाचा के साथ खाना" }),
    D("ar", "2026-01-03", { title: "حكاية", body: "ذهبت إلى المَدْرَسَة" }),
    D("mix", "2026-01-04", { title: "Aaj office mein मीटिंग thi" }),
  ];
  const ids = (q) => M.filterEntries(list, { q }).map((e) => e.id);
  assert.deepEqual(ids("cafe suegra"), ["es"]);
  assert.deepEqual(ids("ÁRBOL"), ["es"]);
  assert.deepEqual(ids("चाचा"), ["hi"]);
  assert.deepEqual(ids("किस्सा"), ["hi"]);
  assert.deepEqual(ids("कस"), []); // vowel signs are letters, not accents
  assert.deepEqual(ids("مدرسة"), ["ar"]);
  assert.deepEqual(ids("حكاية"), ["ar"]);
  assert.deepEqual(ids("मीटिंग OFFICE"), ["mix"]);
  assert.equal(M.fold("Ñandú"), "nandu");
});

test("sortEntries and groupByMonth across years", () => {
  const list = [
    D("a", "2025-12-31", { createdAt: "2025-12-31T09:00:00.000Z" }),
    D("b", "2026-01-01"),
    D("c", "2026-01-01", { createdAt: "2026-01-02T09:00:00.000Z" }),
    D("d", "2025-12-01"),
  ];
  assert.deepEqual(M.sortEntries(list).map((e) => e.id), ["c", "b", "a", "d"]);
  const g = M.groupByMonth(list);
  assert.deepEqual(g.map((x) => x.month), ["2026-01", "2025-12"]);
  assert.equal(g[0].label, "January 2026");
  assert.deepEqual(g[1].entries.map((e) => e.id), ["a", "d"]);
  assert.equal(M.groupByMonth(list, (m) => `M${m}`)[0].label, "M2026-01");
  assert.deepEqual(M.groupByMonth([]), []);
});

test("castStats", () => {
  const list = [
    D("a", "2026-03-01", { castIds: ["c"], feel: 2 }),
    D("b", "2026-01-01", { castIds: ["c"], kind: "fight", fight: { resolved: false }, feel: -1 }),
    D("x", "2026-02-01", { castIds: ["z"] }),
  ];
  assert.deepEqual(M.castStats("c", list), { count: 2, fights: 1, unresolved: 1, avgFeel: 0.5, first: "2026-01-01", last: "2026-03-01" });
  assert.deepEqual(M.castStats("none", list), { count: 0, fights: 0, unresolved: 0, avgFeel: null, first: null, last: null });
});

test("insights on 0 entries", () => {
  const i = M.insights([], [], "2026-12-07");
  assert.equal(i.total, 0);
  assert.equal(i.decisions.total, 0);
  assert.deepEqual([i.feelByMonth, i.fightsByCast, i.chapters, i.lessons, i.areaCounts, i.topInterests], [[], [], [], [], [], []]);
  assert.deepEqual(i.questions, { total: 0, answered: 0, open: 0 });
});

test("insights with data", () => {
  const cast = [{ id: "s", name: "Sam", type: "person" }, { id: "ch", name: "Chess", type: "interest" }];
  const list = [
    D("d1", "2026-05-01", { kind: "decision", decision: { reviewBy: "2026-06-01" }, review: { result: "better", again: "yes", lesson: "Go", at: NOW } }),
    D("d2", "2026-05-02", { kind: "decision", decision: { reviewBy: "2026-06-01" } }),
    D("d3", "2026-05-03", { kind: "decision", decision: { reviewBy: null }, review: { result: "worse", again: "no", lesson: "" } }),
    D("f1", "2025-04-01", { kind: "fight", fight: { resolved: false }, castIds: ["s", "gone"], size: "major", feel: -2, area: "home" }),
    D("f2", "2026-04-01", { kind: "fight", fight: { resolved: true }, castIds: ["s"], size: "major", feel: 1, area: "home" }),
    D("q", "2026-04-02", { kind: "question", castIds: ["ch"], answer: { text: "a" }, area: "fun" }),
    D("fut", "2027-01-01", { feel: 2 }),
  ];
  const i = M.insights(list, cast, "2026-12-07");
  assert.equal(i.total, 7);
  assert.equal(i.majors, 2);
  assert.deepEqual(i.decisions, { total: 3, reviewed: 2, pending: 1, due: 1, better: 1, asExpected: 0, mixed: 0, worse: 1, wouldAgain: 1, againAnswered: 2 });
  assert.deepEqual(i.feelByMonth.map((m) => [m.month, m.avg, m.n]), [["2025-04", -2, 1], ["2026-04", 1, 1]]);
  assert.deepEqual(i.fightsByCast, [{ castId: "s", name: "Sam", count: 2, unresolved: 1 }]);
  assert.deepEqual(i.chapters.map((c) => [c.year, c.entries.map((e) => e.id)]), [["2026", ["f2"]], ["2025", ["f1"]]]);
  assert.deepEqual(i.lessons, [{ entryId: "d1", title: "d1", lesson: "Go", date: "2026-05-01" }]);
  assert.deepEqual(i.areaCounts.map((a) => [a.area, a.count]), [["home", 2], ["fun", 1]]);
  assert.deepEqual(i.questions, { total: 1, answered: 1, open: 0 });
  assert.deepEqual(i.topInterests, [{ castId: "ch", name: "Chess", count: 1 }]);
});

test("feelByMonth keeps only the last 12 months with data", () => {
  const list = Array.from({ length: 15 }, (_, k) => D(`m${k}`, M.addDays("2025-01-15", k * 31), { feel: 0 }));
  const f = M.insights(list, [], "2026-12-07").feelByMonth;
  assert.equal(f.length, 12);
  assert.ok(f[0].month < f[11].month);
});

test("parseBackup: refuses non-kissa, skips and counts bad rows, file updatedAt kept", () => {
  assert.throws(() => M.parseBackup({ app: "other" }), /not-kissa/);
  assert.throws(() => M.parseBackup(null), /not-kissa/);
  assert.throws(() => M.parseBackup({ app: "kissa", schema: 9 }), /newer-schema/);
  const b = M.parseBackup({
    app: "kissa", schema: 1,
    entries: [{ id: "a", title: "ok", updatedAt: "2025-01-01T00:00:00.000Z" }, { id: "b", title: "" }, "junk", { id: "a", title: "dup wins" }],
    cast: [{ id: "c", name: "Sam" }, { name: "" }],
    settings: [{ key: "theme", value: "dark" }, { key: "x", value: [] }],
  }, NOW);
  assert.equal(b.entries.length, 1);
  assert.equal(b.entries[0].title, "dup wins");
  assert.equal(b.cast.length, 1);
  assert.deepEqual(b.settings, [{ key: "theme", value: "dark" }]);
  assert.equal(b.skipped, 4);
  const one = M.parseBackup({ app: "kissa", entries: [{ id: "a", title: "x", updatedAt: "2025-01-01T00:00:00.000Z" }] });
  assert.equal(one.entries[0].updatedAt, "2025-01-01T00:00:00.000Z");
  // a v1 backup (old kinds, no pros/cons/answer) imports cleanly
  const v1 = M.parseBackup({ app: "kissa", schema: 1, entries: [{ id: "v", title: "old", kind: "win", tags: ["x"] }] });
  assert.equal(v1.entries[0].kind, "win");
  assert.deepEqual(v1.entries[0].pros, []);
});

test("storage error messages are friendly", () => {
  assert.equal(M.storageErrorMessage({ name: "QuotaExceededError" }), M.MESSAGES.quota);
  assert.equal(M.storageErrorMessage(new Error("no-indexeddb")), M.MESSAGES.noDb);
  assert.equal(M.storageErrorMessage(new Error("not-kissa")), M.MESSAGES.notKissa);
  assert.equal(M.storageErrorMessage(new Error("weird DOMException text")), M.MESSAGES.save);
  assert.equal(M.isQuotaError(null), false);
});

test("seededRandom is deterministic", () => {
  const a = M.seededRandom("2026-12-07"), b = M.seededRandom("2026-12-07");
  assert.equal(a(), b());
  assert.notEqual(M.seededRandom("x")(), M.seededRandom("y")());
});

import { guessKind as gk } from "../js/model.js";
import { test as t2 } from "node:test";
import assert2 from "node:assert/strict";
t2("guessKind: a choice beats a question", () => {
  assert2.equal(gk("Should I take the new job or stay where I am?"), "decision");
  assert2.equal(gk("Tea or coffee?"), "decision");
  assert2.equal(gk("Naukri chhodun ya rukun?"), "decision");
  assert2.equal(gk("Why is the sky blue?"), "question");
});

test("guessKind: Hinglish and Hindi feelings and choices", () => {
  const cases = { "Mera din accha tha": "win", "aaj maza aaya": "win", "आज का दिन अच्छा था": "win", "Bura din tha yaar": "setback", "bahut udaas hoon": "setback", "बुरा दिन": "setback",
    "Aaj ladai ho gayi": "fight", "Bhai se jhagda hua": "fight", "Job chhodun ya nahi, kya karun": "decision", "kya karun": "decision", "क्या करूँ": "decision",
    "Aaj maine kuch naya seekha": "curiosity", "Learned that tea needs less time": "curiosity", "Had a fight with Sam": "fight", "Should I move?": "decision", "Today I walked": "event" };
  for (const [text, kind] of Object.entries(cases)) assert.equal(M.guessKind(text), kind, text);
});

test("normalizeRule: text required and clamped, sources cleaned, active rules always have a schedule, retired ones do not", () => {
  assert.throws(() => M.normalizeRule({ text: "   " }), /text/);
  assert.equal(M.normalizeRule({ text: "x".repeat(900) }).text.length, 500);
  const r = M.normalizeRule({ text: "Sleep on it", sources: [{ id: "p1", field: "lesson" }, { id: "p1", field: "lesson" }, { id: "../x" }, { id: "p2", field: "nope" }, "junk", null], recall: { box: 99, due: "never", n: -1 } }, NOW);
  assert.deepEqual(r.sources, [{ id: "p1", field: "lesson" }, { id: "p2", field: "" }]);
  assert.equal(r.status, "active"); assert.deepEqual(r.recall, { box: 5, due: "2026-12-07", n: 0 });
  assert.equal(M.normalizeRule({ text: "t" }, NOW).recall.due, "2026-12-08");
  const old = M.normalizeRule({ text: "Old", status: "retired", retiredAt: "2026-03-01", changedBy: "b1", recall: { box: 1 } }, NOW);
  assert.equal(old.status, "retired"); assert.equal(old.retiredAt, "2026-03-01"); assert.equal(old.changedBy, "b1"); assert.ok(!("recall" in old));
  assert.equal(M.normalizeRule({ text: "t", status: "wizard" }, NOW).status, "active");
  assert.equal(M.normalizeRule({ text: "t", sources: Array.from({ length: 40 }, (_, i) => ({ id: `p${i}` })) }, NOW).sources.length, 20);
});

test("the belief kind: before, after and the rule it retires; other kinds have none", () => {
  const e = E({ kind: "belief", title: "Slow mornings", belief: { before: "Early is best", after: "Slow is fine", ruleId: "r1" } });
  assert.deepEqual(e.belief, { before: "Early is best", after: "Slow is fine", ruleId: "r1" });
  assert.deepEqual(E({ kind: "belief" }).belief, { before: "", after: "", ruleId: null });
  assert.deepEqual(E({ kind: "belief", belief: { ruleId: "has space" } }).belief.ruleId, null);
  assert.ok(!("belief" in E({ kind: "event", belief: { before: "x" } })));
  const k = M.kindOf("belief"); assert.ok(k.emoji && k.label && k.plain && k.hint && k.group === "mind");
});

test("parseBackup: rules are read (schema 3), repaired and counted; older files have none", () => {
  const b = M.parseBackup({ app: "kissa", schema: 3, entries: [], cast: [], settings: [], rules: [{ id: "r1", text: "Keep it simple", sources: [{ id: "p1", field: "lesson" }], createdAt: "2026-01-01T10:00:00.000Z" }, { id: "r2", text: "" }, "junk"] });
  assert.equal(b.rules.length, 1); assert.equal(b.rules[0].createdAt, "2026-01-01T10:00:00.000Z"); assert.equal(b.skipped, 2);
  assert.deepEqual(M.parseBackup({ app: "kissa", schema: 2, entries: [] }).rules, []);
  assert.deepEqual(M.parseBackup({ app: "kissa", entries: [] }).rules, []);
});
