// The map layout: deterministic, capped, rings by type, weighted edges, zoom maths.
import test from "node:test";
import assert from "node:assert/strict";
import { buildMap, hash01, strokeFor, clampView, zoomAt, ZOOM, DEFAULTS } from "../js/maplayout.js";

function book(nPeople, nPages) {
  const cast = Array.from({ length: nPeople }, (_, i) => ({ id: `c${i}`, name: `P${i}` }));
  const themes = Array.from({ length: 12 }, (_, i) => ({ key: `t${i}`, name: `T${i}`, ids: [] }));
  const entries = Array.from({ length: nPages }, (_, i) => {
    const e = { id: `e${i}`, title: `E${i}`, date: `2026-0${1 + (i % 9)}-${String(1 + (i % 28)).padStart(2, "0")}`, kind: ["decision", "win", "setback", "event"][i % 4], size: i % 10 === 0 ? "major" : "minor", castIds: [`c${i % nPeople}`, `c${(i * 7) % nPeople}`] };
    themes[i % 12].ids.push(e.id);
    return e;
  });
  return { entries, cast, themes };
}
const dist = (n, s) => Math.hypot(n.x - s / 2, n.y - s / 2);

test("hash01 is stable and in [0, 1)", () => {
  assert.equal(hash01("abc"), hash01("abc"));
  assert.notEqual(hash01("abc"), hash01("abd"));
  for (const s of ["", "x", "नमस्ते", "😀"]) { const h = hash01(s); assert.ok(h >= 0 && h < 1); }
});
test("same input, same map (deterministic, whatever the input order)", () => {
  const b = book(30, 120);
  const a = JSON.stringify(buildMap(b));
  assert.equal(a, JSON.stringify(buildMap(b)));
  assert.equal(a, JSON.stringify(buildMap({ entries: [...b.entries].reverse(), cast: [...b.cast].reverse(), themes: [...b.themes].reverse() })));
});
test("rings by type: people inside threads inside big pages; nodes sit on their ring", () => {
  const m = buildMap(book(10, 60));
  const r = (t) => m.nodes.filter((n) => n.type === t).map((n) => dist(n, m.size));
  for (const t of ["person", "thread", "page"]) { const ds = r(t); assert.ok(ds.length); assert.ok(Math.max(...ds) - Math.min(...ds) < 1, t); }
  assert.ok(Math.max(...r("person")) < Math.min(...r("thread")) && Math.max(...r("thread")) < Math.min(...r("page")));
  assert.ok(m.nodes.filter((n) => n.type === "page").every((n) => ["decision", "win", "setback"].includes(n.kind)), "only forks, dark chapters and triumphs");
});
test("pages go clockwise by date, oldest at the top", () => {
  const m = buildMap(book(5, 40));
  const pages = m.nodes.filter((n) => n.type === "page");
  assert.ok(Math.abs(pages[0].x - m.size / 2) < 1 && pages[0].y < m.size / 2, "first page at the top");
  const dates = pages.map((n) => n.date);
  assert.deepEqual(dates, [...dates].sort());
});
test("300 people and 2000 pages: capped, smooth, says what it folded", () => {
  const b = book(300, 2000);
  const t0 = performance.now(), m = buildMap(b), ms = performance.now() - t0;
  assert.ok(ms < 400, `${ms} ms`);
  assert.ok(m.nodes.length <= DEFAULTS.people + DEFAULTS.threads + DEFAULTS.pages + 3, `${m.nodes.length} nodes`);
  assert.ok(m.edges.length <= DEFAULTS.edges);
  assert.equal(m.capped, true);
  assert.deepEqual([m.totals.people, m.shown.people, m.more.people], [300, DEFAULTS.people, 300 - DEFAULTS.people]);
  assert.equal(m.more.pages, m.totals.pages - m.shown.pages);
  assert.deepEqual(m.nodes.filter((n) => n.type === "more").map((n) => n.ref).sort(), ["pages", "people"]);
});
test("no overlap on a ring, tap targets never overlap, edges point at real nodes", () => {
  const m = buildMap(book(300, 2000)), ids = new Set(m.nodes.map((n) => n.id));
  for (const e of m.edges) { assert.ok(ids.has(e.a) && ids.has(e.b)); assert.ok(e.w >= 1 && e.sw >= 1 && e.sw <= 6); }
  for (const t of ["person", "thread", "page"]) {
    const ring = m.nodes.filter((n) => n.ring === t);
    for (let i = 1; i < ring.length; i++) assert.ok(Math.hypot(ring[i].x - ring[i - 1].x, ring[i].y - ring[i - 1].y) >= ring[i].hit + ring[i - 1].hit - 1.5, `${t} hit areas overlap`);
  }
});
test("edge weight: person-thread weight counts shared pages; stroke grows with weight", () => {
  const entries = [1, 2, 3].map((i) => ({ id: `e${i}`, title: "x", date: `2026-01-0${i}`, kind: "event", castIds: ["a"] })).concat([{ id: "e4", title: "y", date: "2026-01-09", kind: "event", castIds: ["b"] }]);
  const m = buildMap({ entries, cast: [{ id: "a", name: "A" }, { id: "b", name: "B" }], themes: [{ key: "w", name: "work", ids: ["e1", "e2", "e3", "e4"] }] });
  const ab = m.edges.find((e) => e.a === "c:a" && e.b === "t:w"), bb = m.edges.find((e) => e.a === "c:b" && e.b === "t:w");
  assert.equal(ab.w, 3); assert.equal(bb.w, 1);
  assert.ok(ab.sw > bb.sw && strokeFor(1) === 1 && strokeFor(64) === 6);
});
test("empty, off-stage and planned: nothing to draw", () => {
  assert.equal(buildMap({}).empty, true);
  const m = buildMap({ entries: [{ id: "e", title: "x", date: "2026-01-01", kind: "win", castIds: ["a"], status: "planned" }], cast: [{ id: "a", name: "A", archived: true }], themes: [] });
  assert.equal(m.empty, true);
});
test("zoom: limits, the point under the finger stays, the map never leaves the box", () => {
  const S = 1000;
  assert.deepEqual(clampView({ k: 99, x: 5, y: 5 }, S, S), { k: ZOOM.max, x: 0, y: 0 });
  assert.equal(clampView({ k: 0.2, x: 0, y: 0 }, S, S).k, ZOOM.min);
  const v = zoomAt({ k: 1, x: 0, y: 0 }, 2, 250, 250, S, S);
  assert.equal(v.k, 2);
  assert.ok(Math.abs(v.x + 250 * 2 - 250) < 1e-9 && Math.abs(v.y + 250 * 2 - 250) < 1e-9, "the point under the finger stays");
  const far = clampView({ k: 2, x: -5000, y: 900 }, S, S);
  assert.deepEqual([far.x, far.y], [-1000, 0]);
});
