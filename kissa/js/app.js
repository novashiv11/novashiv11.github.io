// Kissa: shell and hash router.
import * as db from "./db.js";
import * as M from "./model.js";
import { h } from "./ui.js";
import { t } from "./i18n.js";
import { load, store, setLight, toast, nav as navState, confirmSheet, guard, install, applyTheme } from "./core.js";
import today from "./views/today.js";
import { stagger, installPress } from "./motion.js";
import { loadGlosses } from "./term.js";
import { gate as photoGate, revokeAll as revokePhotos } from "./photos.js";
import { brandButton } from "./brand.js";
import { initLang } from "./lang.js";
import { isRtl } from "./i18n.js";

// Everything but Today loads on first use (dynamic import), so the first paint carries less code.
const ROUTES = [
  [/^$/, () => today, "today"],
  [/^story$/, () => import("./views/story.js").then((m) => m.default), "story"], [/^new$/, () => import("./views/form.js").then((m) => m.default), "new"],
  [/^e\/([^/]+)$/, () => import("./views/page.js").then((m) => m.view), "story"], [/^e\/([^/]+)\/edit$/, () => import("./views/form.js").then((m) => m.default), "story"],
  [/^e\/([^/]+)\/review$/, () => import("./views/page.js").then((m) => m.review), "story"], [/^e\/([^/]+)\/answer$/, () => import("./views/page.js").then((m) => m.answer), "story"],
  [/^e\/([^/]+)\/paths$/, () => import("./views/paths.js").then((m) => m.playIt), "story"],
  [/^cast$/, () => import("./views/cast.js").then((m) => m.list), "cast"], [/^cast\/new$/, () => import("./views/cast.js").then((m) => m.edit), "cast"],
  [/^cast\/([^/]+)$/, () => import("./views/cast.js").then((m) => m.detail), "cast"], [/^cast\/([^/]+)\/edit$/, () => import("./views/cast.js").then((m) => m.edit), "cast"],
  [/^map$/, () => import("./views/map.js").then((m) => m.default), "cast"],
  [/^you$/, () => import("./views/you.js").then((m) => m.default), "you"], [/^more$/, () => import("./views/more.js").then((m) => m.default), "more"],
  [/^year\/(\d{4})$/, () => import("./views/year.js").then((m) => m.default), "you"],
  [/^search$/, () => import("./views/search.js").then((m) => m.default), "story"], [/^threads$/, () => import("./views/threads.js").then((m) => m.list), "story"],
  [/^t\/([^/]+)$/, () => import("./views/threads.js").then((m) => m.theme), "story"], [/^ask\/([^/]+)$/, () => import("./views/threads.js").then((m) => m.dossier), "story"],
  [/^rules$/, () => import("./views/rules.js").then((m) => m.default), "you"], [/^calibration$/, () => import("./views/rules.js").then((m) => m.calibration), "you"],
  [/^inbox$/, () => import("./views/inbox.js").then((m) => m.default), "today"],
  [/^print\/(\d{4})$/, () => import("./views/print.js").then((m) => m.default), "more"],
];
let Lock = null; // views/lock.js, loaded only when a lock is on
const isLocked = () => !!Lock && Lock.isLocked();
const TABS = [["today", "#/", "🏠", "nav.today", "nav.todayLabel"], ["story", "#/story", "📖", "nav.story", "nav.storyLabel"], ["cast", "#/cast", "👥", "nav.cast", "nav.castLabel"], ["you", "#/you", "🪶", "nav.you", "nav.youLabel"], ["more", "#/more", "🗝️", "nav.more", "nav.moreLabel"]];
const FORMS = /^(new|e\/[^/]+\/(edit|review|answer|paths)|cast\/new|cast\/[^/]+\/edit)$/;

// Chrome offers "install" once; keep the event for the Today card (see views/today.js).
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); install.evt = e; window.dispatchEvent(new CustomEvent("kissa-install")); });

