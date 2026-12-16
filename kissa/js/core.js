// Shared state and helpers for the views: store, toasts, ink rewards, formatting.
import { thumbImg } from "./photoview.js";
import * as db from "./db.js";
import * as M from "./model.js";
import * as G from "./game.js";
import { narrate } from "./narrator.js";
import { t, dateLocale } from "./i18n.js";
import { h, sheet } from "./ui.js";
import { haptic, reduced } from "./motion.js";

export const store = { entries: [], cast: [], rules: [], looks: 0 };
/** Route counter (app.js bumps it): lets Back use history only when the previous screen is inside the app. */
export const nav = { n: 0 };
/** The browser's deferred "install" prompt (Chrome), kept for the home-screen card on Today. */
export const install = { evt: null };
/** Leave a form after saving without leaving the form in history, so Back does not reopen it. */
export function goReplace(hash) { location.replace(`${location.pathname}${location.search}${hash}`); }
/** Unsaved-changes guard: a form sets `guard.dirty = () => bool`; app.js asks before leaving a dirty form (Back, tabs, links). */
export const guard = { dirty: null, asking: false };
/** Track edits on a form element; returns { clear() } to call once saved. Registers itself as the guard. */
export function trackDirty(form) {
  let dirty = false;
  const mark = () => { dirty = true; };
  form.addEventListener("input", mark); form.addEventListener("change", mark);
  guard.dirty = () => dirty;
  return { clear() { dirty = false; } };
}
/** Pages that happened (planned and skipped scenes are not pages yet). */
export const happened = (e) => !e.status || e.status === "happened";
export const pageCount = () => store.entries.filter(happened).length;

export async function load() {
  const [entries, cast, rules] = await Promise.all([db.all("entries"), db.all("cast"), db.all("rules")]);
  store.entries = entries; store.cast = cast; store.rules = rules;
  const looks = await db.getSetting("twigLooks", 0);
  store.looks = Number.isFinite(looks) ? looks : 0;
}
export function putLocal(key, row) {
  const list = store[key], i = list.findIndex((x) => x.id === row.id);
  if (i < 0) list.push(row); else list[i] = row;
}
export async function saveEntry(raw) { const row = await db.put("entries", raw); putLocal("entries", row); return row; }
export async function saveCast(raw) { const row = await db.put("cast", raw); putLocal("cast", row); return row; }
export async function saveRule(raw) { const row = await db.put("rules", raw); putLocal("rules", row); return row; }
export async function delRule(id) { await db.del("rules", id); store.rules = store.rules.filter((r) => r.id !== id); }
export const ruleById = (id) => store.rules.find((r) => r.id === id) || null;
export const entryById = (id) => store.entries.find((e) => e.id === id) || null;
export const castById = (id) => store.cast.find((c) => c.id === id) || null;

// ---------- dates ----------
export function fmtDate(d) {
  const v = M.validDate(d); if (!v) return "";
  const [y, m, day] = v.split("-").map(Number);
  return new Date(y, m - 1, day).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric" });
}
export function fmtShort(d) {
  const v = M.validDate(d); if (!v) return "";
  const [y, m, day] = v.split("-").map(Number);
  return new Date(y, m - 1, day).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" });
}
export function addMonths(date, n) {
  const [y, m, d] = date.split("-").map(Number);
  const t0 = new Date(y, m - 1 + n, 1);
  const last = new Date(t0.getFullYear(), t0.getMonth() + 1, 0).getDate();
  t0.setDate(Math.min(d, last));
  return `${t0.getFullYear()}-${String(t0.getMonth() + 1).padStart(2, "0")}-${String(t0.getDate()).padStart(2, "0")}`;
}
export function monthsAgo(date, today) {
  const [y1, m1] = date.split("-").map(Number), [y2, m2] = today.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}
/** "Page N": chronological position of an entry. */
export function pageNo(entry) {
  const sorted = store.entries.filter(happened).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  return sorted.findIndex((e) => e.id === entry.id) + 1;
}

// ---------- toasts ----------
const queue = [];
let showing = null;
export function toast(msg, opts = {}) {
  // A toast you can act on jumps the queue; whatever is showing steps aside quickly so nothing waits behind celebrations.
  if (opts.action) queue.unshift({ msg, opts }); else queue.push({ msg, opts });
  if (showing && !showing.sticky) showing.hurry();
  pump();
}
function pump() {
  if (showing || !queue.length) return;
  const { msg, opts } = queue.shift();
  const el = h("div", { class: "toast", role: "status" },
    opts.sticker ? h("span", { class: "sticker", "aria-hidden": "true" }, opts.sticker) : null,
    h("span", { class: "grow" }, msg),
    opts.action ? h("button", { type: "button", class: "btn sm", onclick: () => { opts.action.fn(); dismiss(); } }, opts.action.label) : null);
  document.body.append(el);
  let timer = setTimeout(dismiss, opts.sticky ? 600000 : (queue.length ? 1800 : 3500));
  if (!opts.action) el.addEventListener("click", () => dismiss());
  const hurry = () => { if (opts.action) return; clearTimeout(timer); timer = setTimeout(dismiss, Math.max(0, 1200 - (Date.now() - shownAt))); };
  const shownAt = Date.now();
  showing = { el, timer, at: shownAt, sticky: !!opts.sticky, dismiss, hurry };
  function dismiss() { if (!showing || showing.el !== el) return; clearTimeout(timer); clearTimeout(showing.timer); el.remove(); showing = null; pump(); }
}
// A toast does not follow you to the next screen: once a toast is a moment old, moving on clears it.
window.addEventListener("hashchange", () => {
  if (showing && !showing.sticky && Date.now() - showing.at > 250) showing.dismiss();
});

