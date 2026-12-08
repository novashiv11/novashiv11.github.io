import { test } from "node:test";
import assert from "node:assert/strict";
import * as P from "../js/paths.js";
import * as G from "../js/game.js";
import { normalizeEntry } from "../js/model.js";

const NOW = "2026-12-08T10:00:00.000Z";
let n = 0;
const E = (extra = {}) => ({ id: `e${++n}`, kind: "decision", title: "t", date: "2026-12-01", size: "minor", feel: null, area: null, castIds: [], body: "", tags: [], pros: [], cons: [], reframe: "", createdAt: NOW, updatedAt: NOW, ...extra });
const person = { id: "c1", name: "Sam", type: "person", archived: false };

test("splitOptions: or, vs, ya, lines, commas, should I", () => {
  assert.deepEqual(P.splitOptions("Take the offer or stay"), ["Take the offer", "stay"]);
  assert.deepEqual(P.splitOptions("Rent vs buy"), ["Rent", "buy"]);
  assert.deepEqual(P.splitOptions("Rent vs. buy"), ["Rent", "buy"]);
  assert.deepEqual(P.splitOptions("Delhi jaun ya Mumbai"), ["Delhi jaun", "Mumbai"]);
  assert.deepEqual(P.splitOptions("Option A\nOption B\n\nOption C"), ["Option A", "Option B", "Option C"]);
  assert.deepEqual(P.splitOptions("Stay in London, or move?"), ["Stay in London", "move"]);
  assert.deepEqual(P.splitOptions("Should I move cities?"), ["move cities", "Don't move cities"]);
  assert.deepEqual(P.splitOptions("Should I quit or stay?"), ["quit", "stay"]);
  assert.deepEqual(P.splitOptions("Just a plain title"), []);
  assert.deepEqual(P.splitOptions(""), []);
  assert.deepEqual(P.splitOptions(null), []);
  assert.deepEqual(P.splitOptions("A or a or B"), ["A", "B"]);
  assert.equal(P.splitOptions("a, b, c, d, e, f").length, 4);
});

test("similarity: shared words, area, cast", () => {
  const a = E({ title: "Change jobs at the bakery", area: "work", castIds: ["c1"] });
  const b = E({ title: "Bakery job offer", area: "work", castIds: ["c1"] });
  assert.equal(P.similarity(a, b), 3);
  assert.equal(P.similarity(a, E({ title: "Holiday plans" })), 0);
});

test("pathsFor: 3 to 4 roads, patient always last, never more than 4", () => {
  const e = E({ title: "Take the offer or stay or freelance or relocate", pros: ["a", "b"], cons: ["c"] });
  const r = P.pathsFor(e, [e], [person], "2026-12-08");
  assert.ok(r.length >= 3 && r.length <= 4);
  assert.equal(r.at(-1).type, "patient");
  assert.deepEqual(r.at(-1).traits, { selfAwareness: 1 });
  assert.equal(new Set(r.map((x) => x.id)).size, r.length);
  assert.equal(r.filter((x) => x.type === "own").length, 3); // own options push the people road out
  const bare = P.pathsFor(E({ title: "Hmm" }), [], [], "2026-12-08");
  assert.ok(bare.length >= 3);
  assert.equal(bare.at(-1).type, "patient");
});

test("pathsFor: points never judge: equal for options, always at least +1, never negative", () => {
  const titles = ["Go or stay", "Should I move cities", "Hmm", "Rent vs buy vs wait"];
  for (const title of titles) for (const [pros, cons] of [[[], []], [["a", "b"], ["c"]], [[], ["z", "w"]]]) {
    const e = E({ title, pros, cons });
    for (const r of P.pathsFor(e, [e], [person], "2026-12-08")) {
      const vals = Object.values(r.traits);
      assert.ok(vals.length > 0 && vals.every((v) => v >= 1), `${title}: ${r.text} ${JSON.stringify(r.traits)}`);
    }
  }
  const a = E({ title: "Go or stay", pros: ["x", "y"], cons: [] }), b = E({ title: "Go or stay", pros: [], cons: ["z", "w"] });
  assert.deepEqual(P.pathsFor(a, [a], [], "2026-12-08")[0].traits, P.pathsFor(b, [b], [], "2026-12-08")[0].traits);
  assert.deepEqual(P.pathsFor(a, [a], [], "2026-12-08")[1].traits, { resilience: 1 }); // "stay"
  for (const k of ["fight", "setback", "question", "curiosity", "win", "change", "oops", "note"]) for (const r of P.nextScenes(E({ kind: k }), [], [], "2026-12-08")) assert.ok(Object.values(r.traits).every((v) => v >= 1), `${k} ${r.text}`);
});

