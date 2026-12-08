// 1.3 Paths: "Play it out" (choose a road), the "Next scene?" sheet, the Kissa tree and the "Your branches" card.
import * as M from "../model.js";
import * as G from "../game.js";
import * as db from "../db.js";
import * as P from "../paths.js";
import { h, svg, sheet } from "../ui.js";
import { t } from "../i18n.js";
import { haptic, play, reduced } from "../motion.js";
import { store, entryById, castById, saveEntry, snapshot, reward, toast, confirmSheet, fmtDate, didItHappen } from "../core.js";

/** A road's text, translated when it has a key (and with the character's current name). */
export const roadLabel = (r) => P.roadText(r, (id) => (castById(id) || {}).name);
const STAT = Object.fromEntries(G.STATS.map((s) => [s.id, s]));
const statOf = (trait) => STAT[trait === "selfAwareness" ? "awareness" : trait];

/** Trait chips: "+2 🦁 Courage", "−1 🤝 Bonds". Colour comes from the stat, never red or gold. */
export function traitChips(traits, cls = "") {
  const rows = Object.entries(P.cleanTraits(traits));
  if (!rows.length) return null;
  return h("span", { class: `tchips ${cls}`.trim() }, rows.map(([k, v]) => {
    const s = statOf(k);
    return h("span", { class: "tchip", "data-stat": s.id === "awareness" ? "self-awareness" : s.id, "data-trait": k, "data-sign": v > 0 ? "up" : "down" },
      `${v > 0 ? "+" : "−"}${Math.abs(v)} `, h("span", { "aria-hidden": "true" }, s.emoji), ` ${s.label}`);
  }));
}

const endingKey = { better: "better", "as-expected": "steady", mixed: "mixed", worse: "honest" };
/** "Honest ending: +3 🌱 Resilience" for an epilogue. */
export function epilogueChip(result, hasMoral) {
  const delta = P.traitDeltaForReview(result, hasMoral);
  return h("p", { class: "ending" }, h("span", { class: "ending-label" }, `${t(`ending.${endingKey[result] || "steady"}`)}: `), traitChips(delta));
}

function whyOf(road) {
  const base = t(`why.${road.type === "past" ? (road.key === "road.pastWorse" || /^Not like/.test(road.text) ? "pastWorse" : "past") : road.type}`, { name: (castById(road.ref) || {}).name || "" });
  return base;
}
function detailOf(road) {
  if (road.type !== "past") return null;
  const e = entryById(road.ref);
  if (!e) return null;
  const r = e.review ? M.RESULTS.find((x) => x.id === e.review.result) : null;
  return t("why.pastDetail", { title: e.title, result: r ? r.label.toLowerCase() : "" });
}

/** Count a look at a road not taken (3 of them earn a trope). */
export async function lookAtTwig(road) {
  const before = snapshot();
  const lookedAt = (store.looks || 0) + 1;
  store.looks = lookedAt;
  try { await db.setSetting("twigLooks", lookedAt); } catch { /* the look still counts this session */ }
  sheet((close) => h("div", { class: "stack" }, h("p", { class: "eyebrow" }, t("road.notTaken")), h("h2", { class: "serif" }, roadLabel(road)),
    h("p", { class: "muted" }, whyOf(road)), traitChips(road.traits), h("p", { class: "narrator" }, t("road.notTakenLine")),
    h("button", { type: "button", class: "btn", onclick: close }, t("common.close"))), { label: t("road.notTaken") });
  reward(before);
}

