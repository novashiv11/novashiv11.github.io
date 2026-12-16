import test from "node:test";
import assert from "node:assert/strict";
import { normalise, foldLatin, buildIndex, query } from "../js/search.js";

const E = (id, o = {}) => ({ id, kind: "event", title: `Page ${id}`, date: "2026-01-01", body: "", castIds: [], tags: [], feel: null, ...o });
const ids = (r) => r.map((x) => x.id);
const cast = [{ id: "c1", name: "Asha Rao", note: "loves chai", type: "person" }, { id: "c2", name: "Moti", type: "pet" }];

test("normalise: Latin, Arabic, Devanagari", () => {
  assert.equal(normalise("Café ÉCOLE"), "cafe ecole");
  assert.equal(normalise("مَدْرَسَـة"), "مدرسه");
  assert.equal(normalise("أحمد"), normalise("احمد"));
  assert.equal(normalise("हँसी"), normalise("हंसी"));
  assert.equal(normalise("ज़िंदगी"), normalise("जिंदगी"));
  assert.equal(normalise("ＡＢＣ"), "abc");
  assert.equal(normalise(null), "");
});
test("foldLatin: Hinglish variants meet", () => {
  for (const [a, b] of [["accha", "acha"], ["jhagda", "jhagra"], ["zindagi", "jindagi"], ["wala", "vala"], ["khana", "kana"], ["bhoot", "but"], ["theek", "tik"]]) assert.equal(foldLatin(a), foldLatin(b), `${a} ${b}`);
  assert.notEqual(foldLatin("road"), foldLatin("rain"));
});

