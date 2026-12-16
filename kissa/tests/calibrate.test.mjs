import { test } from "node:test";
import assert from "node:assert/strict";
import * as C from "../js/calibrate.js";
import * as M from "../js/model.js";

const fork = (confidence, turned) => ({ id: `f${Math.random()}`, kind: "decision", decision: { confidence }, review: turned ? { turned } : undefined });

test("scoreOf: yes 1, partly 0.5, no 0, anything else nothing", () => {
  assert.deepEqual(["yes", "partly", "no", "maybe", null, undefined].map(C.scoreOf), [1, 0.5, 0, null, null, null]);
  assert.deepEqual(C.LEVELS, [50, 60, 70, 80, 90, 100]);
});

test("calibrate: right per confidence level, partly counts half, buckets with no answers are hidden", () => {
  const c = C.calibrate([fork(80, "yes"), fork(80, "yes"), fork(80, "yes"), fork(80, "no"), fork(60, "partly"), fork(100, "yes"), fork(90, null), fork(70, undefined)]);
  assert.deepEqual(c.buckets.map((b) => [b.confidence, b.n, b.right, b.rate]), [[60, 1, 0.5, 0.5], [80, 4, 3, 0.75], [100, 1, 1, 1]]);
  assert.equal(c.answered, 6);
  assert.ok(Math.abs(c.rate - 4.5 / 6) < 1e-9);
  assert.ok(Math.abs(c.meanConfidence - (60 + 320 + 100) / 6) < 1e-9);
});

test("calibrate: empty, junk and unrelated pages give an empty picture, never NaN", () => {
  for (const x of [[], null, undefined, [{}, null, { decision: {} }, { decision: { confidence: 65 }, review: { turned: "yes" } }, { decision: { confidence: 80 } }]]) {
    const c = C.calibrate(x);
    assert.equal(c.answered, 0); assert.deepEqual(c.buckets, []); assert.equal(c.rate, null); assert.equal(c.tone, null);
  }
});

test("calibrate: a tone only from 5 answers, and only when the gap is over 10 points", () => {
  const many = (conf, ys, ns) => [...Array(ys).fill().map(() => fork(conf, "yes")), ...Array(ns).fill().map(() => fork(conf, "no"))];
  assert.equal(C.calibrate(many(90, 2, 2)).tone, null);
  assert.equal(C.calibrate(many(90, 2, 4)).tone, "over");
  assert.equal(C.calibrate(many(50, 5, 1)).tone, "under");
  assert.equal(C.calibrate(many(80, 4, 1)).tone, "close");
});

test("the model keeps confidence (50..100 in tens) and turned (yes|partly|no); anything else is dropped", () => {
  const E = (d, r) => M.normalizeEntry({ title: "t", kind: "decision", decision: d, review: r });
  assert.equal(E({ confidence: 80 }).decision.confidence, 80);
  assert.equal(E({ confidence: "70" }).decision.confidence, 70);
  for (const bad of [0, 55, 110, "x", null, NaN]) assert.ok(!("confidence" in E({ confidence: bad }).decision), String(bad));
  assert.equal(E({}, { turned: "partly" }).review.turned, "partly");
  assert.ok(!("turned" in E({}, { turned: "kind of" }).review));
  assert.ok(!("confidence" in M.normalizeEntry({ title: "t", kind: "event", decision: { confidence: 80 } })), "only forks have one");
});