// ---------- ink, chapters, tropes ----------
export function snapshot() {
  const d = M.today();
  const xp = G.totalXp(store.entries, store.cast);
  return {
    xp, level: G.level(xp).level,
    hooks: new Set(G.quests(store.entries, d, store.cast).filter((q) => q.done).map((q) => q.id)),
    tropes: new Set(G.badges(store.entries, store.cast, d, { looks: store.looks }).filter((b) => b.earned).map((b) => b.id)),
  };
}

export function reward(before, { newPage = false, honesty = false, recall = false, path = false, quiet = false } = {}) {
  // quiet: the caller already shows the plain ink gain in place (quick capture); only toast when there is more to say.
  const after = snapshot(), gain = after.xp - before.xp, d = M.today();
  if (gain > 0) {
    const hook = G.quests(store.entries, d, store.cast).find((q) => q.done && !before.hooks.has(q.id));
    let msg = t("ink.gain", { n: gain });
    if (path) msg = `${msg} · ${t("ink.path")}`;
    else if (recall) msg = `${msg} · ${t("ink.recall")}`;
    else if (hook) msg = `${msg} · ${t("ink.hook", { text: hook.text })}`;
    else if (honesty) msg = `${msg} · ${t("ink.honesty")}`;
    if (!quiet || msg !== t("ink.gain", { n: gain })) toast(msg);
  } else if (newPage) toast(t("ink.cap"));
  if (after.level > before.level) { haptic([18, 60, 18, 60, 18]); levelCard(G.level(after.xp)); }
  else if (gain > 0 || newPage) haptic(8);
  const fresh = G.badges(store.entries, store.cast, d, { looks: store.looks }).filter((b) => b.earned && !before.tropes.has(b.id));
  fresh.slice(0, 3).forEach((b) => toast(t("trope.new", { emoji: "", name: b.name }).trim(), { sticker: b.emoji })); // the sticker already shows the emoji
  if (fresh.length > 3) toast(t("trope.more", { n: fresh.length - 3 }));
}