test("Hinglish spelling variants find each other, exact ranks first", () => {
  const idx = buildIndex([E("a", { title: "Aaj bahut accha din" }), E("b", { title: "Kal jhagda hua" }), E("c", { title: "acha" })], []);
  assert.deepEqual(ids(query(idx, "acha")).sort(), ["a", "c"]);
  assert.equal(query(idx, "acha")[0].id, "c");
  assert.equal(query(idx, "accha")[0].id, "a");
  assert.deepEqual(ids(query(idx, "jhagra")), ["b"]);
  assert.deepEqual(ids(query(idx, "jhagda")), ["b"]);
});
test("Hindi and Arabic queries", () => {
  const idx = buildIndex([E("h", { title: "आज हंसी बहुत आई", body: "नौकरी की बात" }), E("r", { title: "ذهبت إلى المدرسة", body: "كان يومًا جميلًا" })], []);
  assert.deepEqual(ids(query(idx, "हँसी")), ["h"]);
  assert.deepEqual(ids(query(idx, "नौकरी")), ["h"]);
  assert.deepEqual(ids(query(idx, "المدرسة")), ["r"]);
  assert.deepEqual(ids(query(idx, "المَدْرَسَة")), ["r"]);
  assert.deepEqual(ids(query(idx, "يوما")), ["r"]);
  assert.deepEqual(ids(query(idx, "المدر")), ["r"]); // prefix of last token
  assert.deepEqual(query(idx, "غير موجود"), []);
});
test("ranking: title > body, prefix for the last token only, recency", () => {
  const idx = buildIndex([
    E("body", { title: "Something", body: "we talked about garden plans", date: "2026-06-01" }),
    E("title", { title: "Garden", date: "2025-06-01" }),
    E("ptitle", { title: "Gardening day", date: "2025-06-01" }),
  ], []);
  const r = query(idx, "garden");
  assert.deepEqual(ids(r), ["title", "ptitle", "body"]); // exact title, prefix title, body
  assert.equal(r[0].field, "title");
  assert.equal(r[2].field, "body");
  assert.deepEqual(ids(query(idx, "gard")), ["ptitle", "title", "body"]); // last token is a prefix
  assert.deepEqual(ids(query(idx, "gard garden")), []); // "gard" is not the last token: no prefix
  const rec = buildIndex([E("old", { title: "Walk", date: "2024-01-01" }), E("new", { title: "Walk", date: "2026-01-01" })], []);
  assert.deepEqual(ids(query(rec, "walk")), ["new", "old"]);
});
test("every field is searched, plus cast names/notes and photo captions", () => {
  const entries = [
    E("f1", { kind: "fight", fight: { about: "zebrafight", myPart: "", howResolved: "" } }),
    E("f2", { kind: "decision", decision: { options: "alpha | beta", chose: "alpha", why: "quokka", expect: "" } }),
    E("f3", { review: { what: "narwhal", lesson: "capybara lesson", result: "mixed" } }),
    E("f4", { kind: "question", answer: { text: "axolotl answer" } }),
    E("f5", { reframe: "pangolin", pros: ["lemur"], cons: ["tapir"], tags: ["okapi"] }),
    E("f6", { castIds: ["c1"], photoIds: ["p1"] }),
  ];
  const idx = buildIndex(entries, cast, [{ entryId: "f6", caption: "sunset at the ghats" }]);
  const want = { zebrafight: "f1", quokka: "f2", narwhal: "f3", capybara: "f3", axolotl: "f4", pangolin: "f5", lemur: "f5", tapir: "f5", okapi: "f5", chai: "f6", sunset: "f6" };
  for (const [w, id] of Object.entries(want)) assert.ok(ids(query(idx, w)).includes(id), w);
  assert.equal(query(idx, "sunset")[0].field, "caption");
  assert.deepEqual(query(idx, "asha").map((r) => [r.id, r.type]).sort(), [["c1", "cast"], ["f6", "entry"]]);
  assert.deepEqual(ids(query(idx, "moti")), ["c2"]);
  assert.deepEqual(ids(query(idx, "asha", { hasPhoto: true })), ["f6"]);
});
test("filters", () => {
  const entries = [
    E("a", { kind: "win", feel: 2, date: "2026-01-05", castIds: ["c1"], body: "ship #work", photoIds: ["p"] }),
    E("b", { kind: "fight", feel: -2, date: "2026-02-05", castIds: ["c1", "c2"], tags: ["Work"], fight: { about: "x", resolved: false } }),
    E("c", { kind: "fight", feel: 0, date: "2026-03-05", fight: { about: "y", resolved: true } }),
    E("d", { kind: "question", date: "2026-04-05" }),
    E("e", { kind: "question", date: "2026-04-06", answer: { text: "yes" } }),
    E("f", { kind: "decision", date: "2026-04-07", decision: { why: "z" } }),
    E("g", { kind: "decision", date: "2026-04-08", decision: { why: "z" }, review: { result: "better" } }),
  ];
  const idx = buildIndex(entries, cast);
  const f = (flt) => ids(query(idx, "", flt)).sort();
  assert.deepEqual(f({ kinds: ["fight"] }), ["b", "c"]);
  assert.deepEqual(f({ kinds: ["win", "question"] }), ["a", "d", "e"]);
  assert.deepEqual(f({ castIds: ["c1"] }), ["a", "b"]);
  assert.deepEqual(f({ castIds: ["c1", "c2"] }), ["b"]);
  assert.deepEqual(f({ themes: ["work"] }), ["a", "b"]);
  assert.deepEqual(f({ themes: ["#WORK"] }), ["a", "b"]);
  assert.deepEqual(f({ feel: [-2, 0] }), ["b", "c"]);
  assert.deepEqual(f({ from: "2026-02-05", to: "2026-03-05" }), ["b", "c"]);
  assert.deepEqual(f({ hasPhoto: true }), ["a"]);
  assert.deepEqual(f({ openLoop: true }), ["b", "d", "f"]);
  assert.deepEqual(f({ kinds: ["fight"], openLoop: true, from: "2026-02-01" }), ["b"]);
  assert.deepEqual(ids(query(idx, "", { kinds: ["fight"] })), ["c", "b"]); // newest first with no words
  assert.deepEqual(ids(query(idx, "z", { kinds: ["decision"], openLoop: true })), ["f"]);
});
test("snippets: match ranges point at the matched words", () => {
  const long = "word ".repeat(40) + "the Garden grows. " + "end ".repeat(40);
  const idx = buildIndex([E("a", { title: "T", body: long }), E("b", { title: "Dosti accha hai" })], []);
  const r = query(idx, "garden")[0];
  assert.equal(r.field, "body");
  assert.ok(r.snippet.text.startsWith("…") && r.snippet.text.endsWith("…"));
  assert.ok(r.snippet.text.length <= 170);
  assert.deepEqual(r.snippet.ranges.map(([s, e]) => r.snippet.text.slice(s, e)), ["Garden"]);
  const h = query(idx, "acha")[0];
  assert.deepEqual(h.snippet.ranges.map(([s, e]) => h.snippet.text.slice(s, e)), ["accha"]);
  const p = query(idx, "dos")[0];
  assert.deepEqual(p.snippet.ranges.map(([s, e]) => p.snippet.text.slice(s, e)), ["Dosti"]);
});
test("<script> and markup stay plain text", () => {
  const evil = '<script>alert(1)</script> <img src=x onerror=alert(2)>';
  const idx = buildIndex([E("x", { title: "Odd", body: evil })], []);
  const r = query(idx, "script");
  assert.equal(r.length, 1);
  assert.ok(r[0].snippet.text.includes("<script>alert(1)</script>")); // returned verbatim, never parsed or stripped: UI uses textContent
  assert.deepEqual(r[0].snippet.ranges.map(([s, e]) => r[0].snippet.text.slice(s, e)), ["script", "script"]);
  assert.deepEqual(query(idx, "<script>").length, 1);
  assert.deepEqual(query(idx, "<>"), []);
});
test("empty and odd input", () => {
  const idx = buildIndex([], []);
  assert.deepEqual(query(idx, "x"), []);
  assert.deepEqual(query(idx, ""), []);
  assert.deepEqual(query(null, "x"), []);
  const i2 = buildIndex([E("a", { title: "Hello" }), null, {}], null);
  assert.deepEqual(ids(query(i2, "hel")), ["a"]);
  assert.deepEqual(ids(query(i2, "h")), ["a"].filter(() => false).concat([])); // 1-letter prefix is not expanded
});