/** Chips fly from the chosen road to the protagonist tab. */
function flyChips(card) {
  const target = document.querySelector('.nav a[data-tab="you"] .ico');
  if (reduced() || !target || !card.animate) return;
  const b = target.getBoundingClientRect();
  card.querySelectorAll(".tchip").forEach((chip, i) => {
    const a = chip.getBoundingClientRect(), el = chip.cloneNode(true);
    el.classList.add("tchip-fly"); el.setAttribute("aria-hidden", "true");
    el.style.setProperty("left", `${a.left}px`); el.style.setProperty("top", `${a.top}px`);
    document.body.append(el);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const anim = el.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(.3)`, opacity: 0 }],
      { duration: 350, delay: i * 60, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both" });
    anim.finished.catch(() => {}).then(() => el.remove());
  });
}

/** The road splits: one trunk, one branch per road. The chosen one is gold and grows; the others become dashed. */
function roadmap(roads, chosenId) {
  const n = roads.length, W = 320, H = 92, y0 = H - 6;
  const g = svg("g", { fill: "none", "stroke-linecap": "round" });
  const xs = roads.map((_, i) => (n === 1 ? W / 2 : 36 + (i * (W - 72)) / (n - 1)));
  roads.forEach((r, i) => {
    const x = xs[i], state = !chosenId ? "open" : r.id === chosenId ? "chosen" : "left";
    g.append(svg("path", { class: `rm-road ${state}`, d: `M${W / 2} ${y0} C${W / 2} ${y0 - 30} ${x} ${y0 - 26} ${x} 24`, "stroke-width": state === "chosen" ? 5 : 3, pathLength: 100 }));
    g.append(svg("circle", { class: `rm-end ${state}`, cx: x, cy: 22, r: state === "chosen" ? 6 : 4 }));
    g.append(svg("text", { class: `rm-num ${state}`, x, y: 10, "text-anchor": "middle", "font-size": 13 }, String(i + 1)));
  });
  return svg("svg", { class: "roadmap", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": t("road.mapLabel", { n }) }, g);
}

export async function playIt({ params }) {
  const e = entryById(params.id);
  if (!e) return null;
  const d = M.today();
  const fork = e.kind === "decision";
  const root = h("div", { class: "stack" });
  root.append(h("a", { class: "btn ghost sm", href: `#/e/${e.id}` }, h("span", { class: "dir-icon" }, "‹"), " ", t("road.toPage")));
  root.append(h("header", { class: "page-head" }, h("p", { class: "eyebrow" }, t("road.eyebrow")), h("h1", {}, fork ? t("road.title") : t("road.titleNext")),
    h("p", { class: "narrator" }, fork ? t("road.scene", { title: e.title }) : t("road.sceneNext", { title: e.title }))));
  const state = { roads: e.paths ? e.paths.offered : P.roadsFor(e, store.entries, store.cast, d), chosenId: e.paths ? e.paths.chosenId : null };
  // A fork you already decided: point at the road that matches what you took (no ink, nothing saved).
  const tookText = fork && !state.chosenId && e.decision && e.decision.chose ? M.fold(e.decision.chose) : "";
  const tookId = tookText ? (state.roads.find((r) => M.fold(roadLabel(r)) === tookText) || {}).id : null;
  const mapHost = h("div", { class: "roadmap-wrap" }), list = h("ul", { class: "roads" }), after = h("div", { class: "stack" });
  const hint = h("p", { class: "muted small" }, t("road.hint"));
  root.append(hint, mapHost, list, after);

  function draw(fresh = false) {
    mapHost.replaceChildren(roadmap(state.roads, state.chosenId));
    hint.hidden = !!state.chosenId;
    list.replaceChildren(...state.roads.map((r, i) => {
      const st = !state.chosenId ? "open" : r.id === state.chosenId ? "chosen" : "left";
      const detail = detailOf(r), k = i + 1;
      const body = [
        h("span", { class: "tag" }, st === "chosen" ? t("road.yoursN", { k }) : st === "left" ? t("road.leftN", { k }) : t("road.num", { k })),
        h("span", { class: "text" }, roadLabel(r)), h("span", { class: "why" }, whyOf(r)), detail ? h("span", { class: "why detail" }, detail) : null,
        r.id === tookId ? h("span", { class: "why detail" }, t("road.tookThis")) : null, traitChips(r.traits)];
      const onclick = !state.chosenId ? () => choose(r) : st === "left" ? () => lookAtTwig(r) : null;
      return h("li", {}, h(onclick ? "button" : "div", { type: onclick ? "button" : null, class: "road", "data-state": st, "data-type": r.type, onclick }, body));
    }));
    after.replaceChildren();
    if (state.chosenId) {
      after.append(h("p", { class: "narrator" }, t("road.chosenLine")),
        h("div", { class: "actions" }, h("button", { type: "button", class: "btn primary", onclick: () => nextSheet(entryById(e.id)) }, t("next.title")),
          h("a", { class: "btn", href: `#/e/${e.id}` }, t("road.toPage"))));
    }
    if (fresh) {
      const chosen = list.querySelector('[data-state="chosen"]');
      if (chosen) { play(chosen, [{ transform: "scale(.97)" }, { transform: "scale(1.02)", offset: .5 }, { transform: "scale(1)" }], 320); flyChips(chosen); }
    }
  }
  async function choose(road) {
    if (!(await confirmSheet({ title: t("road.confirm"), text: `${roadLabel(road)}. ${t("road.confirmText")}`, ok: t("road.take") }))) return;
    try {
      const before = snapshot();
      const paths = { offered: state.roads, chosenId: road.id, at: new Date().toISOString() };
      const raw = { ...e, paths };
      raw.traits = P.traitsFor(raw);
      if (road.type === "patient" && e.decision) raw.decision = { ...e.decision, reviewBy: P.patientDate(d) };
      await saveEntry(raw);
      state.chosenId = road.id; haptic([12, 40, 12]);
      draw(true);
      reward(before, { path: true });
    } catch (err) { toast(M.storageErrorMessage(err)); }
  }
  draw();
  return root;
}

/** "Change road": the old road's planned step is closed (kept as a dashed twig), then Play it out opens again. */
export async function changeRoad(e) {
  if (!(await confirmSheet({ title: t("road.changeTitle"), text: t("road.changeText"), ok: t("road.change") }))) return;
  try {
    for (const k of store.entries.filter((x) => x.parentId === e.id && x.status === "planned")) await saveEntry({ ...k, status: "skipped" });
    const raw = { ...e, paths: { ...e.paths, chosenId: null, at: null } };
    raw.traits = P.traitsFor(raw);
    await saveEntry(raw);
    location.hash = `#/e/${e.id}/paths`;
  } catch (err) { toast(M.storageErrorMessage(err)); }
}

/** Next scene?: write the first step (nothing is saved until you tap Save), ask later, or leave it. */
export function nextSheet(entry) {
  const chosen = entry.paths && entry.paths.offered.find((o) => o.id === entry.paths.chosenId);
  sheet((close) => {
    const dateIn = h("input", { type: "date", id: "ask-on", value: P.patientDate(M.today()), "aria-label": t("next.askDate") });
    const askBox = h("div", { class: "stack", hidden: true }, dateIn,
      h("button", { type: "button", class: "btn primary", onclick: async () => {
        if (!dateIn.value) return;
        try { await saveEntry({ ...entry, decision: { ...(entry.decision || {}), reviewBy: dateIn.value } }); toast(t("next.asked", { date: fmtDate(dateIn.value) })); close(); } catch (err) { toast(M.storageErrorMessage(err)); }
      } }, t("common.save")));
    const canAsk = entry.kind === "decision" && !entry.review && !(chosen && chosen.type === "patient");
    return h("div", { class: "stack" }, h("h2", { class: "serif" }, t("next.title")), h("p", { class: "muted" }, t("next.sub")),
      h("button", { type: "button", class: "btn primary", onclick: () => { close(); location.hash = `#/new?parent=${encodeURIComponent(entry.id)}&road=1`; } }, t("next.write")),
      canAsk ? h("button", { type: "button", class: "btn", "aria-expanded": "false", onclick: (ev) => { askBox.hidden = !askBox.hidden; ev.currentTarget.setAttribute("aria-expanded", String(!askBox.hidden)); if (!askBox.hidden) dateIn.focus(); } }, t("next.ask")) : null,
      askBox, h("button", { type: "button", class: "btn ghost", onclick: close }, t("next.later")));
  }, { label: t("next.title") });
}

const cut = (s, n) => (Array.from(s).length > n ? `${Array.from(s).slice(0, n - 1).join("")}…` : s);

/** The Kissa tree: this page, the road you took (gold), pages that followed, and the roads not taken (faint, dashed). */
export function tree(e) {
  const kids = store.entries.filter((x) => x.parentId === e.id).sort((a, b) => a.date.localeCompare(b.date));
  const parent = e.parentId ? entryById(e.parentId) : null;
  const roads = e.paths ? e.paths.offered : [];
  if (!roads.length && !kids.length && !parent) return null;
  const rowH = 44, X = 28, items = [];
  if (parent) items.push({ k: "parent", e: parent, depth: 0 });
  items.push({ k: "self", e, depth: 0 });
  const chosen = roads.find((r) => r.id === (e.paths && e.paths.chosenId));
  // The step you wrote from the road you chose is the same step: one gold node that opens the page.
  const twin = chosen ? kids.find((c) => c.status !== "skipped" && M.fold(c.title) === M.fold(roadLabel(chosen))) : null;
  if (chosen) items.push({ k: "road", road: chosen, depth: 1, state: "chosen", kid: twin });
  for (const c of kids) if (c !== twin) items.push({ k: "kid", e: c, depth: chosen && c.status !== "skipped" ? 2 : 1, skipped: c.status === "skipped" });
  for (const r of roads) if (!chosen || r.id !== chosen.id) items.push({ k: "road", road: r, depth: 1, state: chosen ? "left" : "open" });
  const H = items.length * rowH + 8, g = svg("g", {});
  const link = (fn, label, node) => { node.setAttribute("tabindex", "0"); node.setAttribute("role", "link"); node.setAttribute("aria-label", label); node.addEventListener("click", fn);
    node.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); fn(); } }); return node; };
  const rowY = (i) => 22 + i * rowH;
  items.forEach((it, i) => {
    const y = rowY(i), x = X + it.depth * 22;
    const chosenIdx = items.findIndex((z) => z.k === "road" && z.state === "chosen");
    const anchorIdx = it.k === "self" ? items.findIndex((z) => z.k === "parent") : it.k === "parent" ? -1
      : it.k === "kid" && chosenIdx >= 0 && !it.skipped ? chosenIdx : items.findIndex((z) => z.k === "self");
    if (anchorIdx >= 0) {
      const ax = X + items[anchorIdx].depth * 22, solid = (it.k !== "road" || it.state === "chosen") && !it.skipped;
      g.append(svg("path", { class: `tr-line ${solid ? "gold" : "twig"}`, d: `M${ax} ${rowY(anchorIdx)} V${y} H${x - 7}`, fill: "none", "stroke-width": solid ? 3 : 2 }));
    }
    const text = it.k === "road" ? roadLabel(it.road) : it.e.title;
    const cls = it.k === "road" ? `tr-node road ${it.state}` : `tr-node ${it.k}${it.skipped ? " skipped" : ""}`;
    const node = svg("g", { class: cls }, svg("rect", { class: "hit", x: 0, y: y - rowH / 2, width: 340, height: rowH }),
      svg("circle", { cx: x, cy: y, r: it.k === "self" ? 8 : 6 }), svg("text", { x: x + 14, y: y + 5, "font-size": 14 }, cut(text, 30)));
    if (it.k === "road") {
      if (it.kid) link(() => { location.hash = `#/e/${it.kid.id}`; }, it.kid.title, node);
      else if (it.state === "chosen") node.append(svg("title", {}, text));
      else link(() => lookAtTwig(it.road), t("tree.twig", { text }), node);
    } else if (it.k !== "self") link(() => { location.hash = `#/e/${it.e.id}`; }, it.e.title, node);
    g.append(node);
  });
  return h("section", { class: "card tree" }, h("h2", { class: "section-title" }, t("tree.title")),
    svg("svg", { class: "kissa-tree", viewBox: `0 0 340 ${H}`, role: "group", "aria-label": t("tree.title") }, g), roads.length ? h("p", { class: "muted small" }, t("tree.help")) : null);
}

