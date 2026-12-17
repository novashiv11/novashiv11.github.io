// Kissa: the people book on a character page: last scene together, things to remember, dates, and the relationship arc.
// Everything is saved on the cast row itself (remember, days) the moment you tap, and shown with textContent only.
import * as M from "../model.js";
import { h, field } from "../ui.js";
import { t, dateLocale } from "../i18n.js";
import { store, castById, saveCast, toast } from "../core.js";
import * as P from "../people.js";
import { sparkline, feelWord, monthName } from "./threads.js";

const agoText = (a) => (a.unit === "today" || a.unit === "yesterday" ? t(`people.ago.${a.unit}`) : t(`people.ago.${a.unit}`, { n: a.n }));
const sec = (id, title, ...kids) => h("section", { class: "card stack people-sec", id }, h("h2", { class: "section-title" }, title), ...kids);
const btn = (act, label, text, onclick, glyph = "", disabled = false) => h("button", { type: "button", class: "btn sm", "data-act": act, "aria-label": t(label, { text }), disabled, onclick }, glyph || t(act === "edit" ? "cast.edit" : "people.delete"));
/** Focus the first selector (or list of them) that matches an enabled control. */
const focusFirst = (root, sels) => { for (const s of [].concat(sels || [])) { const el = root.querySelector(`${s}:not([disabled])`); if (el) { el.focus(); return; } } };

/** "Last scene together: <page> · 3 weeks ago". Null when they have no page at all (the page list says so). */
export function lastSceneEl(c) {
  const ls = P.lastScene(c.id, store.entries, M.today());
  if (!ls && !store.entries.some((e) => (e.castIds || []).includes(c.id))) return null;
  return h("div", { class: "card flat last-scene", id: "last-scene" }, h("p", { class: "eyebrow" }, t("people.last")),
    ls ? h("p", {}, h("a", { href: `#/e/${encodeURIComponent(ls.entry.id)}`, dir: "auto" }, ls.entry.title), h("span", { class: "muted" }, ` · ${agoText(ls)}`)) : h("p", { class: "muted" }, t("people.last.none")));
}

/** Shared by both lists: save a new list on the row, then redraw; a delete offers Undo. */
function keeper(id, field, redraw) {
  const cur = () => (castById(id) || {})[field] || [];
  const save = async (list) => { try { await saveCast({ ...castById(id), [field]: list }); return true; } catch (err) { toast(M.storageErrorMessage(err)); return false; } };
  const remove = async (i) => {
    const before = cur(), next = before.filter((_, j) => j !== i);
    if (!(await save(next))) return;
    toast(t("people.gone"), { action: { label: t("people.undo"), fn: async () => { if (await save(before)) redraw(); } } });
    redraw(`#${field === "remember" ? "rem-new" : "day-add"}`);
  };
  return { cur, save, remove };
}

