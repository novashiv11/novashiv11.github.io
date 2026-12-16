// Kissa: the [[ and # suggestion list for text fields. One listener set per form (fields come and go), a list in the page flow
// under the field (no floating layer, so it works on a phone, in RTL and with the keyboard up). IME composition is never interrupted.
import { h, uid } from "./ui.js";
import { t } from "./i18n.js";
import { normalise } from "./search.js";
import { graph } from "./knowledge.js";
import { store } from "./core.js";

const TAG_OK = /^[\p{L}\p{M}\p{N}_-]{1,40}$/u;
const WORD = /[\p{L}\p{M}\p{N}_]/u;
const MAX = 6;

/** What the caret is inside: {mode:"link"|"theme", from, q} or null. */
export function triggerAt(text, caret) {
  const before = text.slice(0, caret);
  const l = /\[\[([^\[\]\n]{0,80})$/.exec(before);
  if (l) return { mode: "link", from: l.index, q: l[1] };
  const m = /#([\p{L}\p{M}\p{N}_-]{0,40})$/u.exec(before);
  if (m) {
    const prev = Array.from(before.slice(Math.max(0, m.index - 2), m.index)).pop();
    if (!prev || !(WORD.test(prev) || prev === "#" || prev === "&" || prev === "/")) return { mode: "theme", from: m.index, q: m[1] };
  }
  return null;
}

function suggestions(tr) {
  const q = normalise(tr.q.trim());
  if (tr.mode === "theme") {
    const g = graph();
    return [...g.themes].map(([k, ids]) => ({ label: g.themeNames.get(k).replace(/\s+/g, ""), n: ids.length })).filter((x) => TAG_OK.test(x.label) && normalise(x.label).startsWith(q))
      .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label)).slice(0, MAX).map((x) => ({ label: x.label, insert: `#${x.label} `, hint: t("th.count", { n: x.n }), kind: "theme" }));
  }
  const has = (s) => !q || normalise(s).includes(q);
  const people = store.cast.filter((c) => c.name && has(c.name)).sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({ label: c.name, hint: t("pick.cast"), kind: "cast" }));
  const pages = store.entries.filter((e) => e.title && has(e.title)).sort((a, b) => (b.date || "").localeCompare(a.date || "")).map((e) => ({ label: e.title, hint: t("pick.page"), kind: "page" }));
  return [...people, ...pages].filter((x, i, a) => !x.label.includes("]]") && !x.label.includes("\n") && a.findIndex((y) => y.label === x.label && y.kind === x.kind) === i).slice(0, MAX).map((x) => ({ ...x, insert: `[[${x.label}]]` }));
}

/** Wire the picker to every text field inside `root` (also fields added later). */
export function attachPicker(root) {
  let list = null, field = null, tr = null, items = [], at = 0, composing = false;
  const status = h("span", { class: "sr-only", role: "status" });
  const close = () => {
    if (list) { list.remove(); list = null; }
    status.textContent = ""; status.remove();
    if (field) { field.setAttribute("aria-expanded", "false"); field.removeAttribute("aria-activedescendant"); field.removeAttribute("aria-controls"); }
    tr = null; items = [];
  };
  const mark = () => { if (!list) return; [...list.children].forEach((li, i) => li.setAttribute("aria-selected", i === at ? "true" : "false")); const on = list.children[at]; if (on) field.setAttribute("aria-activedescendant", on.id); };
  const choose = (i) => {
    const it = items[i]; if (!it || !field || !tr) return;
    const v = field.value, caret = field.selectionStart;
    const tail = it.kind === "theme" ? "" : v.slice(caret).startsWith("]]") ? 2 : 0; // a closing ]] already typed is kept, not doubled
    const next = v.slice(0, tr.from) + it.insert + v.slice(caret + tail);
    const pos = tr.from + it.insert.length;
    const f = field;
    close();
    f.value = next; f.setSelectionRange(pos, pos); f.focus();
    f.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const open = () => {
    if (!list) {
      list = h("ul", { class: "picker", role: "listbox", id: uid("pick"), "aria-label": t("pick.label"), dir: "auto" });
      field.after(list);
      field.setAttribute("aria-controls", list.id); field.setAttribute("aria-expanded", "true"); field.setAttribute("aria-autocomplete", "list");
    }
    list.replaceChildren(...items.map((it, i) => h("li", { role: "option", id: `${list.id}-${i}`, class: "pick-opt", "data-kind": it.kind, onmousedown: (e) => e.preventDefault(), onclick: () => choose(i) },
      h("span", { class: "pick-label", dir: "auto" }, it.kind === "theme" ? `#${it.label}` : it.label), h("span", { class: "pick-hint muted small" }, it.hint))));
    list.after(status);
    status.textContent = t("pick.count", { n: items.length });
    mark();
  };
  const update = () => {
    if (composing || !field || field.type === "password") return;
    const f = field;
    tr = f.selectionStart === f.selectionEnd ? triggerAt(f.value, f.selectionStart) : null;
    items = tr ? suggestions(tr) : [];
    if (!items.length) { close(); return; }
    at = Math.min(at, items.length - 1);
    open();
  };
  const isText = (el) => el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && el.type === "text" && !el.hasAttribute("list") && !el.classList.contains("photo-cap")));
  root.addEventListener("compositionstart", (e) => { if (isText(e.target)) composing = true; });
  root.addEventListener("compositionend", (e) => { if (isText(e.target)) { composing = false; field = e.target; at = 0; update(); } });
  root.addEventListener("input", (e) => { if (!isText(e.target)) return; if (field !== e.target) { close(); field = e.target; } if (!e.isComposing) { at = 0; update(); } });
  root.addEventListener("keydown", (e) => {
    if (!list || e.target !== field || e.isComposing || composing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); at = (at + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length; mark(); list.children[at].scrollIntoView({ block: "nearest" }); }
    else if (e.key === "Enter") { e.preventDefault(); choose(at); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
  });
  root.addEventListener("keyup", (e) => { if (isText(e.target) && !composing && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) { field = e.target; update(); } });
  root.addEventListener("focusout", (e) => { if (e.target === field && !(e.relatedTarget && list && list.contains(e.relatedTarget))) setTimeout(() => { if (document.activeElement !== field) close(); }, 0); });
  root.addEventListener("click", (e) => { if (isText(e.target)) { if (field !== e.target) { close(); field = e.target; } update(); } });
}