/** The planned scene on a page: "Did it happen?". */
export function plannedBlock(e) {
  return e.status === "planned" ? h("section", { class: "card planned" }, h("p", { class: "eyebrow" }, t("road.plannedTag")), didItHappen(e)) : null;
}

/** "Your branches" on the protagonist screen. */
export function branchesCard() {
  const s = P.branchSummary(store.entries, 5);
  const card = h("section", { class: "card branches" }, h("h3", {}, t("branches.title")));
  if (!s.played && !s.scenes) { card.append(h("p", { class: "muted" }, t("branches.none")), h("p", { class: "muted small" }, t("branches.hint"))); return card; }
  card.append(h("div", { class: "stats" }, statTile(s.played, t("branches.played")), statTile(s.scenes, t("branches.scenes")), statTile(s.notTaken, t("branches.left"))),
    h("ul", { class: "list" }, s.last.map(({ entry, chosen, result }) => h("li", {}, h("a", { href: `#/e/${entry.id}` },
      h("span", { class: "grow" }, h("span", { class: "t" }, chosen ? roadLabel(chosen) : entry.title), h("span", { class: "muted small from" }, t("branches.from", { title: entry.title }))),
      h("span", { class: "count" }, result ? M.RESULTS.find((r) => r.id === result).emoji : t("branches.waiting")))))));
  return card;
}
const statTile = (n, label) => h("div", { class: "stat" }, h("div", { class: "n value" }, n), h("div", { class: "label" }, label));

/** Planned scenes that are due today (for the Today screen). */
export function dueRoads(entries, today) {
  return (entries || []).filter((e) => e.status === "planned" && e.date <= today).sort((a, b) => a.date.localeCompare(b.date));
}