/** Things to remember: a short list you can add to, edit, delete and reorder with buttons. */
export function rememberEl(c0) {
  const id = c0.id, root = sec("remember", t("people.rem.title"), h("p", { class: "muted small" }, t("people.rem.help")));
  const body = h("div", { class: "stack" });
  root.append(body);
  let editing = -1;
  const K = keeper(id, "remember", (f) => draw(f));
  function draw(focus) {
    const list = K.cur();
    const ul = h("ul", { class: "notes" }, list.map((text, i) => {
      if (i === editing) {
        const inp = h("input", { type: "text", maxlength: M.LIMITS.note, value: text, dir: "auto", id: "rem-edit", autocomplete: "off" });
        const done = async () => { const v = inp.value.trim(); if (v && v !== text && !(await K.save(K.cur().map((x, j) => (j === i ? v : x))))) return; editing = -1; draw(`[data-i="${i}"] [data-act="edit"]`); };
        inp.addEventListener("keydown", (e) => { if (e.key === "Escape") { editing = -1; draw(`[data-i="${i}"] [data-act="edit"]`); } });
        return h("li", { class: "note", "data-i": i }, h("form", { class: "note-edit stack", novalidate: true, onsubmit: (e) => { e.preventDefault(); done(); } }, field(t("people.rem.editing"), inp).el,
          h("div", { class: "actions" }, h("button", { type: "button", class: "btn ghost", onclick: () => { editing = -1; draw(`[data-i="${i}"] [data-act="edit"]`); } }, t("common.cancel")), h("button", { type: "submit", class: "btn primary" }, t("common.save")))));
      }
      const go = async (dir) => { const to = `[data-i="${i + dir}"]`; if (await K.save(P.move(K.cur(), i, dir))) draw(dir < 0 ? [`${to} [data-act="up"]`, `${to} [data-act="down"]`] : [`${to} [data-act="down"]`, `${to} [data-act="up"]`]); };
      return h("li", { class: "note", "data-i": i }, h("p", { class: "note-text", dir: "auto" }, text),
        h("div", { class: "note-act" },
          btn("up", "people.upOne", text, () => go(-1), "↑", i === 0), btn("down", "people.downOne", text, () => go(1), "↓", i === list.length - 1),
          btn("edit", "people.editOne", text, () => { editing = i; draw("#rem-edit"); }), btn("del", "people.delOne", text, () => K.remove(i))));
    }));
    const inp = h("input", { type: "text", id: "rem-new", maxlength: M.LIMITS.note, autocomplete: "off", enterkeyhint: "done", dir: "auto" });
    const add = h("form", { class: "note-add", novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      const v = inp.value.trim();
      if (!v) { inp.focus(); return; }
      if (list.length >= M.LIMITS.notes) { toast(t("people.full")); return; }
      if (await K.save([...list, v])) draw("#rem-new");
    } }, h("div", { class: "grow" }, field(t("people.rem.new"), inp).el), h("button", { type: "submit", class: "btn primary" }, t("common.add")));
    body.replaceChildren(list.length ? ul : h("p", { class: "muted", id: "rem-empty" }, t("people.rem.empty")), add);
    focusFirst(body, focus);
  }
  draw();
  return root;
}

