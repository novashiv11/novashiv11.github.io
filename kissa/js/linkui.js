// Kissa: shared pieces of the "Threads" screens: "Mentioned in", "Related pages", snippet rows with highlights.
import * as M from "./model.js";
import { h } from "./ui.js";
import { t } from "./i18n.js";
import { store, entryById, castById, fmtShort } from "./core.js";
import { graph } from "./knowledge.js";
import { related } from "./links.js";
import { plain } from "./richtext.js";

/** Text with highlighted ranges, built from text nodes and <mark> (never HTML). */
export function hl(text, ranges = []) {
  const out = [], bare = (s) => s.replace(/\[\[|\]\]/g, ""); let i = 0; // [[link]] brackets are hidden per piece, so ranges stay aligned
  for (const [a, b] of ranges) { if (a < i || b > text.length) continue; if (a > i) out.push(bare(text.slice(i, a))); out.push(h("mark", {}, bare(text.slice(a, b)))); i = b; }
  if (i < text.length) out.push(bare(text.slice(i)));
  return out;
}
/** One tappable row: title, kind and date, and a snippet (string or {text, ranges}). */
export function pageRow(e, snippet, extra, title) {
  const k = M.kindOf(e.kind), sn = typeof snippet === "string" ? { text: plain(snippet), ranges: [] } : snippet;
  return h("li", {}, h("a", { class: "mention", href: `#/e/${encodeURIComponent(e.id)}`, "data-kind": e.kind },
    h("span", { class: "m-title", dir: "auto" }, title || e.title), h("span", { class: "meta small muted" }, `${k.emoji} ${k.label} · ${fmtShort(e.date)}`),
    sn && sn.text ? h("span", { class: "m-snip small", dir: "auto" }, hl(sn.text, sn.ranges)) : null, extra || null));
}
/** "Mentioned in": pages whose text links here with [[...]], newest first, one row per page. Null when there are none. */
export function mentionedIn(id) {
  const seen = new Set(), rows = [];
  for (const b of graph().backlinks.get(id) || []) { const e = entryById(b.fromId); if (e && !seen.has(e.id)) { seen.add(e.id); rows.push([e, b.snippet]); } }
  if (!rows.length) return null;
  rows.sort((a, b) => (b[0].date || "").localeCompare(a[0].date || "") || String(a[0].id).localeCompare(String(b[0].id)));
  return h("section", { class: "mentions stack", "aria-label": t("ment.title") }, h("h2", { class: "section-title" }, t("ment.title")), h("ul", { class: "mention-list" }, rows.map(([e, s]) => pageRow(e, s))));
}
/** "Related pages": up to 5, each with why ("Shares Asha, #job"). Null when there are none. */
export function relatedBlock(e) {
  const rows = related(e.id, store.entries, store.cast, 5);
  if (!rows.length) return null;
  const names = graph().themeNames;
  return h("section", { class: "related stack", "aria-label": t("rel.title") }, h("h2", { class: "section-title" }, t("rel.title")), h("ul", { class: "mention-list" }, rows.map((r) => {
    const o = entryById(r.id); if (!o) return null;
    const why = [...r.cast.map((id) => (castById(id) || {}).name).filter(Boolean), ...r.themes.map((k) => `#${names.get(k) || k}`), ...r.words.slice(0, 2).map((w) => t("rel.word", { w }))];
    return pageRow(o, "", h("span", { class: "m-snip small muted", dir: "auto" }, t("rel.shares", { what: why.join(t("common.sep")) })));
  })));
}