function levelCard(lv) {
  const prev = document.activeElement;
  const btn = h("button", { type: "button", class: "btn primary" }, t("level.turn"));
  const el = h("div", { class: "levelup", role: "dialog", "aria-modal": "true", "aria-label": t("level.label") },
    h("div", { class: "burst", "aria-hidden": "true" }), h("div", { class: "confetti", "aria-hidden": "true" }),
    h("div", { class: "panel" }, h("p", { class: "eyebrow" }, t("level.new")), h("div", { class: "medal" }, lv.level),
      h("h2", {}, lv.title), h("p", { class: "narrator" }, t("level.line")), btn));
  const close = () => { el.remove(); document.removeEventListener("keydown", onKey); window.removeEventListener("hashchange", close); if (prev && prev.focus && prev.isConnected) prev.focus(); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  window.addEventListener("hashchange", close);
  btn.addEventListener("click", close);
  el.addEventListener("click", (e) => { if (e.target === el) close(); });
  document.addEventListener("keydown", onKey);
  document.body.append(el);
  btn.focus();
}

// ---------- plot hooks ----------
/** The banner on a page opened from a plot hook: the hook and exactly what makes it count. null for an unknown id. */
export function hookBanner(id) {
  const q = G.QUEST_LIST.find((x) => x.id === id);
  return q ? h("p", { class: "narrator hook-banner" }, t("form.hook", { text: q.text }).replace(/([^.!?…।؟])$/, "$1."), " ", t(`quest.how.${id}`)) : null;
}
/** After a save from a hook: if the page does not finish it, say what is missing and offer the field. */
export function hookCheck(id, row) {
  if (!id || !G.QUEST_LIST.some((x) => x.id === id)) return;
  if (G.hookDone(id, store.entries, M.today(), store.cast)) return;
  toast(t("quest.missing", { how: t(`quest.how.${id}`) }), { action: { label: t("quest.addIt"), fn: () => { location.hash = id === "lesson" || (id === "close-loop" && row.kind === "decision") ? `#/e/${row.id}/review?moral=1&quest=${id}` : id === "answer" || (id === "close-loop" && row.kind === "question") ? `#/e/${row.id}/answer?quest=${id}` : `#/e/${row.id}/edit?open=1&quest=${id}`; } } });
}

// ---------- confirm ----------
export function confirmSheet({ title, text, ok, cancel = t("common.cancel"), danger = false }) {
  return new Promise((resolve) => {
    let result = false;
    const s = sheet((close) => h("div", { class: "stack" },
      h("h2", { class: "serif" }, title), text ? h("p", { class: "muted" }, text) : null,
      h("div", { class: "actions" },
        h("button", { type: "button", class: "btn ghost", onclick: close }, cancel),
        h("button", { type: "button", class: `btn ${danger ? "danger" : "primary"}`, onclick: () => { result = true; close(); } }, ok))), { label: title });
    s.dlg.addEventListener("close", () => resolve(result));
  });
}

// ---------- shared bits ----------
export const kind = M.kindOf;
export function feelEl(f, big = false) {
  if (typeof f !== "number") return null;
  const fe = M.FEELS.find((x) => x.value === f);
  return h("span", { class: `feel${big ? " lg" : ""}`, "data-feel": f, role: "img", "aria-label": fe.label }, fe.emoji);
}
export function entryRow(e, cast = store.cast) {
  const k = M.kindOf(e.kind);
  const st = e.status || "happened";
  return h("li", { class: st === "happened" ? null : `road-${st}` }, h("a", { class: "entry", href: `#/e/${e.id}`, "data-kind": e.kind, "data-size": e.size },
    h("span", { class: "dot", "aria-hidden": "true" }, k.emoji),
    h("span", { class: "title" }, e.title),
    h("span", { class: "meta" }, h("span", { class: "kind" }, k.label), ` · ${fmtShort(e.date)}`),
    h("span", { class: "narrator" }, narrate(e, cast)),
    h("span", { class: "side" }, e.photoIds && e.photoIds.length ? [thumbImg(e.photoIds[0], { cls: "photo-thumb row-thumb" }), h("span", { class: "sr-only" }, t("photo.has"))] : null, e.size === "major" ? h("span", { class: "badge major" }, t("common.major")) : null, feelEl(e.feel))),
    st === "planned" ? didItHappen(e) : st === "skipped" ? h("p", { class: "road-note" }, t("road.skipped")) : null);
}
/** "Did it happen?" for a planned scene: Happened earns ink, Didn't happen closes the road. `after` runs once saved. */
export function didItHappen(e, after) {
  if (e.date > M.today()) return h("p", { class: "road-note" }, t("road.planFor", { date: fmtDate(e.date) }));
  const mark = async (status) => {
    try {
      const before = snapshot();
      await saveEntry({ ...e, status });
      if (status === "happened") reward(before); else toast(t("road.closed"));
      if (after) after(); else window.dispatchEvent(new HashChangeEvent("hashchange"));
    } catch (err) { toast(M.storageErrorMessage(err)); }
  };
  return h("div", { class: "did-it" }, h("p", { class: "road-note" }, t("road.did")),
    h("div", { class: "actions" }, h("button", { type: "button", class: "btn sm primary", onclick: () => mark("happened") }, t("road.happened")),
      h("button", { type: "button", class: "btn sm", onclick: () => mark("skipped") }, t("road.didnt"))));
}
export function kindPicker({ value, onChange, name = uidName() }) {
  const wrap = h("fieldset", { class: "kind-picker" }, h("legend", {}, t("form.kindLabel")));
  for (const g of M.KIND_GROUPS) {
    const kinds = h("div", { class: "kinds" });
    for (const k of M.KINDS.filter((x) => x.group === g.id)) {
      kinds.append(h("label", { class: "kind-opt", "data-kind": k.id },
        h("input", { type: "radio", name, value: k.id, checked: k.id === value, onchange: () => onChange(k.id) }),
        h("span", { class: "emoji", "aria-hidden": "true" }, k.emoji), h("span", { class: "lbl" }, k.label)));
    }
    wrap.append(h("div", { class: "kgroup", "data-group": g.id }, h("div", { class: "kgroup-title" }, g.label), kinds));
  }
  return wrap;
}
let nameN = 0;
function uidName() { return `kind${++nameN}`; }

export function setLight(now = new Date()) {
  const hr = now.getHours();
  // Circadian: night after 21:00 and before 06:00 (warmer, dimmer, less blue); dawn a touch brighter.
  const root = document.documentElement, was = root.dataset.light;
  root.dataset.light = hr >= 21 || hr < 6 ? "night" : hr < 9 ? "dawn" : hr < 17 ? "day" : "dusk";
  if (was && was !== root.dataset.light && !reduced()) { root.classList.add("shifting"); setTimeout(() => root.classList.remove("shifting"), 700); }
  const first = store.entries.map((e) => e.date).sort()[0];
  let age = 0;
  if (first) { const days = M.daysBetween(first, M.today()); age = days >= 730 ? 3 : days >= 365 ? 2 : days >= 90 ? 1 : 0; }
  document.documentElement.dataset.age = String(age);
}

/** Apply the saved theme: "light" / "dark" force one, anything else follows the phone. */
export const applyTheme = (v) => {
  if (v === "light" || v === "dark") document.documentElement.dataset.theme = v; else delete document.documentElement.dataset.theme;
  try { localStorage.setItem("kissa-theme", v); } catch { /* ignore */ }
};
