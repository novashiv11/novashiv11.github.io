// 2.4 People: date maths (incl. 29 Feb on non-leap years), the cast row's new fields, last scene, Today lines, the arc, search, backup.
import test from "node:test";
import assert from "node:assert/strict";
import * as P from "../js/people.js";
import * as M from "../js/model.js";
import { buildIndex, query } from "../js/search.js";
import * as I from "../js/i18n.js";

const day = (m, d, y = null, kind = "birthday", label = "") => ({ kind, label, m, d, y });

test("occurrence: 29 Feb falls on 28 Feb in a year without one", () => {
  const leap = day(2, 29);
  assert.equal(P.occurrence(leap, 2024), "2024-02-29");
  assert.equal(P.occurrence(leap, 2025), "2025-02-28");
  assert.equal(P.occurrence(leap, 2100), "2100-02-28"); // century, not a leap year
  assert.equal(P.occurrence(leap, 2000), "2000-02-29");
  assert.equal(P.occurrence(day(3, 5), 2025), "2025-03-05");
});
test("daysUntil and nextOccurrence: today, tomorrow, wrap to next year, 29 Feb", () => {
  assert.equal(P.daysUntil(day(6, 15), "2026-06-15"), 0);
  assert.equal(P.daysUntil(day(6, 16), "2026-06-15"), 1);
  assert.equal(P.nextOccurrence(day(6, 14), "2026-06-15"), "2027-06-14");
  assert.equal(P.daysUntil(day(1, 1), "2026-12-31"), 1);
  assert.equal(P.daysUntil(day(2, 29), "2027-02-28"), 0); // non-leap: the day is observed on 28 Feb
  assert.equal(P.nextOccurrence(day(2, 29), "2027-03-01"), "2028-02-29");
  assert.equal(P.nextOccurrence(day(2, 29), "2023-12-01"), "2024-02-29");
  assert.equal(P.daysUntil(day(2, 29), "2024-02-28"), 1); // in a leap year 28 Feb is just the day before
});
test("years: only when the year is known, never negative", () => {
  assert.equal(P.yearsNow(day(6, 15), "2026-06-15"), null);
  assert.equal(P.yearsNow(day(6, 15, 1990), "2026-06-15"), 36);
  assert.equal(P.yearsNow(day(6, 16, 1990), "2026-06-15"), 35); // birthday not yet this year
  assert.equal(P.yearsNow(day(2, 29, 2000), "2025-02-27"), 24);
  assert.equal(P.yearsNow(day(2, 29, 2000), "2025-02-28"), 25); // observed on 28 Feb
  assert.equal(P.yearsNow(day(6, 15, 2030), "2026-06-15"), null);
  assert.equal(P.yearsAt(day(6, 15, 1990), "2026-06-15"), 36);
  assert.equal(P.yearsAt(day(6, 15, 2026), "2026-06-15"), null);
});
test("normalizeDays: real days only, year optional, 29 Feb kept, hostile values repaired", () => {
  const out = M.normalizeDays([
    day(2, 29, 2000), day(2, 29, 2001), day(2, 30), day(13, 1), day(0, 5), day(4, 31), { kind: "day", m: 5, d: 5 }, // no label: dropped
    { kind: "wizard", label: "<img src=x onerror=1>", m: "7", d: "4", y: "1999" }, { kind: "anniversary", m: 9, d: 9, y: 99999 }, "junk", null, day(2, 29, 2000),
  ]);
  assert.deepEqual(out.map((x) => [x.kind, x.m, x.d, x.y]), [["birthday", 2, 29, 2000], ["birthday", 2, 29, null], ["day", 7, 4, 1999], ["anniversary", 9, 9, null]]);
  assert.equal(out[2].label, "<img src=x onerror=1>"); // kept as text, shown with textContent
  assert.equal(M.normalizeDays("nope").length, 0);
  assert.equal(M.normalizeDays(Array.from({ length: 40 }, (_, i) => day(1 + (i % 12), 1 + i))).length <= M.LIMITS.days, true);
});
test("normalizeCast: remember and days are clean, old rows get empty ones", () => {
  const old = M.normalizeCast({ name: "Sam" });
  assert.deepEqual([old.remember, old.days], [[], []]);
  const c = M.normalizeCast({ name: "Ada", remember: ["  Likes tea ", "likes tea", "", 5, "x".repeat(500), ...Array.from({ length: 50 }, (_, i) => `n${i}`)], days: [day(3, 3, 1980)] });
  assert.equal(c.remember[0], "Likes tea");
  assert.equal(c.remember.length, M.LIMITS.notes);
  assert.ok(c.remember.every((x) => Array.from(x).length <= M.LIMITS.note));
  assert.equal(c.days.length, 1);
});
test("backup: the new fields survive parseBackup, and 'peopleLead' is an allowed setting", () => {
  const b = M.parseBackup({ app: "kissa", schema: 4, entries: [], cast: [{ id: "c1", name: "Ada", remember: ["a", "b"], days: [day(3, 3, 1980), day(2, 29)] }], settings: [{ key: "peopleLead", value: 3 }] });
  assert.deepEqual(b.cast[0].remember, ["a", "b"]);
  assert.equal(b.cast[0].days.length, 2);
  assert.equal(b.settings.length, 1);
});
test("lastScene: newest page that happened, not planned or future; ago is gentle", () => {
  const E = [{ id: "a", castIds: ["c"], date: "2026-05-01" }, { id: "b", castIds: ["c"], date: "2026-05-25" }, { id: "p", castIds: ["c"], date: "2026-06-10", status: "planned" }, { id: "f", castIds: ["c"], date: "2026-07-01" }, { id: "o", castIds: ["x"], date: "2026-06-14" }];
  const ls = P.lastScene("c", E, "2026-06-15");
  assert.equal(ls.entry.id, "b");
  assert.deepEqual([ls.unit, ls.n], ["weeks", 3]);
  assert.equal(P.lastScene("none", E, "2026-06-15"), null);
  assert.deepEqual(P.ago("2026-06-15", "2026-06-15"), { unit: "today", n: 0 });
  assert.equal(P.ago("2026-06-14", "2026-06-15").unit, "yesterday");
  assert.deepEqual(P.ago("2026-06-10", "2026-06-15"), { unit: "days", n: 5 });
  assert.deepEqual(P.ago("2026-03-15", "2026-06-15"), { unit: "months", n: 3 });
  assert.deepEqual(P.ago("2024-06-15", "2026-06-15"), { unit: "years", n: 2 });
  assert.equal(P.ago("2027-01-01", "2026-06-15").unit, "today");
});
test("dueDays: on the day by default, ahead by the setting, soonest first, none for characters off stage", () => {
  const cast = [{ id: "a", name: "Asha", days: [day(6, 15, 1990)] }, { id: "b", name: "Bo", days: [day(6, 18)] }, { id: "c", name: "Cy", archived: true, days: [day(6, 15)] }, { id: "d", name: "Di", days: [day(2, 29, 1996)] }];
  assert.deepEqual(P.dueDays(cast, "2026-06-15").map((r) => r.castId), ["a"]);
  assert.equal(P.dueDays(cast, "2026-06-15")[0].years, 36);
  assert.deepEqual(P.dueDays(cast, "2026-06-15", 3).map((r) => r.castId), ["a", "b"]);
  assert.deepEqual(P.dueDays(cast, "2026-06-15", 2).map((r) => r.castId), ["a"]);
  assert.deepEqual(P.dueDays(cast, "2027-02-28").map((r) => r.castId), ["d"]); // 29 Feb on a non-leap year
  assert.deepEqual(P.dueDays(cast, "2027-02-27", 1).map((r) => r.castId), ["d"]);
  assert.equal(P.leadOf(3), 3); assert.equal(P.leadOf(9), 0); assert.equal(P.leadOf("2"), 0); assert.equal(P.leadOf(-1), 0);
});
test("lineText: a gentle sentence, years only when known", () => {
  I.setLocale(null, "en");
  assert.equal(P.lineText({ name: "Asha", day: day(6, 15), inDays: 0, years: null }), "Asha’s birthday today");
  assert.equal(P.lineText({ name: "Asha", day: day(6, 15, 1990), inDays: 1, years: 36 }), "Asha’s birthday tomorrow · turns 36");
  assert.equal(P.lineText({ name: "Bo", day: day(6, 18, null, "day", "Moved in"), inDays: 3, years: null }), "Bo: Moved in in 3 days");
});
test("arc: month averages and a trend; needs two months for a trend", () => {
  const E = [["2026-01-05", -2], ["2026-01-20", -1], ["2026-02-02", 0], ["2026-03-03", 2], ["2026-03-04", 1]].map(([date, feel], i) => ({ id: `e${i}`, castIds: ["c"], date, feel }));
  const a = P.arc("c", E, "2026-06-15");
  assert.deepEqual(a.months.map((m) => [m.month, m.avg]), [["2026-01", -1.5], ["2026-02", 0], ["2026-03", 1.5]]);
  assert.equal(a.trend, "up");
  assert.equal(P.arc("c", E.slice(0, 2), "2026-06-15").trend, null);
  assert.equal(P.arc("c", [], "2026-06-15").months.length, 0);
  assert.equal(P.arc("c", E.map((e) => ({ ...e, feel: 0 })), "2026-06-15").trend, "steady");
});
test("move: one step, never out of range, never mutates", () => {
  const l = ["a", "b", "c"];
  assert.deepEqual(P.move(l, 1, -1), ["b", "a", "c"]);
  assert.deepEqual(P.move(l, 2, 1), l);
  assert.deepEqual(P.move(l, 0, -1), l);
  assert.deepEqual(l, ["a", "b", "c"]);
});
test("search finds things to remember (and not on the pages of that person)", () => {
  const cast = [{ id: "c", name: "Ada", remember: ["Allergic to hazelnuts", "Kids: Mira and Leo"], days: [day(3, 3, null, "day", "Moving day")] }];
  const entries = [{ id: "e", title: "Tea", date: "2026-01-01", kind: "event", castIds: ["c"] }];
  const idx = buildIndex(entries, cast);
  const r = query(idx, "hazelnuts");
  assert.deepEqual(r.map((x) => [x.type, x.id]), [["cast", "c"]]);
  assert.equal(query(idx, "mira").length, 1);
  assert.equal(query(idx, "moving").length, 1);
});
