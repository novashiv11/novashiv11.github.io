import test from "node:test";
import assert from "node:assert/strict";
import { parseRefs, resolveLinks, buildGraph, related, themeSummary, refKey, entryTexts } from "../js/links.js";

const labels = (s, type) => parseRefs(s).filter((r) => !type || r.type === type).map((r) => r.label);
const E = (id, o = {}) => ({ id, kind: "event", title: `Page ${id}`, date: "2026-01-01", body: "", castIds: [], tags: [], feel: null, ...o });

test("parseRefs: links and themes with offsets", () => {
  const s = "Met [[Asha]] about #job today";
  const r = parseRefs(s);
  assert.deepEqual(r.map((x) => [x.type, x.label, x.raw]), [["link", "Asha", "[[Asha]]"], ["theme", "job", "#job"]]);
  for (const x of r) assert.equal(s.slice(x.start, x.end), x.raw);
});
test("parseRefs: nested and unclosed brackets", () => {
  assert.deepEqual(labels("[[a [[b]] c]]", "link"), ["b"]);
  assert.deepEqual(labels("oops [[never closed and #tag", "link"), []);
  assert.deepEqual(labels("oops [[never closed and #tag", "theme"), ["tag"]);
  assert.deepEqual(labels("[[]] [[   ]] [[x]]", "link"), ["x"]);
  assert.deepEqual(labels("[[line\nbreak]]", "link"), []);
  assert.deepEqual(labels("[[ Spaced Name ]]", "link"), ["Spaced Name"]);
});
test("parseRefs: # inside URLs, numbers, mid-word and too long", () => {
  assert.deepEqual(labels("see https://x.com/a#frag and www.y.org/#top then #real"), ["real"]);
  assert.deepEqual(labels("[[https://x.com/#a]]", "theme"), []);
  assert.deepEqual(labels("#1 and #2024 and #12a"), ["12a"]);
  assert.deepEqual(labels("abc#def a&#39; C#"), []);
  assert.deepEqual(labels("#" + "x".repeat(41)), []);
  assert.deepEqual(labels("#" + "x".repeat(40)), ["x".repeat(40)]);
  assert.deepEqual(labels("##double #-dash- #under_score"), ["-dash", "under_score"]);
});
test("parseRefs: Devanagari, Arabic, emoji", () => {
  assert.deepEqual(labels("आज #नौकरी की बात, #काम।"), ["नौकरी", "काम"]);
  assert.deepEqual(labels("اليوم #عمل و #مدرسة،"), ["عمل", "مدرسة"]);
  assert.deepEqual(labels("اليوم #عَمَل"), ["عَمَل"]);
  assert.deepEqual(labels("و#مدرسة"), []); // glued to a letter: not a tag
  assert.deepEqual(labels("😀#job #party🎉", "theme"), ["job", "party"]);
  assert.deepEqual(labels("[[Mum 😀]]", "link"), ["Mum 😀"]);
  assert.deepEqual(labels("#❤️"), []);
});
test("parseRefs: non-strings", () => {
  assert.deepEqual(parseRefs(null), []);
  assert.deepEqual(parseRefs(42), []);
});

test("resolveLinks: case/space-insensitive, cast and pages, unresolved", () => {
  const cast = [{ id: "c1", name: "Asha Rao" }];
  const entries = [E("a", { title: "Big Move" }), E("b", { body: "see [[big  move]] and [[ASHA rao]] and [[Nobody]]" })];
  const r = resolveLinks(entries, cast);
  assert.deepEqual(r.resolved.map((x) => [x.fromId, x.target.type, x.target.id, x.field]), [["b", "entry", "a", "body"], ["b", "cast", "c1", "body"]]);
  assert.deepEqual(r.unresolved.map((x) => x.label), ["Nobody"]);
  assert.equal(refKey("My  Job"), refKey("my job"));
});

