import * as M from "../model.js";
import * as G from "../game.js";
import { volumeTitle } from "../narrator.js";
import * as db from "../db.js";
import { h } from "../ui.js";
import { term, gloss } from "../term.js";
import { play } from "../motion.js";
import { t } from "../i18n.js";
import { store } from "../core.js";
import { branchesCard } from "./paths.js";
import { askButton } from "./ask.js";
import { yearsAvailable } from "../year.js";

export default async function you() {
  const d = M.today(), { entries, cast } = store;
  const st = G.stats(entries, cast), arc = G.archetype(st), lv = G.level(G.totalXp(entries, cast));
  const ins = M.insights(entries, cast, d);
  const root = h("div", { class: "stack" });
  root.append(h("header", { class: "page-head" }, h("h1", {}, term("protagonist", t("you.title"))), h("p", { class: "plain" }, t("head.you")),
    h("div", { class: "archetype" }, h("p", { class: "eyebrow" }, term("arc", t("you.arc"))), h("p", { class: "name" }, arc), h("p", { class: "sub" }, lv.level >= 10 ? t("ink.chapterLegend", { n: lv.level }) : t("ink.chapter", { n: lv.level, title: lv.title })))));
  root.append(h("ul", { class: "sheet-stats card" }, st.map((s) => h("li", { "data-stat": s.id === "awareness" ? "self-awareness" : s.id, vars: { "--v": (s.value / 100).toFixed(2) }, title: s.hint },
    h("span", { class: "emoji", "aria-hidden": "true" }, s.emoji), h("span", { class: "label" }, s.label), h("span", { class: "track", role: "img", "aria-label": `${s.label} ${s.value} / 100` }, h("span", { class: "fill" })), h("span", { class: "value" }, s.value)))));
  root.append(h("p", { class: "muted small legend" }, t("you.legend")), askButton({ light: true }));
  root.append(branchesCard());
  const live = store.rules.filter((r) => r.status !== "retired").length;
  root.append(h("section", { class: "card stack", id: "rules-card" }, h("h2", { class: "section-title" }, t("you.rules")), h("p", { class: "muted" }, live ? t("you.rulesLine", { n: live }) : t("you.rulesNone")),
    h("div", { class: "actions" }, h("a", { class: "btn primary", href: "#/rules" }, t("rules.open")), h("a", { class: "btn", href: "#/calibration" }, t("cal.title")))));
  root.append(h("section", { class: "card stack", id: "map-card" }, h("h2", { class: "section-title" }, t("map.title")), h("p", { class: "muted" }, t("map.sub")), h("div", { class: "actions" }, h("a", { class: "btn", href: "#/map" }, t("map.open")))));
  const years = yearsAvailable(entries);
  if (years.length) { // the year story is always here, for any year with enough pages
    const pick = h("select", { id: "year-pick", class: "year-pick" }, years.map((y) => h("option", { value: y }, y)));
    root.append(h("section", { class: "card year-row" }, h("h2", { class: "section-title" }, t("year.row")), h("p", { class: "muted" }, t("year.rowSub")),
      h("div", { class: "year-controls" }, h("label", { class: "sr-only", for: "year-pick" }, t("year.pick")), pick,
        h("button", { type: "button", class: "btn primary", id: "year-go", onclick: () => { location.hash = `#/year/${pick.value}`; } }, t("year.watch")))));
  }
  const bs = G.badges(entries, cast, d, { looks: store.looks }), got = bs.filter((b) => b.earned).length;
  // Tropes: only the earned ones (or the three closest when none yet), with "Show all".
  const tile = (b) => h("li", { class: "badge-tile", "data-earned": b.earned ? "true" : "false" },
    h("span", { class: "sticker", "aria-hidden": "true" }, b.emoji), h("span", { class: "name" }, b.name), h("span", { class: "hint" }, b.hint),
    b.earned ? null : h("span", { class: "mini", vars: { "--v": b.progress.toFixed(2) } }, `${b.have}/${b.need}`));
  const tropeList = h("ul", { class: "badges" }), tropeBtn = h("button", { type: "button", class: "btn ghost sm", "aria-expanded": "false" });
  let allTropes = false;
  const drawTropes = () => {
    const short = got ? bs.filter((b) => b.earned) : [...bs].sort((x, y) => y.progress - x.progress).slice(0, 3);
    tropeList.replaceChildren(...(allTropes ? bs : short).map(tile));
    tropeBtn.textContent = allTropes ? t("you.tropeFewer") : t("you.tropeAll", { n: bs.length });
    tropeBtn.setAttribute("aria-expanded", String(allTropes));
    tropeBtn.hidden = !allTropes && short.length >= bs.length;
  };
  tropeBtn.addEventListener("click", () => { allTropes = !allTropes; drawTropes(); });
  drawTropes();
  root.append(h("h2", { class: "section-title" }, term("trope", t("you.tropes", { got, total: bs.length }))), gloss("trope"), tropeList, tropeBtn);
  // Newly earned tropes flip from silhouette to colour once.
  const seenRaw = await db.getSetting("seenTropes", ""); // settings hold primitives only: ids joined by ","
  const seen = new Set(typeof seenRaw === "string" ? seenRaw.split(",").filter(Boolean) : []);
  const fresh = bs.filter((b) => b.earned && !seen.has(b.id)).map((b) => b.id);
  if (fresh.length) {
    queueMicrotask(() => requestAnimationFrame(() => {
      root.querySelectorAll('.badge-tile[data-earned="true"]').forEach((li, i) => {
        const b = bs.filter((x) => x.earned)[i];
        if (b && fresh.includes(b.id)) play(li.querySelector(".sticker"), [{ transform: "rotateY(90deg) scale(.8)", filter: "grayscale(1)" }, { transform: "rotateY(0) scale(1.12)", filter: "grayscale(0)", offset: .7 }, { transform: "rotateY(0) scale(1)" }], 350, { delay: i * 30 });
      });
    }));
    db.setSetting("seenTropes", [...new Set([...seen, ...fresh])].join(",")).catch(() => {});
  }
  if (!entries.length) { root.append(h("p", { class: "muted" }, t("you.empty"))); return root; }
  root.append(h("h2", { class: "section-title" }, t("you.insights")));
  const dc = ins.decisions;
  root.append(h("section", { class: "card" }, h("h3", {}, term("fork", t("you.forks"))),
    dc.total ? [h("div", { class: "stats" }, stat(dc.total, t("you.forksTotal")), stat(dc.reviewed, t("you.forksSeen")), stat(dc.pending, t("you.forksWaiting")), stat(dc.due, t("you.forksDue"))),
      h("ul", { class: "bars" }, [["better", dc.better], ["as-expected", dc.asExpected], ["mixed", dc.mixed], ["worse", dc.worse]].map(([r, n]) => h("li", { class: "bar", "data-result": r, vars: { "--v": dc.reviewed ? (n / dc.reviewed).toFixed(2) : 0 } },
        h("span", { class: "label" }, M.RESULTS.find((x) => x.id === r).label), h("span", { class: "track" }, h("span", { class: "fill" })), h("span", { class: "value" }, n))))] : h("p", { class: "muted" }, t("you.forksNone"))));
  root.append(h("section", { class: "card" }, h("h3", {}, t("you.feel")), ins.feelByMonth.length ? h("ul", { class: "bars" }, ins.feelByMonth.map((m) => h("li", { class: "bar diverge", "data-feel": Math.round(m.avg), vars: { "--v": (m.avg / 2).toFixed(2) } },
    h("span", { class: "label" }, m.label), h("span", { class: "track" }, h("span", { class: "fill" })), h("span", { class: "value" }, m.avg)))) : h("p", { class: "muted" }, t("you.feelNone"))));
  root.append(h("section", { class: "card" }, h("h3", {}, term("conflict", t("you.conflicts"))), ins.fightsByCast.length ? h("ul", { class: "list" }, ins.fightsByCast.map((f) => h("li", {}, h("a", { href: `#/cast/${f.castId}` }, h("span", { class: "grow" }, f.name), h("span", { class: "count" }, t("you.conflictCount", { n: f.count, open: f.unresolved })))))) : h("p", { class: "muted" }, t("you.conflictsNone"))));
  root.append(h("section", { class: "card" }, h("h3", {}, term("volume", t("you.volumes"))), ins.chapters.length ? ins.chapters.map((c) => h("div", {}, h("p", { class: "eyebrow" }, `${c.year} · ${volumeTitle(c.year, entries)}`),
    h("ul", { class: "list" }, c.entries.map((e) => h("li", {}, h("a", { href: `#/e/${e.id}` }, h("span", { class: "grow" }, e.title)))))) ) : h("p", { class: "muted" }, t("you.volumesNone"))));
  root.append(h("section", { class: "card" }, h("h3", {}, term("moral", t("you.morals"))), ins.lessons.length ? h("ul", { class: "list" }, ins.lessons.slice(0, 10).map((l) => h("li", {}, h("a", { href: `#/e/${l.entryId}` }, h("span", { class: "grow" }, h("span", { class: "quote" }, l.lesson), h("span", { class: "muted small" }, ` ${l.title}`)))))) : h("p", { class: "muted" }, t("you.moralsNone"))));
  root.append(h("section", { class: "card" }, h("h3", {}, term("mystery", t("you.mysteries"))), h("p", {}, t("you.mysteriesLine", { total: ins.questions.total, answered: ins.questions.answered }))));
  return root;
}
const stat = (n, label) => h("div", { class: "stat" }, h("div", { class: "n value" }, n), h("div", { class: "label" }, label));