test("pathsFor: a fork with one action also offers Not now", () => {
  const e = E({ title: "Take the bakery promotion" });
  const r = P.pathsFor(e, [e], [], "2026-12-08");
  assert.equal(r[0].text, "Take the bakery promotion");
  assert.equal(r[1].text, "Not now");
  assert.equal(r[1].key, "road.notNow");
});

test("pathsFor: from your past, and from your people", () => {
  const old = E({ title: "Bakery job offer", date: "2026-06-01", area: "work", castIds: ["c1"], decision: { chose: "Took it", options: "", why: "", expect: "", reviewBy: null }, review: { at: NOW, result: "better", what: "", lesson: "", again: null } });
  const now = E({ title: "Another bakery offer or stay", area: "work", castIds: ["c1"] });
  const r = P.pathsFor(now, [old, now], [person], "2026-12-08");
  const past = r.find((x) => x.type === "past");
  assert.equal(past.text, "Do what worked last time: Took it");
  assert.equal(past.key, "road.past"); assert.deepEqual(past.vars, { chose: "Took it" });
  assert.equal(past.ref, old.id);
  assert.deepEqual(past.traits, { wisdom: 2 });
  assert.ok(r.length <= 4);
  old.review.result = "worse";
  assert.equal(P.pathsFor(now, [old, now], [person], "2026-12-08").find((x) => x.type === "past").text, "Not like last time");
  old.review.result = "mixed";
  assert.ok(!P.pathsFor(now, [old, now], [person], "2026-12-08").some((x) => x.type === "past"));
  const who = P.pathsFor(E({ title: "Hmm", castIds: ["c1"] }), [], [person], "2026-12-08").find((x) => x.type === "people");
  assert.equal(who.text, "Talk it through with Sam"); assert.equal(who.ref, "c1");
  assert.equal(P.roadText(who, () => "Samira"), "Talk it through with Samira"); // follows renames
  assert.equal(P.roadText({ text: "Old English text" }), "Old English text"); // 1.3.0 data
  assert.equal(P.roadText({ text: "Fallback", key: "no.such.key" }), "Fallback");
});

test("pathsFor: seeded and stable for the same day and page", () => {
  const e = E({ title: "Hmm" });
  assert.deepEqual(P.pathsFor(e, [e], [], "2026-12-08"), P.pathsFor(e, [e], [], "2026-12-08"));
});

test("closestPerson: linked first, else most written about, never archived", () => {
  const sam = { id: "a", name: "Sam", type: "person" }, kit = { id: "b", name: "Kit", type: "pet" }, old = { id: "c", name: "Old", type: "person", archived: true };
  const es = [E({ castIds: ["b"] }), E({ castIds: ["b", "c"] }), E({ castIds: ["a"] })];
  assert.equal(P.closestPerson(E(), es, [sam, kit, old]).id, "b");
  assert.equal(P.closestPerson(E({ castIds: ["a"] }), es, [sam, kit, old]).id, "a");
  assert.equal(P.closestPerson(E(), [], [sam]), null);
});

test("nextScenes: three per kind, with names, same shape", () => {
  for (const k of ["fight", "setback", "question", "curiosity", "win", "change", "oops", "note"]) {
    const r = P.nextScenes(E({ kind: k }), [], [], "2026-12-08");
    assert.equal(r.length, 3, k);
    assert.ok(r.every((x) => x.id && x.text && x.type === "scene" && x.traits), k);
  }
  const fight = P.nextScenes(E({ kind: "fight", castIds: ["c1"] }), [], [person], "2026-12-08");
  assert.deepEqual(fight.map((x) => x.text), ["Talk it out with Sam", "Give it space", "Let it go"]);
  assert.equal(fight[0].key, "scene.talkWith");
  assert.deepEqual(P.nextScenes(E({ kind: "oops" }), [], [], "2026-12-08").map((x) => x.text), ["Laugh about it", "Make a tiny fix", "Let it go"]);
  assert.equal(P.roadsFor(E({ kind: "win" }), [], [], "2026-12-08")[0].type, "scene");
});

test("branchSummary: forks are decisions; scenes counted apart", () => {
  const fork = E({ paths: { offered: [{ id: "a" }, { id: "b" }, { id: "c" }], chosenId: "a", at: NOW } });
  const scene = E({ kind: "fight", paths: { offered: [{ id: "a" }, { id: "b" }], chosenId: "b", at: NOW } });
  const s = P.branchSummary([fork, scene, E()]);
  assert.deepEqual([s.played, s.scenes, s.notTaken, s.last.length], [1, 1, 3, 2]);
});