const main = h("main", { id: "main", tabindex: "-1" });
let nav, fab, topbar;
/** The shell around the pages (header, tab bar, + button). Rebuilt when the language changes. */
function shell() {
  topbar = h("header", { class: "topbar" }, h("div", { class: "inner" }, brandButton(), h("span", { class: "title muted small" }, t("brand.line"))));
  nav = h("nav", { class: "nav", "aria-label": t("nav.label") }, h("ul", {}, TABS.map(([id, href, ico, label, aria]) => h("li", {}, h("a", { href, "data-tab": id, "aria-label": t(aria) }, h("span", { class: "ico", "aria-hidden": "true" }, ico), h("span", { class: "lbl" }, t(label)))))));
  fab = h("a", { class: "fab", href: "#/new", "aria-label": t("nav.write") }, h("span", { class: "plus", "aria-hidden": "true" }, "+"));
  return [topbar, main, nav, fab];
}
let appEl = null;
let navigated = 0;

let renderSeq = 0; // the newest navigation wins: a slow lazy view must not overwrite a later one
async function render(keepScroll = false) {
  const seq = ++renderSeq;
  revokePhotos(); photoGate.locked = isLocked(); // picture URLs live for one screen only, and none are made while locked
  const raw = location.hash.replace(/^#\/?/, ""), [path, qs = ""] = raw.split("?");
  const query = new URLSearchParams(qs);
  if (path === "print" || path === "year") { location.replace(`#/${path}/${new Date().getFullYear()}`); return; } // a bare link opens this year
  let view = null, loader = null, tab = "", params = {};
  for (const [re, ld, tb] of ROUTES) {
    const m = re.exec(path);
    if (m) { loader = ld; tab = tb; if (m[1]) { try { params = { id: decodeURIComponent(m[1]) }; } catch { params = { id: m[1] }; } } break; }
  }
  if (isLocked()) { // nothing personal is rendered behind the lock: no view runs
    guard.dirty = null; appEl.dataset.locked = "1"; main.className = ""; document.title = t("brand.name");
    main.replaceChildren(Lock.lockScreen()); window.scrollTo(0, 0); return;
  }
  appEl.removeAttribute("data-locked");
  let node = null;
  guard.dirty = null;
  try { if (loader) { view = await loader(); node = await view({ params, query }); } } catch (err) { console.warn("view failed", err && err.message); toast(M.storageErrorMessage(err, t("err.generic"))); }
  if (seq !== renderSeq) return;
  if (!node) node = notFound(/^cast/.test(path));
  main.replaceChildren(node);
  main.className = navigated++ ? "page-turn" : ""; navState.n = navigated;
  for (const a of nav.querySelectorAll("a")) { if (a.dataset.tab === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }
  fab.hidden = path === "" || FORMS.test(path) || /^(print|year)\//.test(path) || /^e\/[^/]+/.test(path); // page views have their own primary buttons
  document.title = t("brand.name");
  if (!keepScroll) window.scrollTo(0, 0);
  stagger(main);
}
function notFound(isCast) {
  return h("div", { class: "empty card" }, h("h2", {}, isCast ? t("nf.cast") : t("nf.page")), h("a", { class: "btn primary", href: isCast ? "#/cast" : "#/" }, isCast ? t("nf.castBtn") : t("nf.pageBtn")));
}

// In right-to-left languages, text that is purely the reader's own (titles, names, morals) takes its direction from its own first
// letter, so a Latin title keeps its "?" and quotes on the right side instead of being scrambled by the Arabic around it.
const OWN = ".title, .t, .ptitle, .name, .chip, .quote, .from, .grow, .prose p, .detail-head h1, .entries .narrator-title";
let bidiQueued = false;
function autoDir() {
  bidiQueued = false;
  if (!isRtl()) return;
  for (const el of document.body.querySelectorAll(OWN)) if (!el.children.length && !el.hasAttribute("dir") && el.textContent.trim()) el.setAttribute("dir", "auto");
}
new MutationObserver(() => { if (!bidiQueued) { bidiQueued = true; requestAnimationFrame(autoDir); } }).observe(document.documentElement, { childList: true, subtree: true });

async function boot() {
  try {
    await db.open(); await initLang(); await loadGlosses();
    // Demo mode (?demo, see js/demo.js): fill the separate demo book once, before the first load. Keep this hook.
    if (window.DEMO && window.DEMO.on && window.DEMO.needsSeed()) { await (await import("./demo-seed.js")).seedDemo(); window.DEMO.seeded(); }
    if ((await db.getSetting("lockPin", null)) || (await db.getSetting("lockKey", null))) { Lock = await import("./views/lock.js"); await Lock.initLock(); }
    if (!isLocked()) await load(); applyTheme(await db.getSetting("theme", "system")); }
  catch (err) { document.body.prepend(h("div", { class: "empty card" }, h("h2", {}, M.storageErrorMessage(err, t("err.generic"))))); return; }
  appEl = h("div", { class: "app" }, shell());
  document.body.prepend(appEl);
  setLight();
  // Every history entry carries its own index, so a refused "leave" can step back to exactly where the reader was.
  let shown = location.hash, idx = (history.state && history.state.i) || 0, len = history.length;
  history.replaceState({ ...(history.state || {}), i: idx }, "");
  const stamp = () => { // a new entry (push) gets the next index; a replace keeps the current one
    if (history.state && typeof history.state.i === "number") return history.state.i;
    const i = history.length > len ? idx + 1 : idx;
    history.replaceState({ i }, ""); return i;
  };
  const settle = () => { idx = stamp(); len = history.length; shown = location.hash; };
  window.addEventListener("hashchange", async (ev) => {
    if (ev.isTrusted && location.hash === shown) return; // back where we were (after Keep writing)
    if (guard.dirty && guard.dirty() && !guard.asking) {
      // A form has unsaved changes: ask first. The screen stays; only the address moved.
      const to = history.state && typeof history.state.i === "number" ? history.state.i : idx + 1;
      guard.asking = true;
      const leave = await confirmSheet({ title: t("form.leave"), text: t("form.leaveText"), ok: t("form.leaveOk"), cancel: t("form.keep") });
      guard.asking = false;
      if (leave) { guard.dirty = null; settle(); render(); } else if (to !== idx) history.go(idx - to);
      else history.replaceState({ i: idx }, "", `${location.pathname}${location.search}${shown}`);
      return;
    }
    settle();
    render();
  });
  window.addEventListener("kissa-lang", async () => {
    const y = window.scrollY;
    appEl.replaceChildren(...shell());
    await render(true);
    window.scrollTo(0, y);
    const on = main.querySelector('input[name="lang"]:checked'); if (on) on.focus({ preventScroll: true });
  });
  window.addEventListener("kissa-lock", async () => { Lock = Lock || (await import("./views/lock.js")); render(); });
  window.addEventListener("kissa-unlock", () => render());
  if (Lock) Lock.watchLock();
  installPress();
  setInterval(() => setLight(), 300000); // the book follows the real day
  await render();
  try { if (!isLocked() && !store.entries.length && !(await db.getSetting("seenIntro", false))) (await import("./tour.js")).showTour(); } catch { /* ignore */ }
  if ("serviceWorker" in navigator) registerSw();
}

let wanted = false;
function registerSw() {
  navigator.serviceWorker.register("sw.js").then((reg) => {
    const ready = (w) => toast(t("update.ready"), { sticky: true, action: { label: t("update.reload"), fn: () => { wanted = true; w.postMessage("SKIP_WAITING"); } } });
    if (reg.waiting && navigator.serviceWorker.controller) ready(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const w = reg.installing;
      w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) ready(w); });
    });
  }).catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (reloaded || !wanted) return; reloaded = true; location.reload(); });
}

boot();
