// Print your kissa: a book layout for one year (cover, contents, chapters, entries). Screen shows it as paper; @media print keeps only the book.
import * as M from "../model.js";
import { narrate, chapterTitle, volumeTitle } from "../narrator.js";
import { h } from "../ui.js";
import { t } from "../i18n.js";
import { roadLabel } from "./paths.js";
import * as db from "../db.js";
import { rich } from "../richtext.js";
import { fmtLen } from "../capture.js";
import { photoUrl } from "../photoview.js";
import * as RU from "../rules.js";
import { peopleAppendix } from "./peoplebook.js";
import { store, happened, fmtDate, pageNo, castById, entryById } from "../core.js";

const para = (text) => String(text || "").split(/\n+/).filter(Boolean).map((p) => h("p", {}, rich(p)));
const kv = (label, v) => (v ? h("p", { class: "p-kv" }, h("span", { class: "p-label" }, `${label} `), rich(v)) : null);

/** The Kissa tree of a page as an indented text list (a fork, its roads, what came next); null when the page has none. */
function treeList(e) {
  const kids = store.entries.filter((x) => x.parentId === e.id && x.status !== "skipped").sort((a, b) => a.date.localeCompare(b.date));
  const parent = e.parentId ? entryById(e.parentId) : null;
  const roads = e.paths ? e.paths.offered : [];
  if (!parent && !kids.length && !roads.length) return null;
  const chosen = e.paths && e.paths.chosenId;
  const inner = h("ul", {},
    ...roads.map((r) => h("li", {}, r.id === chosen ? t("print.tree.took", { text: roadLabel(r) }) : t("print.tree.left", { text: roadLabel(r) }))),
    ...kids.map((k) => h("li", {}, t("print.tree.next", { title: k.title }))));
  const here = h("li", { class: "here" }, t("print.tree.here"), inner.children.length ? inner : null);
  return h("div", { class: "p-tree" }, h("p", { class: "p-label" }, t("tree.title")),
    h("ul", {}, parent ? h("li", {}, t("print.tree.from", { title: parent.title }), h("ul", {}, here)) : here));
}

const voices = new Map(); // page id -> voice notes (no blobs are read)
function entryEl(e) {
  const k = M.kindOf(e.kind), cast = e.castIds.map(castById).filter(Boolean);
  const el = h("article", { class: "p-entry", "data-kind": e.kind },
    h("p", { class: "p-meta" }, `${t("page.no", { n: pageNo(e) })} · ${fmtDate(e.date)} · ${k.emoji} ${k.label}${e.size === "major" ? ` · ${t("common.major")}` : ""}`),
    h("h3", { class: "p-title" }, e.title), h("p", { class: "p-narr" }, narrate(e, store.cast)),
    cast.length ? h("p", { class: "p-cast" }, cast.map((c) => c.name).join(" · ")) : null,
    e.body ? h("div", { class: "p-body" }, para(e.body)) : null,
    (voices.get(e.id) || []).map((v) => h("p", { class: "p-voice" }, t("voice.printLine", { len: fmtLen(v.ms) }))),
    e.photoIds && e.photoIds.length ? h("div", { class: "p-photos" }, e.photoIds.map((id, i) => h("figure", { class: "p-photo" }, h("img", { "data-photo": id, alt: t("photo.alt", { title: e.title, n: i + 1 }) }), h("figcaption", { "data-cap": id, hidden: true })))) : null);
  if (e.pros.length || e.cons.length) el.append(h("div", { class: "p-pc" },
    e.pros.length ? h("div", {}, h("p", { class: "p-label" }, t("form.pros")), h("ul", {}, e.pros.map((x) => h("li", {}, rich(x))))) : null,
    e.cons.length ? h("div", {}, h("p", { class: "p-label" }, t("form.cons")), h("ul", {}, e.cons.map((x) => h("li", {}, rich(x))))) : null));
  const d = e.decision;
  if (d) el.append(kv(t("form.options"), d.options), kv(t("form.chose"), d.chose), kv(t("form.why"), d.why), kv(t("form.expect"), d.expect), kv(t("page.confidence"), d.confidence ? `${d.confidence}%` : ""));
  if (e.belief) el.append(kv(t("page.belief.before"), e.belief.before), kv(t("page.belief.after"), e.belief.after));
  const f = e.fight;
  if (f) el.append(kv(t("form.about"), f.about), kv(t("form.myPart"), f.myPart), kv(t("page.status"), f.resolved ? t("page.resolved") : t("page.unresolved")), kv(t("form.how"), f.howResolved));
  if (e.reframe) el.append(kv(t("form.retell"), e.reframe));
  if (e.review) {
    const r = M.RESULTS.find((x) => x.id === e.review.result);
    el.append(h("div", { class: "p-end" }, h("p", { class: "p-label" }, t("page.epilogue")), r ? h("p", {}, `${r.emoji} ${r.label}`) : null,
      e.review.what ? h("p", {}, rich(e.review.what)) : null, e.review.lesson ? h("p", { class: "p-moral" }, `${t("page.moral")} `, rich(e.review.lesson)) : null,
      e.review.turned ? h("p", {}, `${t("review.turned")} ${t(`review.turned.${e.review.turned}`)}`) : null));
  }
  if (e.answer) el.append(h("div", { class: "p-end" }, h("p", { class: "p-label" }, t("page.answer")), para(e.answer.text)));
  el.append(treeList(e));
  return el;
}

