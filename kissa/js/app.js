// Kissa: shell and hash router.
import * as db from "./db.js";
import * as M from "./model.js";
import { h } from "./ui.js";
import { t } from "./i18n.js";
import { load, store, setLight, toast, nav as navState, confirmSheet, guard } from "./core.js";
import today from "./views/today.js";
import story from "./views/story.js";
import form from "./views/form.js";
import * as page from "./views/page.js";
import * as cast from "./views/cast.js";
import * as paths from "./views/paths.js";
import you from "./views/you.js";
import more, { applyTheme } from "./views/more.js";
import { stagger, installPress } from "./motion.js";
import { showTour } from "./tour.js";
import { brandButton } from "./brand.js";
import { initLang } from "./lang.js";

const ROUTES = [
  [/^$/, today, "today"], [/^story$/, story, "story"], [/^new$/, form, "new"], [/^e\/([^/]+)$/, page.view, "story"],
  [/^e\/([^/]+)\/edit$/, form, "story"], [/^e\/([^/]+)\/review$/, page.review, "story"], [/^e\/([^/]+)\/answer$/, page.answer, "story"], [/^e\/([^/]+)\/paths$/, paths.playIt, "story"],
  [/^cast$/, cast.list, "cast"], [/^cast\/new$/, cast.edit, "cast"], [/^cast\/([^/]+)$/, cast.detail, "cast"], [/^cast\/([^/]+)\/edit$/, cast.edit, "cast"],
  [/^you$/, you, "you"], [/^more$/, more, "more"],
];
const TABS = [["today", "#/", "🏠", "nav.today", "nav.todayLabel"], ["story", "#/story", "📖", "nav.story", "nav.storyLabel"], ["cast", "#/cast", "👥", "nav.cast", "nav.castLabel"], ["you", "#/you", "🪶", "nav.you", "nav.youLabel"], ["more", "#/more", "🗝️", "nav.more", "nav.moreLabel"]];
const FORMS = /^(new|e\/[^/]+\/(edit|review|answer|paths)|cast\/new|cast\/[^/]+\/edit)$/;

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

async function render(keepScroll = false) {
  const raw = location.hash.replace(/^#\/?/, ""), [path, qs = ""] = raw.split("?");
  const query = new URLSearchParams(qs);
  let view = null, tab = "", params = {};
  for (const [re, fn, tb] of ROUTES) {
    const m = re.exec(path);
    if (m) { view = fn; tab = tb; if (m[1]) params = { id: decodeURIComponent(m[1]) }; break; }
  }
  let node = null;
  guard.dirty = null;
  try { if (view) node = await view({ params, query }); } catch (err) { console.warn("view failed", err && err.message); toast(M.storageErrorMessage(err, t("err.generic"))); }
  if (!node) node = notFound(/^cast/.test(path));
  main.replaceChildren(node);
  main.className = navigated++ ? "page-turn" : ""; navState.n = navigated;
  for (const a of nav.querySelectorAll("a")) { if (a.dataset.tab === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }
  fab.hidden = FORMS.test(path) || /^e\/[^/]+/.test(path); // page views have their own primary buttons
  document.title = t("brand.name");
  if (!keepScroll) window.scrollTo(0, 0);
  stagger(main);
}
function notFound(isCast) {
  return h("div", { class: "empty card" }, h("h2", {}, isCast ? t("nf.cast") : t("nf.page")), h("a", { class: "btn primary", href: isCast ? "#/cast" : "#/" }, isCast ? t("nf.castBtn") : t("nf.pageBtn")));
}

async function boot() {
  try { await db.open(); await initLang(); await load(); applyTheme(await db.getSetting("theme", "system")); }
  catch (err) { document.body.prepend(h("div", { class: "empty card" }, h("h2", {}, M.storageErrorMessage(err, t("err.generic"))))); return; }
  appEl = h("div", { class: "app" }, shell());
  document.body.prepend(appEl);
  setLight();
  let shown = location.hash;
  window.addEventListener("hashchange", async () => {
    if (guard.dirty && guard.dirty() && !guard.asking) {
      // A form has unsaved changes: put the address back, ask, and only then go where the reader was headed.
      const to = location.hash;
      history.replaceState(history.state, "", `${location.pathname}${location.search}${shown}`);
      guard.asking = true;
      const leave = await confirmSheet({ title: t("form.leave"), text: t("form.leaveText"), ok: t("form.leaveOk"), cancel: t("form.keep") });
      guard.asking = false;
      if (leave) { guard.dirty = null; location.replace(`${location.pathname}${location.search}${to}`); }
      return;
    }
    shown = location.hash;
    render();
  });
  window.addEventListener("kissa-lang", async () => {
    const y = window.scrollY;
    appEl.replaceChildren(...shell());
    await render(true);
    window.scrollTo(0, y);
    const on = main.querySelector('input[name="lang"]:checked'); if (on) on.focus({ preventScroll: true });
  });
  installPress();
  setInterval(() => setLight(), 300000); // the book follows the real day
  await render();
  try { if (!store.entries.length && !(await db.getSetting("seenIntro", false))) showTour(); } catch { /* ignore */ }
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
