import * as M from "../model.js";
import { chapterTitle, volumeTitle } from "../narrator.js";
import { CHANGELOG } from "../changelog.js";
import { h } from "../ui.js";
import { t } from "../i18n.js";
import { store, entryRow, fmtDate, pageCount, happened } from "../core.js";

export default async function story({ query }) {
  const d = M.today();
  let q = "", chip = query.get("chip") || "all", older = false;
  const root = h("div", { class: "stack" }, h("header", { class: "page-head" }, h("h1", {}, t("story.title")), h("p", { class: "plain" }, t("head.story")), h("p", { class: "narrator" }, t("story.sub", { n: pageCount() }))));
  if (!store.entries.length) {
    root.append(h("div", { class: "empty card" }, h("h2", {}, t("story.empty.title")), h("p", {}, t("story.empty.text")), h("a", { class: "btn primary", href: "#/new" }, t("nav.write"))));
    return root;
  }
  root.append(h("div", { class: "actions" }, h("a", { class: "btn", href: "#/search" }, h("span", { "aria-hidden": "true" }, "🔎"), " ", t("search.title")), h("a", { class: "btn", href: "#/threads" }, h("span", { "aria-hidden": "true" }, "🧵"), " ", t("th.listTitle"))));
  const search = h("input", { type: "search", id: "sq", placeholder: t("story.search"), autocomplete: "off", oninput: (e) => { q = e.target.value; draw(); } });
  root.append(h("div", { class: "search" }, h("label", { class: "sr-only", for: "sq" }, t("story.searchLabel")), search));
  const chips = h("div", { class: "chips scroll", role: "group", "aria-label": t("story.filter") });
  const defs = [["all", t("story.all")], ...M.KIND_GROUPS.map((g) => [g.id, g.label]), ["major", t("common.major")], ["loops", t("story.loops")]];
  const list = h("div", { class: "stack" });
  const drawChips = () => chips.replaceChildren(...defs.map(([id, label]) => h("button", { type: "button", class: "chip", "aria-pressed": id === chip ? "true" : "false", onclick: () => { chip = id; drawChips(); draw(); } }, label)));
  root.append(chips, list);
  function draw() {
    let items = store.entries;
    if (chip === "loops") { const l = M.openLoops(items, d); const ids = new Set([...l.dueReviews, ...l.openQuestions, ...l.unresolvedFights].map((e) => e.id)); items = items.filter((e) => ids.has(e.id)); }
    else if (chip === "major") items = M.filterEntries(items, { q, size: "major" });
    else items = M.filterEntries(items, { q, kind: chip });
    if (chip === "loops" && q) items = M.filterEntries(items, { q });
    list.replaceChildren();
    if (!items.length) { list.append(h("p", { class: "muted empty" }, t("story.none"))); return; }
    let year = null, hidden = 0;
    const groups = M.groupByMonth(items), cap = chip === "all" && !older && !q ? 2 : Infinity; // the latest two months; older ones on request
    for (const [gi, g] of groups.entries()) {
      if (gi >= cap) { hidden += g.entries.length; continue; }
      const y = g.month.slice(0, 4);
      if (y !== year) { year = y; list.append(h("h2", { class: "volume" }, h("span", { class: "no" }, t("story.volume", { year: y })), " ", h("span", { class: "name" }, volumeTitle(y, store.entries)))); }
      list.append(h("div", { class: "month chapter" }, h("span", { class: "no" }, g.label), " ", h("span", { class: "name" }, chapterTitle(g.entries)), " ", h("span", { class: "count" }, t("story.count", { n: g.entries.filter(happened).length }))));
      list.append(h("ul", { class: "entries" }, g.entries.map((e) => entryRow(e))));
      const rev = CHANGELOG.find((c) => c.date.startsWith(g.month)); // one footnote a month: the newest revision
      if (rev) list.append(h("p", { class: "footnote" }, t("story.revised", { date: fmtDate(rev.date) })));
    }
    if (hidden) list.append(h("button", { type: "button", class: "btn block show-older", onclick: () => { older = true; draw(); } }, t("story.older", { n: hidden })));
  }
  drawChips(); draw();
  return root;
}