export default async function print({ params }) {
  const year = params.id;
  const list = store.entries.filter((e) => happened(e) && e.date.startsWith(`${year}-`));
  const root = h("div", { class: "stack print-view" });
  const bar = h("div", { class: "print-bar no-print stack" },
    h("a", { class: "btn ghost sm", href: "#/more" }, h("span", { class: "dir-icon" }, "‹"), " ", t("page.backBtn")));
  root.append(bar);
  if (!list.length) { bar.append(h("p", { class: "muted empty" }, t("print.empty", { year }))); return root; }
  const printBtn = h("button", { type: "button", class: "btn primary", id: "print-now", onclick: () => window.print() }, t("print.now"));
  // Private people notes (dates, things to remember) go into the book only when asked for, and never stay ticked.
  const people = h("input", { type: "checkbox", id: "print-people", onchange: () => { const cur = book.querySelector("#p-people"); if (cur) cur.remove(); if (people.checked) book.append(peopleAppendix(store.cast)); } });
  bar.append(printBtn, h("p", { class: "hint" }, t("print.hint")), h("div", { class: "field check print-people" }, people, h("label", { for: "print-people" }, t("print.people.opt"), h("span", { class: "hint block" }, t("print.people.help")))));
  voices.clear();
  for (const v of await db.all("voice")) voices.set(v.entryId, [...(voices.get(v.entryId) || []), v]);
  const groups = M.groupByMonth(list).reverse();
  const book = h("div", { class: "p-book" });
  book.append(h("section", { class: "p-cover" }, h("p", { class: "p-brand" }, t("brand.name")), h("h1", { class: "p-arc" }, volumeTitle(year, store.entries)),
    h("p", { class: "p-vol" }, t("story.volume", { year })), h("p", { class: "p-count" }, t("print.pages", { n: list.length }))));
  book.append(h("section", { class: "p-contents" }, h("h2", {}, t("print.contents")),
    h("ol", {}, groups.map((g) => h("li", {}, h("span", { class: "p-ch" }, g.label), " ", h("span", { class: "p-chn" }, chapterTitle(g.entries)), " ", h("span", { class: "p-chc" }, t("story.count", { n: g.entries.length })))))));
  for (const g of groups) {
    book.append(h("section", { class: "p-chapter" }, h("header", {}, h("p", { class: "p-chno" }, g.label), h("h2", {}, chapterTitle(g.entries))),
      [...g.entries].reverse().map(entryEl)));
  }
  const { live, gone } = RU.split(store.rules); // the last pages of the book: the rules, and the ones left behind
  const rulesList = (rs) => h("ol", {}, rs.map((r) => h("li", {}, rich(r.text), (r.sources || []).length ? h("span", { class: "p-from" }, [...new Set(r.sources.map((x) => x.id))].map(entryById).filter(Boolean).map((e) => e.title).join(" · ")) : null)));
  if (live.length || gone.length) book.append(h("section", { class: "p-rules" }, live.length ? [h("h2", {}, t("print.rules")), rulesList(live)] : null, gone.length ? [h("h2", {}, t("print.rulesOut")), rulesList(gone)] : null));
  root.append(book);
  // Photos (fit to the page width, never split across pages) load after the book is on screen; Print waits for them.
  const imgs = [...book.querySelectorAll("img[data-photo]")];
  if (imgs.length) {
    printBtn.disabled = true; printBtn.textContent = t("print.loading");
    (async () => {
      for (const img of imgs) {
        try {
          const u = await photoUrl(img.dataset.photo, "blob"), row = await db.getPhoto(img.dataset.photo);
          if (u) { img.src = u; await img.decode().catch(() => {}); }
          const cap = book.querySelector(`figcaption[data-cap="${CSS.escape(img.dataset.photo)}"]`);
          if (cap && row && row.caption) { cap.textContent = row.caption; cap.hidden = false; }
        } catch { /* a missing picture just leaves its space empty */ }
      }
      if (printBtn.isConnected) { printBtn.disabled = false; printBtn.textContent = t("print.now"); root.dataset.photos = "ready"; }
    })();
  }
  return root;
}