test("traitDeltaForReview and traitsFor: honesty is never punished; clamps", () => {
  assert.deepEqual(P.traitDeltaForReview("better", false), { wisdom: 2 });
  assert.deepEqual(P.traitDeltaForReview("as-expected", true), { wisdom: 1 });
  assert.deepEqual(P.traitDeltaForReview("mixed", true), { selfAwareness: 1 });
  assert.deepEqual(P.traitDeltaForReview("worse", false), { resilience: 2 });
  assert.deepEqual(P.traitDeltaForReview("worse", true), { resilience: 3 });
  const e = E({ paths: { offered: [{ id: "x", text: "x", type: "own", traits: { courage: 4 } }], chosenId: "x", at: NOW }, review: { at: NOW, result: "worse", lesson: "L" } });
  assert.deepEqual(P.traitsFor(e), { courage: 4, resilience: 3 });
  assert.deepEqual(P.addTraits({ wisdom: 4 }, { wisdom: 4 }, { bonds: -9 }), { wisdom: 5, bonds: -5 });
  assert.equal(P.clampTrait(99), 5); assert.equal(P.clampTrait(-99), -5); assert.equal(P.clampTrait("x"), 0);
  assert.deepEqual(P.cleanTraits({ wisdom: 1.6, junk: 3, courage: 0 }), { wisdom: 2 });
});

test("normalizeEntry keeps paths, traits, parentId and status", () => {
  const e = normalizeEntry({ title: "t", kind: "decision", parentId: "p1", status: "planned", traits: { courage: 9, nope: 1, bonds: -2 },
    paths: { offered: [{ id: "a", text: "A", type: "own", traits: { wisdom: 2 } }, { id: "a", text: "dup" }, { text: "no id" }], chosenId: "a", at: NOW } }, NOW);
  assert.equal(e.status, "planned"); assert.equal(e.parentId, "p1");
  assert.deepEqual(e.traits, { courage: 5, bonds: -2 });
  assert.deepEqual(e.paths, { offered: [{ id: "a", text: "A", type: "own", traits: { wisdom: 2 } }], chosenId: "a", at: NOW });
  const k = normalizeEntry({ title: "t", paths: { offered: [{ id: "a", text: "Talk with Sam", key: "road.people", vars: { name: "Sam", "bad key": "x", n: 5 }, ref: "c1" }], chosenId: null } }, NOW);
  assert.equal(k.paths.offered[0].key, "road.people"); assert.deepEqual(k.paths.offered[0].vars, { name: "Sam" }); assert.equal(k.paths.offered[0].ref, "c1");
  const d = normalizeEntry({ title: "t", status: "weird", paths: { offered: [{ id: "a", text: "A" }], chosenId: "zzz" } }, NOW);
  assert.equal(d.status, undefined); assert.equal(d.paths.chosenId, null); assert.equal(d.paths.at, null);
  assert.equal(normalizeEntry({ title: "t", paths: "x" }, NOW).paths, undefined);
});

test("game: explicit traits add to stats; planned pages earn no ink; a chosen path earns 10", () => {
  const base = E({ kind: "note" });
  const w0 = G.stats([base], []).find((s) => s.id === "courage").value;
  const w1 = G.stats([{ ...base, traits: { courage: 5 } }], []).find((s) => s.id === "courage").value;
  assert.ok(w1 > w0);
  assert.equal(G.stats([{ ...base, traits: { courage: -5 } }], []).find((s) => s.id === "courage").value, 0);
  assert.ok(G.stats([{ ...base, traits: { selfAwareness: 5 } }], []).find((s) => s.id === "awareness").value > 0);
  assert.equal(G.xpFor({ ...base, status: "planned" }), 0);
  assert.equal(G.xpFor({ ...base, status: "skipped" }), 0);
  assert.equal(G.xpFor({ ...base, paths: { offered: [], chosenId: "a", at: NOW } }), 20);
  assert.equal(G.stats([{ ...base, status: "planned", traits: { courage: 5 } }], []).find((s) => s.id === "courage").value, 0);
});

test("tropes: CYOA, Road Not Taken, Plot Armour", () => {
  const forks = Array.from({ length: 5 }, () => E({ paths: { offered: [], chosenId: "a", at: NOW } }));
  const b = (es, x) => Object.fromEntries(G.badges(es, [], "2026-12-08", x).map((t) => [t.id, t]));
  assert.equal(b(forks.slice(0, 4))["choose-your-own-adventure"].earned, false);
  assert.equal(b(forks)["choose-your-own-adventure"].earned, true);
  assert.equal(b([], { looks: 2 })["road-not-taken"].earned, false);
  assert.equal(b([], { looks: 3 })["road-not-taken"].earned, true);
  const kids = Array.from({ length: 5 }, () => E({ kind: "event", parentId: "p" }));
  assert.equal(b(kids)["plot-armour"].earned, true);
  assert.equal(b(kids.map((k) => ({ ...k, status: "planned" })))["plot-armour"].earned, false);
});
