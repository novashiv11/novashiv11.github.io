// First-run tour: three swipeable cards. Card 1 picks the language and promises privacy. Skip is always visible.
// Stored as setting `seenIntro`; replayable from Backstage.
import * as db from "./db.js";
import { h } from "./ui.js";
import { t, LANGS } from "./i18n.js";
import { setLang, savedPref } from "./lang.js";
import { reduced } from "./motion.js";

const CARDS = [["🌐", "tour.1"], ["✍️", "tour.2"], ["↩️", "tour.3"]];
let active = false;

export function showTour() {
  if (active) return;
  active = true;
  const prev = document.activeElement;
  let el = null, onKeyRef = null;
  const finish = async () => {
    document.removeEventListener("keydown", onKeyRef);
    try { await db.setSetting("seenIntro", true); } catch { /* ignore */ }
    el.remove(); active = false;
    if (prev && prev.focus && prev.isConnected) prev.focus(); else { const m = document.getElementById("main"); m && m.focus(); }
  };
  const mount = async () => {
    const pref = await savedPref();
    const langs = h("fieldset", { class: "seg lang tour-lang" }, h("legend", { class: "sr-only" }, t("lang.title")), h("div", { class: "opts" }, [["auto", t("lang.auto")], ...LANGS.map((l) => [l.id, l.name])].map(([v, name]) =>
      h("label", {}, h("input", { type: "radio", name: "tour-lang", value: v, checked: pref === v, onchange: async () => { try { await setLang(v); } catch { /* ignore */ } remount(); } }), h("span", { lang: v === "auto" ? null : v === "hinglish" ? "hi-Latn" : v }, name)))));
    const track = h("div", { class: "track", tabindex: "0", role: "group", "aria-label": t("tour.cards") },
      CARDS.map(([emoji, k], i) => h("section", { class: "tcard", "aria-label": t("tour.step", { i: i + 1, n: CARDS.length }) },
        i === 0 ? null : h("div", { class: "emoji", "aria-hidden": "true" }, emoji), h("h2", {}, t(`${k}.title`)), i === 0 ? langs : null, h("p", {}, t(`${k}.text`)))));
    const dots = h("div", { class: "dots", "aria-hidden": "true" }, CARDS.map(() => h("span", { class: "dot" })));
    const next = h("button", { type: "button", class: "btn primary block" }, t("tour.next"));
    const skip = h("button", { type: "button", class: "btn ghost sm skip" }, t("tour.skip"));
    el = h("div", { class: "tour", role: "dialog", "aria-modal": "true", "aria-label": t("tour.label") },
      h("div", { class: "panel", tabindex: "-1" }, h("div", { class: "top" }, h("p", { class: "eyebrow" }, t("tour.eyebrow")), skip), track, dots, next));
    let idx = 0;
    const sync = () => {
      idx = Math.round(Math.abs(track.scrollLeft) / Math.max(1, track.clientWidth));
      [...dots.children].forEach((d, i) => d.classList.toggle("on", i === idx));
      next.textContent = idx >= CARDS.length - 1 ? t("tour.begin") : t("tour.next");
    };
    const go = (i) => track.scrollTo({ left: (document.documentElement.dir === "rtl" ? -1 : 1) * i * track.clientWidth, behavior: reduced() ? "auto" : "smooth" });
    onKeyRef = (e) => {
      if (e.key === "Escape") finish();
      else if (e.target && e.target.type === "radio") return; // arrows move between the language options
      else if (e.key === "ArrowRight" && idx < CARDS.length - 1) go(idx + 1);
      else if (e.key === "ArrowLeft" && idx > 0) go(idx - 1);
    };
    track.addEventListener("scroll", sync, { passive: true });
    next.addEventListener("click", () => { if (idx >= CARDS.length - 1) finish(); else go(idx + 1); });
    skip.addEventListener("click", finish);
    document.addEventListener("keydown", onKeyRef);
    document.body.append(el);
    sync(); el.querySelector(".panel").focus({ preventScroll: true }); // not the Next button: no heavy ring on touch
  };
  const remount = () => { document.removeEventListener("keydown", onKeyRef); el.remove(); mount(); };
  mount();
}
