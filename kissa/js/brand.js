// The wordmark is a button: tap = letters hop and a speech bubble tells what "kissa" means; long-press = easter egg.
import * as db from "./db.js";
import { h } from "./ui.js";
import { t } from "./i18n.js";
import { toast } from "./core.js";
import { reduced, play } from "./motion.js";

export function brandButton() {
  const word = t("brand.name");
  const letters = [...word].map((ch) => h("span", { class: "ltr", "aria-hidden": "true" }, ch));
  const btn = h("button", { type: "button", class: "brand brand-btn", dir: "ltr", "aria-expanded": "false", "aria-label": t("brand.tap.label", { name: word }) }, letters);
  let pop = null, timers = [], press = null, longDone = false;

  const stop = () => { timers.forEach(clearTimeout); timers = []; };
  const close = () => {
    stop();
    if (pop) { pop.remove(); pop = null; }
    btn.setAttribute("aria-expanded", "false");
    document.removeEventListener("keydown", onKey, true); document.removeEventListener("pointerdown", onOutside, true);
    window.removeEventListener("hashchange", close);
  };
  const onKey = (e) => { if (e.key === "Escape") { close(); btn.focus(); } };
  const onOutside = (e) => { if (pop && !pop.contains(e.target) && !btn.contains(e.target)) close(); };
  const open = () => {
    close();
    const text = h("p", { class: "line" });
    pop = h("div", { class: "brand-pop", role: "status" }, text);
    document.body.append(pop);
    const r = btn.getBoundingClientRect();
    pop.style.setProperty("left", `${Math.max(12, Math.min(innerWidth - 292, r.left))}px`);
    pop.style.setProperty("top", `${r.bottom + 10}px`);
    btn.setAttribute("aria-expanded", "true");
    document.addEventListener("keydown", onKey, true); document.addEventListener("pointerdown", onOutside, true);
    window.addEventListener("hashchange", close);
    return (s, cls) => { text.textContent = s; text.className = `line ${cls || ""}`.trim(); };
  };
  const say = (set, lines, then) => lines.forEach(([s, cls], i) => timers.push(setTimeout(() => { set(s, cls); if (i === lines.length - 1 && then) then(); }, i * 1100)));
  const hop = () => letters.forEach((l, i) => play(l, [{ transform: "translateY(0)" }, { transform: "translateY(-9px)", offset: .45 }, { transform: "translateY(0)" }], 280, { delay: i * 80 }));
  const scatter = () => letters.forEach((l, i) => {
    const dx = (Math.random() - .5) * 90, dy = 20 + Math.random() * 40, rot = (Math.random() - .5) * 160;
    play(l, [{ transform: "none" }, { transform: `translate(${dx}px,${-dy}px) rotate(${rot}deg)`, offset: .4 }, { transform: `translate(${dx * .6}px,${dy}px) rotate(${rot}deg)`, offset: .75 }, { transform: "none" }], 350, { delay: i * 20 });
  });

  btn.addEventListener("click", () => {
    if (longDone) { longDone = false; return; }
    if (pop) { close(); return; }
    const set = open();
    hop();
    const nar = t(`brand.tap.n${1 + Math.floor(Math.random() * 8)}`);
    set(t("brand.tap.m1"), "mean");
    say(set, [[t("brand.tap.m1"), "mean"], [t("brand.tap.m2"), "mean"], [t("brand.tap.m3"), "mean"], [t("brand.tap.m4"), "mean told"], [nar, "narr"]]);
  });
  const cancel = () => { clearTimeout(press); press = null; };
  btn.addEventListener("pointerdown", () => {
    cancel();
    press = setTimeout(async () => {
      longDone = true;
      const set = open();
      scatter();
      set(t("brand.tap.egg"), "narr");
      timers.push(setTimeout(close, 5000));
      try {
        if (!(await db.getSetting("fourthWallFound", false))) { await db.setSetting("fourthWallFound", true); toast(t("brand.tap.found"), { sticker: "🧱" }); }
      } catch { /* ignore */ }
    }, 600);
  });
  for (const ev of ["pointerup", "pointerleave", "pointercancel"]) btn.addEventListener(ev, cancel);
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
  return btn;
}
