// Kissa: the map layout. Pure, deterministic and force-free: no DOM, no clock, no randomness.
// Three concentric rings: people (inner), #threads (middle), big pages (outer: forks, dark chapters, triumphs).
// Pages sit by date (oldest at the top, clockwise). A person or a thread sits where the pages it touches sit (circular mean), then the ring
// is spread evenly in that order, so nothing overlaps and lines stay short. Edges are co-occurrence: person-page, thread-page and
// person-thread (weight = pages they share). To stay smooth at 300 people and 2000 pages only the busiest are drawn; the rest fold into a "+ more" star.

export const BIG_KINDS = ["decision", "setback", "win"];
export const DEFAULTS = { people: 36, threads: 24, pages: 48, edges: 160, size: 1000 };
const TAU = Math.PI * 2, START = -Math.PI / 2;

/** FNV-1a of a string as a number in [0, 1): a stable "random" angle. */
export function hash01(s) {
  let h = 0x811c9dc5;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h / 4294967296;
}
const r1 = (n) => Math.round(n * 10) / 10;
const happened = (e) => !e.status || e.status === "happened";
const byCount = (a, b) => b.n - a.n || String(a.key).localeCompare(String(b.key));
/** Stroke width for an edge of weight w (1 page = thin, many = up to 6). */
export const strokeFor = (w) => r1(Math.min(6, 1 + 1.5 * Math.log2(Math.max(1, w))));

/**
 * buildMap({entries, cast, themes}, opts) -> {size, nodes, edges, totals, shown, more, capped, empty}
 *  entries [{id, title, date, kind, size, castIds}], cast [{id, name, type, archived}], themes [{key, name, ids}].
 *  node: {id "c:…"|"t:…"|"e:…"|"more:…", type "person"|"thread"|"page"|"more", ref, label, x, y, r, hit (tap radius), step (gap to the next node on its ring), n, kind?, date?, ring, with: [node ids]}
 *  edge: {a, b, w, sw, type "page"|"thread"|"both"}
 */
