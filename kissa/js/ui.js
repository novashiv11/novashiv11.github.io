// DOM helpers. Text only ever goes in through text nodes / textContent; never innerHTML.
const PROPS = new Set(["value", "checked", "disabled", "selected", "indeterminate", "multiple", "required"]);

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  const late = [];
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "vars") for (const [n, x] of Object.entries(v)) el.style.setProperty(n, String(x));
    else if (PROPS.has(k)) late.push([k, v]);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  add(el, kids);
  for (const [k, v] of late) el[k] = v;
  return el;
}

const nativeAppend = Element.prototype.append;
export function add(el, kids) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) add(el, k);
    else nativeAppend.call(el, k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return el;
}
// Native append/replaceChildren print "null" and "[object HTMLDivElement]" for null/array children.
// Route every call through add() so null/false are skipped and arrays are flattened, app-wide.
Element.prototype.append = function (...kids) { add(this, kids); };
const nativeReplace = Element.prototype.replaceChildren;
Element.prototype.replaceChildren = function (...kids) { nativeReplace.call(this); add(this, kids); };

export function svg(tag, attrs, ...kids) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined && v !== false) el.setAttribute(k, String(v));
  add(el, kids);
  return el;
}

export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

let n = 0;
export const uid = (p = "f") => `${p}${++n}`;

/** A labelled form field: returns {el, input}. */
export function field(label, input, { hint, optional, cls = "" } = {}) {
  const id = input.id || uid();
  input.id = id;
  const hintEl = hint ? h("p", { class: "hint", id: `${id}-h` }, hint) : null;
  if (hintEl) input.setAttribute("aria-describedby", `${id}-h`);
  const el = h("div", { class: `field ${cls}`.trim() }, h("label", { for: id }, label, optional ? h("span", { class: "opt" }, ` ${optional}`) : null), input, hintEl);
  return { el, input };
}

/** A modal sheet; build(close) returns children. Resolves nothing: use close(value) from inside. */
export function sheet(build, { label } = {}) {
  const dlg = h("dialog", { class: "sheet", "aria-label": label || null });
  const prev = document.activeElement;
  const close = () => { if (dlg.open) dlg.close(); };
  // Going Back (or any route change) closes every sheet, so a confirm never outlives the screen it was about.
  const away = () => close();
  window.addEventListener("hashchange", away); window.addEventListener("popstate", away);
  dlg.addEventListener("close", () => { window.removeEventListener("hashchange", away); window.removeEventListener("popstate", away); dlg.remove(); if (prev && prev.focus && document.contains(prev)) prev.focus(); });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
  dlg.append(h("div", { class: "inner" }, h("div", { class: "grab", "aria-hidden": "true" }), build(close)));
  document.body.append(dlg);
  dlg.showModal();
  return { dlg, close };
}