test("perf: 2000 entries", () => {
  const words = "ghar kaam dost accha jhagda chai sapna family office park walk garden doctor money train book phone nayi baat dil khushi udaas thak gaya meeting plan trip photo school".split(" ");
  let seed = 7;
  const rnd = (n) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
  const sentence = (n) => Array.from({ length: n }, () => words[rnd(words.length)] + (rnd(5) === 0 ? rnd(300) : "")).join(" ");
  const entries = Array.from({ length: 2000 }, (_, i) => E(`e${i}`, {
    title: sentence(4), body: sentence(60), date: `2026-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`,
    kind: i % 3 ? "event" : "thought", feel: (i % 5) - 2, castIds: i % 4 ? ["c1"] : [], tags: i % 7 ? [] : ["work"],
    review: i % 9 ? undefined : { what: sentence(10), lesson: sentence(8), result: "mixed" },
  }));
  buildIndex(entries.slice(0, 100), cast); // warm up
  let idx;
  const t0 = performance.now(); idx = buildIndex(entries, cast); const build = performance.now() - t0;
  const qs = ["accha", "jhagra", "garden walk", "dost chai", "doc", "meeting plan trip", "zzzz"];
  const times = [];
  for (let round = 0; round < 3; round++) for (const q of qs) { const t = performance.now(); query(idx, q, { kinds: ["event"] }); times.push(performance.now() - t); }
  const worst = Math.max(...times), avg = times.reduce((a, b) => a + b, 0) / times.length;
  console.log(`PERF 2000 entries: build ${build.toFixed(1)} ms, query avg ${avg.toFixed(2)} ms, worst ${worst.toFixed(2)} ms`);
  assert.ok(build < 150, `build ${build}`);
  assert.ok(worst < 10, `query ${worst}`);
});

test("rules are indexed and found by their words, never by entry-only filters", () => {
  const rules = [{ id: "r1", text: "Always sleep on big decisions" }, { id: "r2", text: "Call Mum on Sundays" }];
  const idx = buildIndex([{ id: "e1", title: "Sleeping badly", kind: "event", date: "2026-01-01" }], [], [], rules);
  const hit = query(idx, "decisions");
  assert.deepEqual(hit.map((h) => [h.type, h.id, h.field]), [["rule", "r1", "rule"]]);
  assert.deepEqual(query(idx, "sleep").map((h) => h.id).sort(), ["e1", "r1"].sort());
  assert.deepEqual(query(idx, "sundays", { kinds: ["event"] }), []);
  assert.deepEqual(query(idx, "", { kinds: ["event"] }).map((h) => h.id), ["e1"]);
  assert.equal(buildIndex([], [], [], null).docs.length, 0);
});
