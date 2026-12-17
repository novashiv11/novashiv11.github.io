// Kissa: Threads. A theme page (#/t/<tag>), the list of threads (#/threads) and the dossier "What do I know about X?" (#/ask/<q>).
import * as M from "../model.js";
import { h, svg } from "../ui.js";
import { t, dateLocale } from "../i18n.js";
import { store, entryById, castById, fmtDate } from "../core.js";
import { graph, searchIndex } from "../knowledge.js";
import { themeSummary, parseRefs, refKey, entryTexts } from "../links.js";
import { query } from "../search.js";
import { rich } from "../richtext.js";
import { pageRow } from "../linkui.js";

const back = (href, label) => h("a", { class: "btn ghost sm", href }, h("span", { class: "dir-icon" }, "‹"), " ", label);
const sec = (title, ...kids) => h("section", { class: "stack" }, h("h2", { class: "section-title" }, title), ...kids);
const askLink = (q) => h("a", { class: "btn", href: `#/ask/${encodeURIComponent(q)}` }, t("ask.about", { q }));
export const feelWord = (v) => M.FEELS.find((f) => f.value === Math.max(-2, Math.min(2, Math.round(v)))).label;
export const monthName = (m) => { const [y, mo] = m.split("-").map(Number); return new Date(y, mo - 1, 1).toLocaleDateString(dateLocale(), { month: "short", year: "numeric" }); };
const span = (first, last) => (first && last ? (first === last ? fmtDate(first) : t("th.span", { first: fmtDate(first), last: fmtDate(last) })) : "");