test("buildGraph: backlinks, mentions, themes, no self links", () => {
  const cast = [{ id: "c1", name: "Asha" }];
  const entries = [
    E("a", { title: "Trip", date: "2026-01-02", body: "plan #Travel", castIds: ["c1"] }),
    E("b", { date: "2026-01-05", body: "about [[Trip]] with [[Asha]] and [[b]] #travel #नौकरी", kind: "decision", decision: { why: "[[Trip]] was fun" } }),
    E("c", { date: "2026-01-03", tags: ["TRAVEL"], castIds: ["c1", "ghost"] }),
  ];
  const g = buildGraph(entries, cast);
  assert.deepEqual(g.backlinks.get("a").map((x) => [x.fromId, x.field]), [["b", "body"], ["b", "decision.why"]]);
  assert.match(g.backlinks.get("a")[0].snippet, /about \[\[Trip\]\]/);
  assert.equal(g.backlinks.has("b"), false);
  assert.deepEqual(g.backlinks.get("c1").map((x) => x.fromId), ["b"]);
  assert.deepEqual(g.mentions.get("c1").map((x) => x.fromId + x.via).sort(), ["acastIds", "blink", "ccastIds"]);
  assert.equal(g.mentions.has("ghost"), false);
  assert.deepEqual(g.themes.get("travel"), ["a", "c", "b"]);
  assert.equal(g.themeNames.get("travel"), "Travel");
  assert.deepEqual(g.themes.get("नौकरी"), ["b"]);
});

test("related: weights, determinism, exclusion", () => {
  const cast = [{ id: "c1", name: "A" }, { id: "c2", name: "B" }];
  const entries = [
    E("me", { title: "Garden", body: "tomatoes plant #green", castIds: ["c1"], date: "2026-03-01" }),
    E("x1", { title: "Other", body: "tomatoes", date: "2026-02-01" }),
    E("x2", { title: "Same cast", castIds: ["c1"], date: "2026-02-02" }),
    E("x3", { title: "Same theme", body: "#GREEN", date: "2026-02-03" }),
    E("x4", { title: "Tie theme", body: "#green", date: "2026-02-04" }),
    E("none", { title: "Unrelated", body: "nothing", date: "2026-02-05" }),
  ];
  const r = related("me", entries, cast, 10);
  assert.deepEqual(r.map((x) => x.id), ["x2", "x4", "x3", "x1"]);
  assert.equal(r[0].score, 3);
  assert.deepEqual(r[1].themes, ["green"]);
  assert.ok(r[3].score > 0 && r[3].score < 2);
  const shuffled = [...entries].reverse();
  assert.deepEqual(related("me", shuffled, cast, 10), r);
  assert.deepEqual(related("me", entries, cast, 2).map((x) => x.id), ["x2", "x4"]);
  assert.deepEqual(related("missing", entries, cast), []);
  assert.deepEqual(related("none", entries, cast), []);
});

test("themeSummary", () => {
  const entries = [
    E("a", { date: "2026-01-10", body: "#Job start", feel: 1, kind: "win" }),
    E("b", { date: "2026-01-20", tags: ["job"], feel: -1, kind: "decision", review: { result: "better", lesson: "ask early" }, decision: { why: "x" } }),
    E("c", { date: "2026-02-05", body: "ok #JOB", feel: 2 }),
    E("d", { date: "2026-02-06", body: "#other", feel: 2 }),
  ];
  const s = themeSummary("#JOB", entries);
  assert.equal(s.tag, "Job");
  assert.equal(s.count, 3);
  assert.deepEqual([s.first, s.last], ["2026-01-10", "2026-02-05"]);
  assert.deepEqual(s.feelByMonth, [{ month: "2026-01", avg: 0, n: 2 }, { month: "2026-02", avg: 2, n: 1 }]);
  assert.deepEqual(s.kinds, { win: 1, decision: 1, event: 1 });
  assert.deepEqual(s.decisions.map((d) => [d.id, d.result]), [["b", "better"]]);
  assert.deepEqual(s.lessons.map((l) => l.lesson), ["ask early"]);
  assert.equal(themeSummary("nope", entries).count, 0);
});

test("entryTexts: a belief page's before and after are searchable text", () => {
  assert.deepEqual(entryTexts({ title: "T", belief: { before: "Early is best", after: "Slow is fine" } }).map((x) => x.field), ["title", "belief.before", "belief.after"]);
});
