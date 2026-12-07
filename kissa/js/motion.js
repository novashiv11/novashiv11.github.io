// 1.2 Alive: small, meaningful motion. Everything checks reduced-motion first and does nothing when it is set.
export const reduced = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
const EASE = "cubic-bezier(.2,.7,.2,1)";

export function haptic(pattern) {
  if (reduced()) return;
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch { /* unsupported */ }
}

/** Web Animations helper: no-op under reduced motion. */
export function play(el, frames, ms = 250, opts = {}) {
  if (!el || reduced() || !el.animate) return null;
  return el.animate(frames, { duration: Math.min(350, Math.max(150, ms)), easing: EASE, fill: "none", ...opts });
}

/** Stagger the first 10 blocks of a freshly rendered view (30 ms apart). */
export function stagger(root) {
  if (reduced()) return;
  const items = root.querySelectorAll(".stack > .card, ul.entries > li, .badges > li, .list > li, .quests > li, .month");
  let i = 0;
  for (const el of items) {
    if (i >= 10) break;
    el.style.setProperty("--i", String(i++));
    el.classList.add("st");
    el.addEventListener("animationend", () => el.classList.remove("st"), { once: true });
  }
}

/** Count a number from one value to another; render(n) must set the text. */
export function tick(from, to, render, ms = 300) {
  if (reduced() || from === to) { render(to); return; }
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - t0) / ms), e = 1 - (1 - p) * (1 - p);
    render(Math.round(from + (to - from) * e));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** The typed words arc from the field into the book cover, then the cover wobbles. Resolves when done. */
export function flyToCover(text, fromEl, coverEl) {
  if (reduced() || !fromEl || !coverEl || !text) return Promise.resolve();
  const a = fromEl.getBoundingClientRect(), b = coverEl.getBoundingClientRect();
  const fly = document.createElement("div");
  fly.className = "fly";
  fly.setAttribute("aria-hidden", "true");
  fly.textContent = text;
  fly.style.setProperty("left", `${a.left}px`); fly.style.setProperty("top", `${a.top}px`);
  fly.style.setProperty("width", `${a.width}px`); fly.style.setProperty("height", `${a.height}px`);
  document.body.append(fly);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = fly.animate([
    { transform: "translate(0,0) scale(1)", opacity: 1 },
    { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 40}px) scale(.55)`, opacity: .9, offset: .55 },
    { transform: `translate(${dx}px,${dy}px) scale(.12)`, opacity: 0 },
  ], { duration: 320, easing: EASE, fill: "forwards" });
  return anim.finished.catch(() => {}).then(() => {
    fly.remove();
    play(coverEl, [{ transform: "rotate(-1.5deg)" }, { transform: "rotate(2deg) scale(1.03)", offset: .4 }, { transform: "rotate(-3deg)", offset: .7 }, { transform: "rotate(-1.5deg)" }], 300);
  });
}

/** "+N ink" rising from the cover. */
export function inkRise(text, coverEl) {
  if (reduced() || !coverEl) return;
  const b = coverEl.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "ink-rise"; el.setAttribute("aria-hidden", "true"); el.textContent = text;
  el.style.setProperty("left", `${b.left + b.width / 2}px`); el.style.setProperty("top", `${b.top + b.height * 0.4}px`);
  document.body.append(el);
  const a = el.animate([{ transform: "translate(-50%,0)", opacity: 0 }, { transform: "translate(-50%,-14px)", opacity: 1, offset: .3 }, { transform: "translate(-50%,-56px)", opacity: 0 }], { duration: 350, easing: EASE, fill: "forwards" });
  a.finished.catch(() => {}).then(() => el.remove());
}

// Chips pop when toggled; buttons give press feedback in CSS (:active).
export function installPress() {
  document.addEventListener("click", (e) => {
    const chip = e.target.closest && e.target.closest(".chip");
    if (!chip || reduced()) return;
    const txt = chip.textContent;
    requestAnimationFrame(() => {
      const now = chip.isConnected ? chip : [...document.querySelectorAll(".chip")].find((c) => c.textContent === txt && (c.getAttribute("aria-pressed") === "true" || c.querySelector("input:checked")));
      if (now) play(now, [{ transform: "scale(.94)" }, { transform: "scale(1.07)", offset: .55 }, { transform: "scale(1)" }], 220);
    });
  });
}
