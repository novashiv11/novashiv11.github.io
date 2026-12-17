// Kissa map (#/map): an on-device constellation of people, #threads and big pages, drawn as SVG from js/maplayout.js.
// Drag to pan, pinch / wheel / buttons to zoom, every dot is a real link, and "Show as list" is the same thing as text.
import * as M from "../model.js";
import { h, svg } from "../ui.js";
import { t } from "../i18n.js";
import { store, fmtDate } from "../core.js";
import { graph } from "../knowledge.js";
import { buildMap, clampView, zoomAt, ZOOM } from "../maplayout.js";
import { reduced } from "../motion.js";

const HREF = { person: (r) => `#/cast/${encodeURIComponent(r)}`, thread: (r) => `#/t/${encodeURIComponent(r)}`, page: (r) => `#/e/${encodeURIComponent(r)}` };
const MORE = { people: "#/cast", threads: "#/threads", pages: "#/story" };
const typeOf = (id) => M.CAST_TYPES.find((x) => x.id === id) || M.CAST_TYPES[0];
const short = (s, n) => { const a = Array.from(String(s)); return a.length > n ? `${a.slice(0, n - 1).join("")}…` : s; };

/** The words a screen reader (and the list) hears for a node. */
function nameOf(n) {
  if (n.type === "person") return t("map.node.person", { name: n.label, n: n.n });
  if (n.type === "thread") return t("map.node.thread", { name: n.label, n: n.n });
  if (n.type === "page") return t("map.node.page", { title: n.label, kind: M.kindOf(n.kind).label, date: fmtDate(n.date) });
  return t(`map.more.${n.ref}`, { n: n.n });
}
const hrefOf = (n) => (n.type === "more" ? MORE[n.ref] : HREF[n.type](n.ref));

