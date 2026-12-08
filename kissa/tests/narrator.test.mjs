import { test } from "node:test";
import assert from "node:assert/strict";
import * as N from "../js/narrator.js";
import { openLoops, KINDS } from "../js/model.js";

let n = 0;
const P = (date, extra = {}) => ({ id: `p${++n}`, title: `Page ${n}`, date, kind: "event", size: "minor", castIds: [], createdAt: `${date}T12:00:00.000Z`, ...extra });
const cast = [{ id: "sam", name: "Sam", type: "person" }, { id: "alex", name: "Alex", type: "person" }, { id: "px", name: "Pixel", type: "pet" }];
const TODAY = "2026-12-07";

test("EN table covers every kind", () => {
  for (const k of KINDS) {
    assert.ok(N.EN.previously.kind[k.id], k.id);
    assert.ok(N.EN.narrate.kind[k.id], k.id);
    assert.ok(N.EN.plural[k.id], k.id);
  }
});

test("previouslyOn: empty / quiet fortnight gives 2 lines", () => {
  const l = N.previouslyOn([], [], TODAY);
  assert.equal(l.length, 2);
  assert.ok(N.EN.previously.intro.includes(l[0]));
  assert.equal(N.previouslyOn([P("2026-11-01")], cast, TODAY).length, 2); // older than 14 days
});

test("previouslyOn: 2–4 lines, priorities, names, stable for the day", () => {
  const list = [
    P("2026-12-06"), P("2026-12-05"), P("2026-12-04"),
    P("2026-11-30", { kind: "fight", title: "Rent", castIds: ["sam", "alex"], fight: { resolved: false } }),
    P("2026-11-25", { kind: "decision", title: "New job" }),
    P("2026-12-08"), // future: ignored
  ];
  const l = N.previouslyOn(list, cast, TODAY);
  assert.equal(l.length, 4);
  assert.ok(l.some((x) => x.includes("Sam and Alex")), l.join(" | "));
  assert.ok(l.some((x) => x.includes("New job")));
  assert.deepEqual(N.previouslyOn(list, cast, TODAY), l);
  assert.ok(N.previouslyOn([P("2026-12-07")], cast, TODAY).length === 2);
});

test("nextTime: picks an open loop, or the blank-page line", () => {
  const none = N.nextTime(openLoops([], TODAY), TODAY);
  assert.ok(N.EN.nextTime.none.includes(none));
  const loops = openLoops([P("2026-01-01", { kind: "question", title: "Why do cats sit in boxes?" })], TODAY);
  const t = N.nextTime(loops, TODAY);
  assert.ok(t.includes("Why do cats sit in boxes?"));
  assert.equal(N.nextTime(loops, TODAY), t);
  assert.ok(N.EN.nextTime.none.includes(N.nextTime(undefined)));
});

test("narrate: per kind, with names, stable per entry", () => {
  const e = P("2026-12-01", { kind: "win", castIds: ["sam", "alex", "px", "ghost"] });
  const s = N.narrate(e, cast);
  assert.match(s, /^In which /);
  assert.ok(s.includes("Sam, Alex and Pixel"), s);
  assert.equal(N.narrate(e, cast), s);
  assert.ok(!N.narrate(P("2026-12-01", { kind: "win" }), cast).includes("{with}"));
  assert.match(N.narrate(P("2026-12-01", { kind: "bogus" }), []), /^In which /);
  assert.equal(N.narrate(null, []), "");
});

test("chapterTitle and volumeTitle", () => {
  assert.equal(N.chapterTitle([]), "A Quiet Month");
  assert.equal(N.chapterTitle([P("2026-12-01", { kind: "question" }), P("2026-12-02", { kind: "question" }), P("2026-12-03")]), "The Month of Mysteries");
  assert.equal(N.chapterTitle([P("2026-12-01", { kind: "question" }), P("2026-12-02", { size: "major", title: "Moved flat" })]), "The one with “Moved flat”");
  assert.equal(N.chapterTitle([P("2026-12-01", { kind: "win" }), P("2026-12-02", { kind: "event" })]), "The Month of Scenes"); // tie → KINDS order
  const long = N.chapterTitle([P("2026-12-01", { size: "major", title: "x".repeat(140) })]);
  assert.ok(Array.from(long).length < 80);
  const list = [P("2025-03-01", { size: "major", title: "Old" }), P("2026-01-01", { kind: "change" }), P("2026-02-01", { kind: "change" })];
  assert.equal(N.volumeTitle(2026, list), "The Year of Turning Points");
  assert.equal(N.volumeTitle("2025", list), "The year of “Old”");
  assert.equal(N.volumeTitle(2024, list), "A quiet year");
  // an undecided fork never headlines; a decided one (or a happened win) can
  const open = P("2026-03-01", { size: "major", kind: "decision", title: "Move or stay?" });
  assert.equal(N.volumeTitle(2026, [open, P("2026-04-01", { kind: "win" })]), "The Year of Triumphs");
  assert.equal(N.volumeTitle(2026, [P("2026-02-01", { size: "major", title: "Moved" }), open]), "The year of “Moved”");
  assert.equal(N.volumeTitle(2026, [{ ...open, paths: { offered: [], chosenId: "a" } }]), "The year of “Move or stay?”");
});

test("templates are swappable; missing keys fall back to EN", () => {
  const ES = { previously: { intro: "Anteriormente, en tu historia…" }, chapter: { empty: "Un mes tranquilo" }, and: " y " };
  assert.equal(N.previouslyOn([], [], TODAY, ES)[0], "Anteriormente, en tu historia…");
  assert.ok(N.EN.previously.quiet.includes(N.previouslyOn([], [], TODAY, ES)[1]));
  assert.equal(N.chapterTitle([], ES), "Un mes tranquilo");
  assert.ok(N.narrate(P("2026-12-01", { castIds: ["sam", "alex"] }), cast, ES).includes("Sam y Alex"));
  const AR = { narrate: { with: " مع {names}", kind: { event: "حكاية{with}." } } };
  assert.equal(N.narrate(P("2026-12-01", { castIds: ["sam"] }), cast, AR), "حكاية مع Sam.");
});

test("narratorReply: empty, from stats, stable, never unfilled", () => {
  assert.equal(N.narratorReply([], [], TODAY), N.EN.reply.empty);
  const list = [
    ...Array.from({ length: 12 }, () => P("2026-10-01", { kind: "question" })),
    ...Array.from({ length: 4 }, () => P("2026-10-01", { kind: "question", answer: { text: "a" } })),
    ...Array.from({ length: 3 }, () => P("2026-12-01", { castIds: ["sam"], feel: 2 })),
  ];
  const replies = new Set();
  for (let d = 1; d <= 28; d++) {
    const r = N.narratorReply(list, cast, `2026-12-${String(d).padStart(2, "0")}`);
    assert.ok(r && !/\{\w+\}/.test(r), r);
    replies.add(r);
  }
  assert.ok([...replies].some((r) => r.includes("asked 16 mysteries and answered 4")), [...replies].join(" | "));
  assert.ok([...replies].some((r) => r.includes("Sam shows up on 3 pages")));
  assert.ok(replies.size >= 3);
  assert.equal(N.narratorReply(list, cast, TODAY), N.narratorReply(list, cast, TODAY));
});