function peopleOf(list) {
  const n = new Map();
  for (const e of list) for (const id of new Set(e.castIds || [])) if (castById(id)) n.set(id, (n.get(id) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || castById(a[0]).name.localeCompare(castById(b[0]).name));
}
const peopleEl = (rows) => h("div", { class: "chips" }, rows.map(([id, n]) => h("a", { class: "chip", href: `#/cast/${encodeURIComponent(id)}` }, castById(id).name, n ? ` · ${n}` : "")));
const decisionsEl = (list) => h("ul", { class: "mention-list" }, list.map((d) => {
  const e = entryById(d.id), r = M.RESULTS.find((x) => x.id === d.result);
  return e ? pageRow(e, "", h("span", { class: "m-snip small" }, r ? h("span", { class: "badge", "data-result": r.id }, `${r.emoji} ${r.label}`) : h("span", { class: "badge open" }, t("th.stillOpen")))) : null;
}));
const lessonsEl = (list) => h("ul", { class: "lesson-list" }, list.map((l) => h("li", {}, h("p", { class: "quote" }, rich(l.lesson)), h("a", { class: "small", href: `#/e/${encodeURIComponent(l.id)}`, dir: "auto" }, `${l.title} · ${fmtDate(l.date)}`))));

/** A tiny line of the month-by-month feel, as inline SVG with a text summary for screen readers. */
export function sparkline(months) {
  const W = 160, H = 40, pad = 8, n = months.length;
  const x = (i) => (n === 1 ? W / 2 : pad + (i * (W - 2 * pad)) / (n - 1)), y = (v) => H - 4 - ((Math.max(-2, Math.min(2, v)) + 2) / 4) * (H - 8);
  const label = n === 1 ? t("th.trend1", { month: monthName(months[0].month), to: feelWord(months[0].avg) }) : t("th.trendN", { n, from: feelWord(months[0].avg), to: feelWord(months[n - 1].avg), first: monthName(months[0].month), last: monthName(months[n - 1].month) });
  return h("figure", { class: "trend" },
    svg("svg", { class: "spark", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": label },
      svg("line", { class: "mid", x1: 0, x2: W, y1: y(0), y2: y(0) }),
      n > 1 ? svg("polyline", { class: "line", points: months.map((m, i) => `${x(i).toFixed(1)},${y(m.avg).toFixed(1)}`).join(" ") }) : null,
      months.map((m, i) => svg("circle", { cx: x(i).toFixed(1), cy: y(m.avg).toFixed(1), r: 3 }))),
    h("figcaption", { class: "small muted", "aria-hidden": "true" }, n > 1 ? `${monthName(months[0].month)} – ${monthName(months[n - 1].month)}` : monthName(months[0].month)));
}

function themeSnippet(e, key) {
  for (const { text } of entryTexts(e)) {
    for (const r of parseRefs(text)) if (r.type === "theme" && refKey(r.label) === key) return text.slice(Math.max(0, r.start - 40), r.end + 60).replace(/\s+/g, " ").trim();
  }
  return (e.body || "").replace(/\s+/g, " ").slice(0, 100);
}

export async function theme({ params }) {
  const s = themeSummary(params.id, store.entries);
  const root = h("div", { class: "stack" }, back("#/threads", t("th.listTitle")));
  if (!s.count) { root.append(h("header", { class: "detail-head" }, h("p", { class: "eyebrow" }, t("th.eyebrow")), h("h1", { dir: "auto" }, `#${params.id.replace(/^#+/, "")}`)), h("div", { class: "empty card" }, h("h2", {}, t("th.none")), h("a", { class: "btn primary", href: "#/new" }, t("nav.write")))); return root; }
  const pages = s.entryIds.map(entryById).filter(Boolean);
  root.append(h("header", { class: "detail-head" }, h("p", { class: "eyebrow" }, t("th.eyebrow")), h("h1", { dir: "auto" }, `#${s.tag}`),
    h("p", { class: "muted" }, t("th.count", { n: s.count }), span(s.first, s.last) ? ` · ${span(s.first, s.last)}` : "")));
  root.append(h("div", { class: "actions" }, askLink(s.tag)));
  if (s.feelByMonth.length) root.append(sec(t("th.feelH"), sparkline(s.feelByMonth)));
  const kinds = Object.entries(s.kinds).sort((a, b) => b[1] - a[1]);
  root.append(sec(t("th.kindsH"), h("ul", { class: "badge-row" }, kinds.map(([k, n]) => { const kd = M.kindOf(k); return h("li", { class: "badge", "data-kind": k }, `${kd.emoji} ${kd.label} · ${n}`); }))));
  const people = peopleOf(pages);
  if (people.length) root.append(sec(t("th.peopleH"), peopleEl(people)));
  if (s.decisions.length) root.append(sec(t("th.decisionsH"), decisionsEl(s.decisions)));
  if (s.lessons.length) root.append(sec(t("th.lessonsH"), lessonsEl(s.lessons)));
  root.append(sec(t("th.timelineH"), h("ul", { class: "mention-list" }, pages.map((e) => pageRow(e, themeSnippet(e, s.key))))));
  return root;
}

export async function list() {
  const g = graph();
  const rows = [...g.themes].map(([k, ids]) => ({ k, name: g.themeNames.get(k), n: ids.length, last: (entryById(ids[ids.length - 1]) || {}).date })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  const root = h("div", { class: "stack" }, back("#/story", t("nav.story")), h("header", { class: "page-head" }, h("h1", {}, t("th.listTitle")), h("p", { class: "plain" }, t("th.listSub"))));
  if (!rows.length) { root.append(h("div", { class: "empty card" }, h("h2", {}, t("th.listEmpty.title")), h("p", {}, t("th.listEmpty.text")))); return root; }
  root.append(h("ul", { class: "mention-list" }, rows.map((r) => h("li", {}, h("a", { class: "mention", href: `#/t/${encodeURIComponent(r.k)}` }, h("span", { class: "m-title", dir: "auto" }, `#${r.name}`), h("span", { class: "meta small muted" }, `${t("th.count", { n: r.n })}${r.last ? ` · ${fmtDate(r.last)}` : ""}`))))));
  return root;
}

export async function dossier({ params }) {
  const q = params.id, idx = await searchIndex();
  const hits = query(idx, q, null, 400);
  const pages = hits.filter((x) => x.type === "entry").map((x) => ({ e: entryById(x.id), snippet: x.snippet })).filter((x) => x.e).sort((a, b) => (a.e.date || "").localeCompare(b.e.date || "") || String(a.e.id).localeCompare(String(b.e.id)));
  const named = hits.filter((x) => x.type === "cast" && castById(x.id));
  const root = h("div", { class: "stack" }, back("#/story", t("nav.story")), h("header", { class: "detail-head" }, h("p", { class: "eyebrow" }, t("ask.eyebrow")), h("h1", { dir: "auto" }, t("ask.dossier", { q }))));
  if (!pages.length && !named.length) {
    root.append(h("div", { class: "empty card" }, h("h2", {}, t("ask.none", { q })), h("div", { class: "actions" }, h("a", { class: "btn primary", href: "#/new" }, t("nav.write")), h("a", { class: "btn", href: `#/search?q=${encodeURIComponent(q)}` }, t("search.title")))));
    return root;
  }
  const first = pages.length ? pages[0].e.date : null, last = pages.length ? pages[pages.length - 1].e.date : null;
  if (pages.length) root.append(h("p", { class: "narrator" }, t("ask.sum", { n: pages.length, first: fmtDate(first), last: fmtDate(last) })));
  const ids = new Set(pages.map((p) => p.e.id));
  const ppl = peopleOf(pages.map((p) => p.e));
  for (const c of named.map((x) => x.id).reverse()) if (!ppl.some(([id]) => id === c)) ppl.unshift([c, 0]);
  if (ppl.length) root.append(sec(t("ask.peopleH"), peopleEl(ppl.slice(0, 12))));
  const g = graph();
  const th = [...g.themes].map(([k, list]) => ({ k, n: list.filter((id) => ids.has(id)).length })).filter((x) => x.n).sort((a, b) => b.n - a.n || a.k.localeCompare(b.k)).slice(0, 8);
  if (th.length) root.append(sec(t("ask.themesH"), h("div", { class: "chips" }, th.map((x) => h("a", { class: "chip", href: `#/t/${encodeURIComponent(x.k)}` }, `#${g.themeNames.get(x.k)} · ${x.n}`)))));
  const lessons = pages.filter((p) => p.e.review && p.e.review.lesson).map((p) => ({ id: p.e.id, title: p.e.title, date: p.e.date, lesson: p.e.review.lesson }));
  if (lessons.length) root.append(sec(t("ask.lessonsH"), lessonsEl(lessons.slice(0, 8))));
  const forks = pages.filter((p) => p.e.kind === "decision").map((p) => ({ id: p.e.id, result: p.e.review ? p.e.review.result : null }));
  if (forks.length) root.append(sec(t("ask.decisionsH"), decisionsEl(forks.slice(0, 8))));
  let shown = 20;
  const tl = h("ul", { class: "mention-list" }), more = h("button", { type: "button", class: "btn block", onclick: () => { shown += 20; draw(); } }, t("search.more"));
  const draw = () => { tl.replaceChildren(...pages.slice(0, shown).map((p) => pageRow(p.e, p.snippet))); more.hidden = shown >= pages.length; };
  draw();
  if (pages.length) root.append(sec(t("ask.timelineH"), tl, more));
  root.append(h("div", { class: "actions" }, h("a", { class: "btn", href: `#/search?q=${encodeURIComponent(q)}` }, t("search.title"))));
  return root;
}