export default async function map() {
  const g = graph(), themes = [...g.themes].map(([key, ids]) => ({ key, name: g.themeNames.get(key), ids }));
  const m = buildMap({ entries: store.entries, cast: store.cast, themes });
  const root = h("div", { class: "stack map-view" }, h("a", { class: "btn ghost sm", href: "#/cast" }, h("span", { class: "dir-icon" }, "‹"), " ", t("nav.cast")),
    h("header", { class: "page-head" }, h("h1", {}, t("map.title")), h("p", { class: "plain" }, t("map.sub"))));
  if (m.empty) { root.append(h("div", { class: "empty card" }, h("h2", {}, t("map.empty.title")), h("p", {}, t("map.empty.text")), h("a", { class: "btn primary", href: "#/new" }, t("nav.write")))); return root; }

  const S = m.size, byId = new Map(m.nodes.map((n) => [n.id, n]));
  // ----- the drawing
  const world = svg("g", { class: "map-world" });
  const mapSvg = svg("svg", { class: "map-svg", viewBox: `0 0 ${S} ${S}`, role: "group", "aria-label": t("map.label"), "aria-describedby": "map-keys", tabindex: "0" }, world);
  world.append(svg("g", { "aria-hidden": "true" }, ["person", "thread", "page"].map((k) => svg("circle", { class: "ring", cx: S / 2, cy: S / 2, r: m.rings[k] }))));
  world.append(svg("g", { class: "edges", "aria-hidden": "true" }, m.edges.map((e) => { const a = byId.get(e.a), b = byId.get(e.b); return svg("line", { class: `edge e-${e.type}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y, "stroke-width": e.sw }); })));
  const labels = [];
  world.append(svg("g", { class: "nodes" }, m.nodes.map((n) => {
    const sh = n.type === "thread" ? svg("rect", { class: "shape", x: n.x - n.r, y: n.y - n.r, width: n.r * 2, height: n.r * 2, rx: n.r * 0.3 }) : svg("circle", { class: "shape", cx: n.x, cy: n.y, r: n.r });
    const glyph = n.type === "person" ? typeOf(n.kind).emoji : n.type === "page" ? M.kindOf(n.kind).emoji : n.type === "more" ? "+" : "#";
    const word = n.type === "more" ? "" : n.type === "thread" ? `#${n.label}` : n.label;
    const lbl = svg("text", { class: "n-label", x: n.x, y: n.y + n.r, dy: "1.15em", "text-anchor": "middle", display: "none" }, short(word, 16));
    labels.push([n, lbl]);
    return svg("a", { class: `node n-${n.type}${n.major ? " major" : ""}`, href: hrefOf(n), "aria-label": nameOf(n), "data-id": n.id, "data-kind": n.type === "page" ? n.kind : null },
      svg("circle", { class: "hit", cx: n.x, cy: n.y, r: n.hit }), sh, svg("text", { class: "glyph", x: n.x, y: n.y, "text-anchor": "middle", "dominant-baseline": "central", "font-size": Math.round(n.r * 1.3), "aria-hidden": "true" }, glyph), lbl);
  })));

  // ----- pan and zoom (the whole view is one {k, x, y} in drawing units; see clampView / zoomAt)
  let v = { k: 1, x: 0, y: 0 }, smooth = false;
  const ppu = () => mapSvg.getBoundingClientRect().width / S || 0.35; // screen pixels per drawing unit at zoom 1
  const apply = (nv, anim = false) => {
    v = clampView(nv, S, S);
    if (anim && !reduced()) { world.classList.add("smooth"); smooth = true; } else if (smooth) { world.classList.remove("smooth"); smooth = false; }
    world.style.transform = `translate(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px) scale(${v.k.toFixed(3)})`;
    mapSvg.dataset.k = v.k.toFixed(2);
    mapSvg.style.setProperty("--lbl", `${(12 / (ppu() * v.k)).toFixed(2)}px`); // labels keep a readable size on screen
    for (const [n, el] of labels) { const on = n.type !== "more" && v.k * n.step * ppu() >= 110; if ((el.getAttribute("display") === "none") === on) { if (on) el.removeAttribute("display"); else el.setAttribute("display", "none"); } }
    zin.disabled = v.k >= ZOOM.max - 0.001; zout.disabled = v.k <= ZOOM.min + 0.001; reset.disabled = v.k === 1 && v.x === 0 && v.y === 0;
  };
  const toUnits = (e) => { const r = mapSvg.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * S, y: ((e.clientY - r.top) / r.height) * S }; };
  const mk = (txt, label, fn, id) => h("button", { type: "button", class: "btn", id, "aria-label": label, onclick: fn }, txt);
  const zin = mk("+", t("map.zoomIn"), () => apply(zoomAt(v, ZOOM.step, S / 2, S / 2, S, S), true), "map-in");
  const zout = mk("−", t("map.zoomOut"), () => apply(zoomAt(v, 1 / ZOOM.step, S / 2, S / 2, S, S), true), "map-out");
  const reset = h("button", { type: "button", class: "btn", id: "map-reset", onclick: () => apply({ k: 1, x: 0, y: 0 }, true) }, t("map.reset"));
  const ptrs = new Map();
  let drag = null, pinch = null, moved = false;
  mapSvg.addEventListener("pointerdown", (e) => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false;
    if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, v: { ...v } };
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, v: { ...v }, c: toUnits({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }) }; drag = null; moved = true; }
  });
  mapSvg.addEventListener("pointermove", (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()], c = toUnits({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }), z = zoomAt(pinch.v, (Math.hypot(a.x - b.x, a.y - b.y) || 1) / pinch.d, pinch.c.x, pinch.c.y, S, S);
      apply({ k: z.k, x: z.x + (c.x - pinch.c.x), y: z.y + (c.y - pinch.c.y) });
    } else if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!moved && Math.hypot(dx, dy) < 5) return; // a tap stays a tap
      if (!moved) { moved = true; try { mapSvg.setPointerCapture(e.pointerId); } catch { /* ignore */ } } // from here the gesture is a drag: no link opens
      const k = S / mapSvg.getBoundingClientRect().width;
      apply({ k: drag.v.k, x: drag.v.x + dx * k, y: drag.v.y + dy * k });
    }
  });
  const up = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) drag = null; else if (ptrs.size === 1) { const [p] = [...ptrs.values()]; drag = { x: p.x, y: p.y, v: { ...v } }; } };
  mapSvg.addEventListener("pointerup", up); mapSvg.addEventListener("pointercancel", up);
  mapSvg.addEventListener("click", (e) => { if (moved && e.target.closest("a")) e.preventDefault(); moved = false; }, true);
  mapSvg.addEventListener("wheel", (e) => { e.preventDefault(); const p = toUnits(e); apply(zoomAt(v, Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0022), p.x, p.y, S, S)); }, { passive: false });
  mapSvg.addEventListener("keydown", (e) => {
    const step = S * 0.12, key = e.key;
    if (key === "+" || key === "=") apply(zoomAt(v, ZOOM.step, S / 2, S / 2, S, S), true);
    else if (key === "-" || key === "−" || key === "_") apply(zoomAt(v, 1 / ZOOM.step, S / 2, S / 2, S, S), true);
    else if (key === "0") apply({ k: 1, x: 0, y: 0 }, true);
    else if (key.startsWith("Arrow")) apply({ ...v, x: v.x + (key === "ArrowLeft" ? step : key === "ArrowRight" ? -step : 0), y: v.y + (key === "ArrowUp" ? step : key === "ArrowDown" ? -step : 0) }, true);
    else return;
    e.preventDefault();
  });
  mapSvg.addEventListener("focusin", (e) => { // Tab to a dot that is off screen: bring it into view
    const a = e.target.closest && e.target.closest("a.node"), n = a && byId.get(a.dataset.id);
    if (!n) return;
    const sx = v.x + n.x * v.k, sy = v.y + n.y * v.k;
    if (sx < 30 || sx > S - 30 || sy < 30 || sy > S - 30) apply({ k: v.k, x: S / 2 - n.x * v.k, y: S / 2 - n.y * v.k });
  });

  // ----- the same thing as text
  const list = h("div", { class: "stack", id: "map-list", hidden: true });
  const rowOf = (n) => {
    const meta = n.type === "person" ? t("cast.pages", { n: n.n }) : n.type === "thread" ? t("th.count", { n: n.n }) : n.type === "page" ? `${M.kindOf(n.kind).label} · ${fmtDate(n.date)}` : "";
    const withs = n.with.map((id) => byId.get(id)).filter(Boolean).map((x) => (x.type === "thread" ? `#${x.label}` : x.label)).join(t("common.sep"));
    return h("li", {}, h("a", { class: "mention", href: hrefOf(n) }, h("span", { class: "m-title", dir: n.type === "more" ? null : "auto" }, n.type === "more" ? nameOf(n) : n.type === "thread" ? `#${n.label}` : n.label),
      meta ? h("span", { class: "meta small muted" }, meta) : null, withs ? h("span", { class: "m-snip small", dir: "auto" }, t("map.with", { names: withs })) : null));
  };
  for (const [type, key] of [["person", "people"], ["thread", "threads"], ["page", "pages"]]) {
    const rows = m.nodes.filter((n) => n.ring === type).sort((a, b) => (a.type === "more") - (b.type === "more") || b.n - a.n || String(a.date || "").localeCompare(String(b.date || "")) || a.label.localeCompare(b.label));
    if (rows.length) list.append(h("section", { class: "stack" }, h("h2", { class: "section-title" }, t(`map.sec.${key}`)), h("ul", { class: "mention-list" }, rows.map(rowOf))));
  }
  const toggle = h("button", { type: "button", class: "btn", id: "map-toggle", "aria-controls": "map-list", "aria-expanded": "false", onclick: () => {
    const asList = !list.hidden;
    list.hidden = asList; stage.hidden = !asList; legend.hidden = !asList; for (const b of [zin, zout, reset]) b.hidden = !asList;
    toggle.textContent = t(asList ? "map.list" : "map.show"); toggle.setAttribute("aria-expanded", String(!asList));
  } }, t("map.list"));
  const stage = h("div", { class: "map-stage" }, mapSvg);
  const legend = h("ul", { class: "map-legend small muted" }, ["people", "threads", "pages"].map((k) => h("li", {}, t(`map.ring.${k}`))), h("li", {}, t("map.legend.lines")), h("li", { id: "map-keys" }, t("map.keys")));
  root.append(h("div", { class: "map-bar" }, zout, zin, reset, toggle), stage, legend, list);
  if (m.capped) root.append(h("p", { class: "muted small", id: "map-cap" }, t("map.cap", { people: m.shown.people, threads: m.shown.threads, pages: m.shown.pages })));
  queueMicrotask(() => apply(v));
  if ("ResizeObserver" in window) new ResizeObserver(() => { if (mapSvg.isConnected) apply(v); }).observe(mapSvg);
  return root;
}
