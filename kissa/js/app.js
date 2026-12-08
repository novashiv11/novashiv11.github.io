// Kissa: shell and hash router.
import * as db from "./db.js";
import * as M from "./model.js";
import { h } from "./ui.js";
import { t } from "./i18n.js";
import { load, store, setLight, toast, nav as navState } from "./core.js";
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

const ROUTES = [
  [/^$/, today, "today"], [/^story$/, story, "story"], [/^new$/, form, "new"], [/^e\/([^/]+)$/, page.view, "story"],
  [/^e\/([^/]+)\/edit$/, form, "story"], [/^e\/([^/]+)\/review$/, page.review, "story"], [/^e\/([^/]+)\/answer$/, page.answer, "story"], [/^e\/([^/]+)\/paths$/, paths.playIt, "story"],
  [/^cast$/, cast.list, "cast"], [/^cast\/new$/, cast.edit, "cast"], [/^cast\/([^/]+)$/, cast.detail, "cast"], [/^cast\/([^/]+)\/edit$/, cast.edit, "cast"],
  [/^you$/, you, "you"], [/^more$/, more, "more"],
];
const TABS = [["today", "#/", "🏠", "nav.today", "nav.todayLabel"], ["story", "#/story", "📖", "nav.story", "nav.storyLabel"], ["cast", "#/cast", "👥", "nav.cast", "nav.castLabel"], ["you", "#/you", "🪶", "nav.you", "nav.youLabel"], ["more", "#/more", "🗝️", "nav.more", "nav.moreLabel"]];
const FORMS = /^(new|e\/[^/]+\/(edit|review|answer|paths)|cast\/new|cast\/[^/]+\/edit)$/;

const main = h("main", { id: "main", tabindex: "-1" });
const nav = h("nav", { class: "nav", "aria-label": t("nav.label") }, h("ul", {}, TABS.map(([id, href, ico, label, aria]) => h("li", {}, h("a", { href, "data-tab": id, "aria-label": t(aria) }, h("span", { class: "ico", "aria-hidden": "true" }, ico), h("span", { class: "lbl" }, t(label)))))));
const fab = h("a", { class: "fab", href: "#/new", "aria-label": t("nav.write") }, h("span", { class: "plus", "aria-hidden": "true" }, "+"));
let navigated = 0;

async function render() {
  const raw = location.hash.replace(/^#\/?/, ""), [path, qs = ""] = raw.split("?");
  const query = new URLSearchParams(qs);
  let view = null, tab = "", params = {};
  for (const [re, fn, tb] of ROUTES) {
    const m = re.exec(path);
    if (m) { view = fn; tab = tb; if (m[1]) params = { id: decodeURIComponent(m[1]) }; break; }
  }
  let node = null;
  try { if (view) node = await view({ params, query }); } catch (err) { console.warn("view failed", err && err.message); toast(M.storageErrorMessage(err, t("err.generic"))); }
  if (!node) node = notFound(/^cast/.test(path));
  main.replaceChildren(node);
  main.className = navigated++ ? "page-turn" : ""; navState.n = navigated;
  for (const a of nav.querySelectorAll("a")) { if (a.dataset.tab === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }
  fab.hidden = FORMS.test(path) || /^e\/[^/]+/.test(path); // page views have their own primary buttons
  document.title = `${t("brand.name")}`;
  window.scrollTo(0, 0);
  stagger(main);
}
function notFound(isCast) {
  return h("div", { class: "empty card" }, h("h2", {}, isCast ? t("nf.cast") : t("nf.page")), h("a", { class: "btn primary", href: isCast ? "#/cast" : "#/" }, isCast ? t("nf.castBtn") : t("nf.pageBtn")));
}

async function boot() {
  document.documentElement.lang = "en";
  const app = h("div", { class: "app" },
    h("header", { class: "topbar" }, h("div", { class: "inner" }, brandButton(), h("span", { class: "title muted small" }, t("brand.line")))),
    main, nav, fab);
  document.body.prepend(app);
  try { await db.open(); await load(); applyTheme(await db.getSetting("theme", "system")); } catch (err) { main.replaceChildren(h("div", { class: "empty card" }, h("h2", {}, M.storageErrorMessage(err, t("err.generic"))))); return; }
  setLight();
  window.addEventListener("hashchange", render);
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
