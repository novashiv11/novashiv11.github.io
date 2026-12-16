// Kissa: user text with links. Storage stays plain text ([[Name]] and #theme); chips are built here, with textContent only.
import { h } from "./ui.js";
import { t } from "./i18n.js";
import { parseRefs, refKey } from "./links.js";
import { targets } from "./knowledge.js";

export const themeHref = (key) => `#/t/${encodeURIComponent(key)}`;
/** A tappable theme chip for a tag or label (leading # optional). */
export const themeChip = (label) => { const l = String(label).replace(/^\s*#+/, "").trim(); return h("a", { class: "ref ref-theme", href: themeHref(refKey(l)) }, `#${l}`); };

/** Child nodes for `text`: plain strings with [[page]], [[character]], unresolved and #theme refs as chips. */
export function rich(text) {
  const s = typeof text === "string" ? text : String(text ?? "");
  const refs = parseRefs(s);
  if (!refs.length) return [s];
  const T = targets(), out = [];
  let i = 0;
  for (const r of refs) {
    if (r.start > i) out.push(s.slice(i, r.start));
    if (r.type === "theme") out.push(themeChip(r.label));
    else {
      const to = T.get(refKey(r.label));
      out.push(to ? h("a", { class: `ref ref-${to.type === "cast" ? "cast" : "page"}`, href: `#/${to.type === "cast" ? "cast" : "e"}/${encodeURIComponent(to.id)}` }, r.label) : h("span", { class: "ref ref-miss", title: t("ref.missing") }, r.label));
    }
    i = r.end;
  }
  if (i < s.length) out.push(s.slice(i));
  return out;
}
/** Text for use inside another link (no nested anchors): [[Name]] shown as Name. */
export const plain = (s) => String(s || "").replace(/\[\[|\]\]/g, "");
