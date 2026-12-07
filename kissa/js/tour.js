// First-run tour: three swipeable cards. Skip is always visible. Stored as setting `seenIntro`; replayable from Backstage.
import * as db from "./db.js";
import { h } from "./ui.js";
import { t } from "./i18n.js";
import { reduced } from "./motion.js";

const CARDS = [["✍️", "tour.1"], ["↩️", "tour.2"], ["🔒", "tour.3"]];
let active = false;

export function showTour() {
  if (active) return;
  active = true;
  const prev = document.activeElement;
  const track = h("div", { class: "track", tabindex: "0", role: "group", "aria-label": t("tour.cards") },
    CARDS.map(([emoji, k], i) => h("section", { class: "tcard", "aria-label": t("tour.step", { i: i + 1, n: CARDS.length }) },
      h("div", { class: "emoji", "aria-hidden": "true" }, emoji), h("h2", {}, t(`${k}.title`)), h("p", {}, t(`${k}.text`)))));
  const dots = h("div", { class: "dots", "aria-hidden": "true" }, CARDS.map(() => h("span", { class: "dot" })));
  const next = h("button", { type: "button", class: "btn primary block" }, t("tour.next"));
  const skip = h("button", { type: "button", class: "btn ghost sm skip" }, t("tour.skip"));
  const el = h("div", { class: "tour", role: "dialog", "aria-modal": "true", "aria-label": t("tour.label") },
    h("div", { class: "panel" }, h("div", { class: "top" }, h("p", { class: "eyebrow" }, t("tour.eyebrow")), skip), track, dots, next));
  let idx = 0;
  const sync = () => {
    idx = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    [...dots.children].forEach((d, i) => d.classList.toggle("on", i === idx));
    next.textContent = idx >= CARDS.length - 1 ? t("tour.begin") : t("tour.next");
  };
  const finish = async () => {
    document.removeEventListener("keydown", onKey);
    try { await db.setSetting("seenIntro", true); } catch { /* ignore */ }
    el.remove(); active = false;
    if (prev && prev.focus && prev.isConnected) prev.focus(); else { const m = document.getElementById("main"); m && m.focus(); }
  };
  const onKey = (e) => {
    if (e.key === "Escape") finish();
    else if (e.key === "ArrowRight" && idx < CARDS.length - 1) go(idx + 1);
    else if (e.key === "ArrowLeft" && idx > 0) go(idx - 1);
  };
  const go = (i) => track.scrollTo({ left: i * track.clientWidth, behavior: reduced() ? "auto" : "smooth" });
  track.addEventListener("scroll", sync, { passive: true });
  next.addEventListener("click", () => { if (idx >= CARDS.length - 1) finish(); else go(idx + 1); });
  skip.addEventListener("click", finish);
  document.addEventListener("keydown", onKey);
  document.body.append(el);
  sync(); next.focus();
}
