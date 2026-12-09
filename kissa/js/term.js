// Explain-on-tap: story words get a dotted underline; tap for a one-line definition and a tiny example.
import { h } from "./ui.js";
import { t } from "./i18n.js";
import * as db from "./db.js";

export const TERMS = ["page", "ink", "chapter", "volume", "character", "trope", "hook", "cliffhanger", "epilogue", "moral", "flashback", "callback",
  "retell", "arc", "protagonist", "backstage", "fork", "conflict", "mystery", "discovery", "comic", "dark", "turning", "fourth", "footnote", "theme"];

let open = null; // { btn, pop }
let n = 0;

function close(refocus = false) {
  if (!open) return;
  const { btn, pop } = open; open = null;
  pop.remove(); btn.setAttribute("aria-expanded", "false");
  document.removeEventListener("keydown", onKey, true); document.removeEventListener("pointerdown", onOutside, true);
  window.removeEventListener("hashchange", onHash); window.removeEventListener("resize", onHash);
  if (refocus && btn.isConnected) btn.focus();
}
const onKey = (e) => { if (e.key === "Escape" && open) { e.stopPropagation(); close(true); } };
const onOutside = (e) => { if (open && !open.pop.contains(e.target) && !open.btn.contains(e.target)) close(); };
const onHash = () => close();

function show(btn, id) {
  close();
  const pop = h("div", { class: "term-pop", role: "note", id: `tp${++n}` },
    h("p", { class: "def" }, t(`term.${id}`)), h("p", { class: "eg" }, h("span", { class: "eyebrow" }, t("term.eg")), " ", t(`term.${id}.eg`)));
  document.body.append(pop);
  btn.setAttribute("aria-expanded", "true"); btn.setAttribute("aria-controls", pop.id);
  const r = btn.getBoundingClientRect(), w = Math.min(280, window.innerWidth - 24), pw = pop.offsetWidth || w;
  pop.style.setProperty("max-inline-size", `${w}px`);
  const left = Math.max(12, Math.min(window.innerWidth - pw - 12, r.left + r.width / 2 - pw / 2));
  const below = r.bottom + 8 + pop.offsetHeight < window.innerHeight || r.top < pop.offsetHeight + 16;
  pop.style.setProperty("left", `${left}px`);
  pop.style.setProperty("top", `${below ? r.bottom + 8 : Math.max(8, r.top - 8 - pop.offsetHeight)}px`);
  open = { btn, pop };
  document.addEventListener("keydown", onKey, true); document.addEventListener("pointerdown", onOutside, true);
  window.addEventListener("hashchange", onHash); window.addEventListener("resize", onHash);
}

/** A tappable story word. `label` defaults to the term's own name. */
export function term(id, label) {
  const btn = h("button", { type: "button", class: "term", "aria-expanded": "false", "aria-haspopup": "true" }, label || t(`term.${id}.w`));
  btn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); if (open && open.btn === btn) close(true); else show(btn, id); });
  return btn;
}

// ---------- plain glosses: the first time a themed word shows up on screen, say what it means in plain words, once ----------
let seen = new Set();
/** Load which glosses were already shown (one settings string). Call at boot. */
export async function loadGlosses() {
  try { seen = new Set(String(await db.getSetting("seenGloss", "")).split(",").filter(Boolean)); } catch { seen = new Set(); }
}
/** A one-line plain gloss for `id` (ink, chapter, trope, hook, cliffhanger, fork), or null once it has been seen. It counts as seen only after it was really on screen. */
export function gloss(id) {
  if (seen.has(id)) return null;
  const el = h("p", { class: "gloss", "data-gloss": id }, t(`gloss.${id}`));
  setTimeout(() => {
    if (!el.isConnected || !el.getClientRects().length || seen.has(id)) return;
    seen.add(id); db.setSetting("seenGloss", [...seen].join(",")).catch(() => {});
  }, 1500);
  return el;
}