export function buildMap({ entries = [], cast = [], themes = [] } = {}, opts = {}) {
  const O = { ...DEFAULTS, ...opts }, size = O.size, mid = size / 2, R = mid - 40;
  const ring = { person: R * 0.42, thread: R * 0.7, page: R };
  const live = new Map(cast.filter((c) => c && c.id && !c.archived).map((c) => [c.id, c]));
  const pages = entries.filter((e) => e && e.id && happened(e));
  const pageById = new Map(pages.map((e) => [e.id, e]));
  // people and threads by how many pages they touch
  const pc = new Map();
  for (const e of pages) for (const id of new Set(e.castIds || [])) if (live.has(id)) pc.set(id, (pc.get(id) || 0) + 1);
  const people = [...live.values()].map((c) => ({ key: c.id, n: pc.get(c.id) || 0, c })).sort(byCount);
  const threads = themes.map((t) => ({ key: t.key, name: t.name, ids: (t.ids || []).filter((id) => pageById.has(id)), n: 0 })).map((t) => ({ ...t, n: t.ids.length })).filter((t) => t.n).sort(byCount);
  const P = people.slice(0, O.people), T = threads.slice(0, O.threads);
  const shownP = new Set(P.map((p) => p.key)), tOf = new Map(); // page id -> shown thread keys
  for (const t of T) for (const id of t.ids) { if (!tOf.has(id)) tOf.set(id, []); tOf.get(id).push(t.key); }
  // big pages: major first, then the most connected, then the newest
  const links = (e) => (e.castIds || []).filter((id) => shownP.has(id)).length + (tOf.get(e.id) || []).length;
  const bigAll = pages.filter((e) => BIG_KINDS.includes(e.kind));
  const G = bigAll.map((e) => ({ e, major: e.size === "major" ? 1 : 0, l: links(e) }))
    .sort((a, b) => b.major - a.major || b.l - a.l || String(b.e.date).localeCompare(String(a.e.date)) || String(a.e.id).localeCompare(String(b.e.id))).slice(0, O.pages).map((x) => x.e)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.id).localeCompare(String(b.id)));
  const ang = new Map(); // node id -> angle
  const nodes = [];
  // outer ring: pages by date
  const slotsE = G.length + (bigAll.length > G.length ? 1 : 0), stepE = TAU / Math.max(1, slotsE);
  G.forEach((e, i) => ang.set(`e:${e.id}`, START + i * stepE));
  // inner rings: by where their pages sit (circular mean), else by hash; then spread evenly in that order
  const place = (rows, idOf, pagesOf) => rows.map((x) => {
    let sx = 0, sy = 0, k = 0;
    for (const pid of pagesOf(x)) { const a = ang.get(`e:${pid}`); if (a !== undefined) { sx += Math.cos(a); sy += Math.sin(a); k++; } }
    const a = k && Math.hypot(sx, sy) > 1e-9 ? Math.atan2(sy, sx) : START + hash01(idOf(x)) * TAU;
    return { x, a: ((a - START) % TAU + TAU) % TAU };
  }).sort((p, q) => p.a - q.a || String(idOf(p.x)).localeCompare(String(idOf(q.x))));
  const pagesOfPerson = new Map(); for (const e of pages) for (const id of new Set(e.castIds || [])) if (shownP.has(id)) { if (!pagesOfPerson.has(id)) pagesOfPerson.set(id, []); pagesOfPerson.get(id).push(e.id); }
  const pp = place(P, (p) => `c:${p.key}`, (p) => pagesOfPerson.get(p.key) || []), tt = place(T, (t) => `t:${t.key}`, (t) => t.ids);
  const moreP = people.length - P.length, moreT = threads.length - T.length, moreE = bigAll.length - G.length;
  const node = (id, type, ref, label, i, slots, n, extra = {}) => {
    const a = START + i * (TAU / Math.max(1, slots)), rad = ring[type === "more" ? extra.ring : type], step = (TAU * rad) / Math.max(1, slots);
    const nr = Math.max(3, Math.min(type === "page" ? 13 : 12 + Math.min(10, Math.sqrt(n) * 1.8), step * 0.4));
    nodes.push({ id, type, ref, label, x: r1(mid + rad * Math.cos(a)), y: r1(mid + rad * Math.sin(a)), r: r1(nr), hit: r1(Math.min(70, Math.max(nr, step / 2))), n, step: r1(step), ring: type === "more" ? extra.ring : type, ...extra, with: [] });
  };
  const slotsP = P.length + (moreP ? 1 : 0), slotsT = T.length + (moreT ? 1 : 0);
  pp.forEach(({ x }, i) => node(`c:${x.key}`, "person", x.key, x.c.name, i, slotsP, x.n, { kind: x.c.type }));
  if (moreP) node("more:people", "more", "people", "", P.length, slotsP, moreP, { ring: "person" });
  tt.forEach(({ x }, i) => node(`t:${x.key}`, "thread", x.key, x.name, i, slotsT, x.n));
  if (moreT) node("more:threads", "more", "threads", "", T.length, slotsT, moreT, { ring: "thread" });
  G.forEach((e, i) => node(`e:${e.id}`, "page", e.id, e.title, i, slotsE, 1, { kind: e.kind, date: e.date, major: e.size === "major" }));
  if (moreE) node("more:pages", "more", "pages", "", G.length, slotsE, moreE, { ring: "page" });
  // edges
  const E = new Map();
  const bump = (a, b, type) => { const k = `${a}|${b}`; const x = E.get(k); if (x) x.w++; else E.set(k, { a, b, w: 1, type }); };
  for (const e of G) {
    for (const id of new Set(e.castIds || [])) if (shownP.has(id)) bump(`c:${id}`, `e:${e.id}`, "page");
    for (const k of tOf.get(e.id) || []) bump(`t:${k}`, `e:${e.id}`, "page");
  }
  for (const e of pages) { // person-thread: every page that has both counts, not only the big ones
    const ts = tOf.get(e.id);
    if (!ts) continue;
    for (const id of new Set(e.castIds || [])) if (shownP.has(id)) for (const k of ts) bump(`c:${id}`, `t:${k}`, "thread");
  }
  const edges = [...E.values()].sort((a, b) => b.w - a.w || (a.a + a.b).localeCompare(b.a + b.b)).slice(0, O.edges).map((x) => ({ ...x, sw: strokeFor(x.w) }));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const near = new Map();
  for (const x of edges) { (near.get(x.a) || near.set(x.a, []).get(x.a)).push([x.b, x.w]); (near.get(x.b) || near.set(x.b, []).get(x.b)).push([x.a, x.w]); }
  for (const [id, l] of near) byId.get(id).with = l.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3).map((x) => x[0]);
  return {
    size, rings: { person: r1(ring.person), thread: r1(ring.thread), page: r1(ring.page) }, nodes, edges, empty: !nodes.length,
    totals: { people: people.length, threads: threads.length, pages: bigAll.length },
    shown: { people: P.length, threads: T.length, pages: G.length },
    more: { people: moreP, threads: moreT, pages: moreE }, capped: !!(moreP || moreT || moreE),
  };
}

/** The zoom limits and the clamp used by the view, kept here so tests can check them. */
export const ZOOM = { min: 1, max: 8, step: 1.5 };
/** Keep a pan/zoom view {k, x, y} (screen px, in a w x h box) from losing the map: k within ZOOM, and the content always covers the box. */
export function clampView(v, w, h) {
  const k = Math.max(ZOOM.min, Math.min(ZOOM.max, v.k || 1));
  return { k, x: Math.min(0, Math.max(w - w * k, v.x || 0)), y: Math.min(0, Math.max(h - h * k, v.y || 0)) };
}
/** Zoom by `f` around the screen point (cx, cy): the point under the finger stays where it is. */
export function zoomAt(v, f, cx, cy, w, h) {
  const k = Math.max(ZOOM.min, Math.min(ZOOM.max, v.k * f)), s = k / v.k;
  return clampView({ k, x: cx - (cx - v.x) * s, y: cy - (cy - v.y) * s }, w, h);
}