const MONTHS = () => Array.from({ length: 12 }, (_, m) => new Date(2000, m, 1).toLocaleDateString(dateLocale(), { month: "long" }));
/** Dates: birthday, anniversary and any other day with a name. Day and month are required, the year never is. */
export function datesEl(c0) {
  const id = c0.id, root = sec("dates", t("people.days.title"), h("p", { class: "muted small" }, t("people.days.help")));
  const body = h("div", { class: "stack" });
  root.append(body);
  let form = null; // null, or the index being edited (-1 = a new date)
  const K = keeper(id, "days", (f) => draw(f));
  const today = M.today();
  function draw(focus) {
    const list = K.cur();
    const ul = h("ul", { class: "notes" }, list.map((day, i) => h("li", { class: "note", "data-i": i }, h("div", { class: "grow" }, h("p", { class: "note-text", dir: "auto" }, P.dayName(day)),
      h("p", { class: "muted small" }, [P.fmtDay(day, dateLocale()), P.yearsText(day, today)].filter(Boolean).join(" · "))),
      h("div", { class: "note-act" }, btn("edit", "people.editOne", P.dayName(day), () => { form = i; draw("#day-kind"); }), btn("del", "people.delOne", P.dayName(day), () => K.remove(i))))));
    body.replaceChildren(list.length ? ul : h("p", { class: "muted", id: "days-empty" }, t("people.days.empty")), form === null ? h("button", { type: "button", class: "btn", id: "day-add", onclick: () => { if (list.length >= M.LIMITS.days) { toast(t("people.full")); return; } form = -1; draw("#day-kind"); } }, t("people.day.add")) : formEl(list));
    focusFirst(body, focus);
  }
  function formEl(list) {
    const at = form, d = at >= 0 ? list[at] : { kind: "birthday", label: "", m: 1, d: 1, y: null };
    const kind = h("select", { id: "day-kind" }, ["birthday", "anniversary", "day"].map((k) => h("option", { value: k, selected: k === d.kind }, t(`people.day.${k}`))));
    const label = h("input", { type: "text", id: "day-label", maxlength: M.LIMITS.short, value: d.label, dir: "auto", autocomplete: "off" });
    const month = h("select", { id: "day-month" }, MONTHS().map((n, m) => h("option", { value: m + 1, selected: m + 1 === d.m }, n)));
    const dom = h("input", { type: "number", id: "day-dom", min: 1, max: 31, inputmode: "numeric", value: d.d });
    const year = h("input", { type: "number", id: "day-year", min: 1000, max: 9999, inputmode: "numeric", value: d.y || "", placeholder: "" });
    const err = h("p", { class: "error", role: "alert", hidden: true });
    const stop = () => { form = null; draw(at >= 0 ? `[data-i="${at}"] [data-act="edit"]` : "#day-add"); };
    return h("form", { class: "stack people-form", novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      const m = Number(month.value), dd = Number(dom.value), yy = year.value.trim() === "" ? null : Number(year.value), ok = Number.isInteger(dd) && dd >= 1 && new Date(Date.UTC(2000, m - 1, dd)).getUTCMonth() === m - 1;
      const leap = yy !== null && ((yy % 4 === 0 && yy % 100 !== 0) || yy % 400 === 0);
      const bad = !ok || (yy !== null && (!Number.isInteger(yy) || yy < 1000 || yy > 9999 || (m === 2 && dd === 29 && !leap)));
      const lab = label.value.trim();
      if (bad || (kind.value === "day" && !lab)) { err.textContent = bad ? t("people.day.err") : t("people.day.errLabel"); err.hidden = false; (bad ? dom : label).focus(); return; }
      const row = { kind: kind.value, label: lab, m, d: dd, y: yy }, next = at >= 0 ? list.map((x, j) => (j === at ? row : x)) : [...list, row];
      if (await K.save(next)) { form = null; toast(t("people.day.saved")); draw(at >= 0 ? `[data-i="${at}"] [data-act="edit"]` : "#day-add"); }
    } }, field(t("people.day.kind"), kind).el, field(t("people.day.label"), label, { hint: t("people.day.labelHint") }).el,
    h("div", { class: "date-grid" }, field(t("people.day.month"), month).el, field(t("people.day.dom"), dom).el, field(t("people.day.year"), year, { optional: t("common.optional") }).el), err,
    h("div", { class: "actions" }, h("button", { type: "button", class: "btn ghost", onclick: stop }, t("common.cancel")), h("button", { type: "submit", class: "btn primary" }, t("common.save"))));
  }
  draw();
  return root;
}

/** How it has felt: the month-by-month feel on pages with them (the same sparkline as a theme page) and one plain sentence. */
export function arcEl(c) {
  const a = P.arc(c.id, store.entries, M.today()), root = sec("arc", t("people.arc.title"));
  if (!a.months.length) return (root.append(h("p", { class: "muted" }, t("people.arc.none", { name: c.name }))), root);
  const one = a.months[0];
  root.append(h("p", { class: "arc-line", dir: "auto" }, a.trend ? t(`people.arc.${a.trend}`, { name: c.name }) : t("th.trend1", { month: monthName(one.month), to: feelWord(one.avg) })), sparkline(a.months));
  return root;
}

/** The "People in this book" page for print: only what the reader chose to include. Null when nothing is written yet. */
export function peopleAppendix(cast, today = M.today()) {
  const rows = [...cast].filter((c) => (c.days || []).length || (c.remember || []).length).sort((a, b) => a.name.localeCompare(b.name));
  const root = h("section", { class: "p-rules p-people", id: "p-people" }, h("h2", {}, t("print.people.title")));
  if (!rows.length) return (root.append(h("p", { class: "p-narr" }, t("print.people.none"))), root);
  for (const c of rows) {
    root.append(h("div", { class: "p-person" }, h("h3", { dir: "auto" }, c.name),
      (c.days || []).map((d) => h("p", { class: "p-kv" }, h("span", { class: "p-label" }, `${P.dayName(d)} `), [P.fmtDay(d, dateLocale()), P.yearsText(d, today)].filter(Boolean).join(" · "))),
      (c.remember || []).length ? h("ul", {}, c.remember.map((x) => h("li", { dir: "auto" }, x))) : null));
  }
  return root;
}
