import * as M from "../model.js";
import * as db from "../db.js";
import { h, field } from "../ui.js";
import { t } from "../i18n.js";
import { attachPicker } from "../picker.js";
import { rich } from "../richtext.js";
import { mentionedIn } from "../linkui.js";
import { term } from "../term.js";
import { lastSceneEl, rememberEl, datesEl, arcEl } from "./peoplebook.js";
import { goReplace, trackDirty, store, load, castById, saveCast, toast, confirmSheet, entryRow, fmtDate, feelEl } from "../core.js";

const typeOf = (id) => M.CAST_TYPES.find((x) => x.id === id) || M.CAST_TYPES[0];
const avatar = (c, cls = "") => h("span", { class: `avatar ${cls}`.trim(), "data-type": c.type, "aria-hidden": "true" }, typeOf(c.type).emoji);

export async function list() {
  const root = h("div", { class: "stack" }, h("header", { class: "page-head" }, h("h1", {}, term("character", t("cast.title"))), h("p", { class: "plain" }, t("head.cast")), h("p", { class: "narrator" }, t("cast.sub")), h("a", { class: "btn ghost sm", id: "map-link", href: "#/map" }, t("map.open"))),
    h("a", { class: "btn primary", href: "#/cast/new" }, t("cast.add")));
  if (!store.cast.length) { root.append(h("div", { class: "empty card" }, h("h2", {}, t("cast.empty.title")), h("p", {}, t("cast.empty.text")))); return root; }
  const groups = [];
  for (const ty of M.CAST_TYPES) {
    let g = groups.find((x) => x.name === ty.group);
    if (!g) groups.push((g = { name: ty.group, items: [] }));
    g.items.push(...store.cast.filter((c) => c.type === ty.id && !c.archived));
  }
  for (const g of groups) {
    if (!g.items.length) continue;
    root.append(h("h2", { class: "section-title" }, g.name), h("ul", { class: "list" }, g.items.sort((a, b) => a.name.localeCompare(b.name)).map(row)));
  }
  const off = store.cast.filter((c) => c.archived);
  if (off.length) root.append(h("h2", { class: "section-title" }, t("cast.offstage")), h("ul", { class: "list" }, off.map(row)));
  return root;
  function row(c) {
    const st = M.castStats(c.id, store.entries);
    return h("li", {}, h("a", { class: "cast-row", href: `#/cast/${c.id}`, "data-archived": c.archived ? "true" : "false" }, avatar(c),
      h("span", { class: "grow" }, h("span", { class: "name" }, c.name), h("span", { class: "sub" }, c.relation || typeOf(c.type).label)), h("span", { class: "count" }, t("cast.pages", { n: st.count }))));
  }
}

export async function detail({ params }) {
  const c = castById(params.id);
  if (!c) return null;
  const st = M.castStats(c.id, store.entries), pages = M.sortEntries(store.entries.filter((e) => e.castIds.includes(c.id)));
  const root = h("div", { class: "stack" }, h("a", { class: "btn ghost sm", href: "#/cast" }, h("span", { class: "dir-icon" }, "‹"), " ", t("cast.back")),
    h("header", { class: "detail-head" }, avatar(c, "lg"), h("h1", {}, c.name), h("p", { class: "muted" }, [typeOf(c.type).label, c.relation].filter(Boolean).join(" · ")),
      c.archived ? h("span", { class: "badge" }, t("cast.offstageBadge")) : null));
  root.append(h("div", { class: "stats" },
    h("div", { class: "stat" }, h("div", { class: "n value" }, st.count), h("div", { class: "label" }, t("cast.statPages"))),
    h("div", { class: "stat" }, h("div", { class: "n value" }, st.fights), h("div", { class: "label" }, t("cast.statFights"))),
    h("div", { class: "stat" }, h("div", { class: "n value" }, st.unresolved), h("div", { class: "label" }, t("cast.statOpen"))),
    h("div", { class: "stat" }, h("div", { class: "n value" }, st.avgFeel === null ? "–" : feelEl(Math.round(st.avgFeel))), h("div", { class: "label" }, t("cast.statFeel")))));
  if (c.since || c.until) root.append(h("p", { class: "muted small" }, [c.since ? t("cast.since", { date: fmtDate(c.since) }) : "", c.until ? t("cast.until", { date: fmtDate(c.until) }) : ""].filter(Boolean).join(" · ")));
  if (c.note) root.append(h("p", { class: "prose card flat" }, rich(c.note)));
  root.append(lastSceneEl(c));
  root.append(h("div", { class: "actions" }, h("a", { class: "btn primary", href: `#/new?cast=${c.id}` }, t("cast.write")), h("a", { class: "btn", href: `#/cast/${c.id}/edit` }, t("cast.edit")), h("a", { class: "btn", href: `#/ask/${encodeURIComponent(c.name)}` }, t("ask.about", { q: c.name })),
    h("button", { type: "button", class: "btn danger ghost", onclick: async () => {
      if (!(await confirmSheet({ title: t("cast.remove"), text: t("cast.removeText"), ok: t("cast.removeOk"), danger: true }))) return;
      try { await db.deleteCast(c.id); await load(); toast(t("cast.removed")); location.hash = "#/cast"; } catch (err) { toast(M.storageErrorMessage(err)); }
    } }, t("cast.remove"))));
  root.append(datesEl(c), rememberEl(c), arcEl(c));
  root.append(h("h2", { class: "section-title" }, t("cast.theirPages")), pages.length ? h("ul", { class: "entries" }, pages.map((e) => entryRow(e))) : h("p", { class: "muted" }, t("cast.noPages")));
  root.append(mentionedIn(c.id));
  return root;
}

export async function edit({ params }) {
  const editing = !!params.id, orig = editing ? castById(params.id) : null;
  if (editing && !orig) return null;
  const s = orig ? { ...orig } : { name: "", type: "person", relation: "", since: null, until: null, note: "", archived: false };
  const name = h("input", { type: "text", maxlength: 80, value: s.name, oninput: (e) => { s.name = e.target.value; } });
  const err = h("p", { class: "error", role: "alert", hidden: true }, t("cast.nameError"));
  const dl = h("datalist", { id: "relations" });
  const type = h("select", { onchange: (e) => { s.type = e.target.value; drawRel(); } }, M.CAST_TYPES.map((ty) => h("option", { value: ty.id, selected: ty.id === s.type }, `${ty.emoji} ${ty.label}${ty.plain !== ty.label ? ` (${ty.plain})` : ""}`)));
  const rel = h("input", { type: "text", maxlength: 80, list: "relations", value: s.relation, oninput: (e) => { s.relation = e.target.value; } });
  const drawRel = () => dl.replaceChildren(...typeOf(s.type).relations.map((r) => h("option", { value: r })));
  drawRel();
  const note = h("textarea", { rows: 3 }); note.value = s.note; note.addEventListener("input", () => { s.note = note.value; });
  const root = h("form", { class: "stack", novalidate: true }, h("header", { class: "page-head" }, h("h1", {}, editing ? t("cast.editTitle") : t("cast.newTitle"))),
    field(t("cast.name"), name).el, err, field(t("cast.type"), type).el, field(t("cast.relation"), rel).el, dl,
    field(t("cast.sinceLabel"), h("input", { type: "date", value: s.since || "", oninput: (e) => { s.since = e.target.value || null; } }), { optional: t("common.optional") }).el,
    field(t("cast.untilLabel"), h("input", { type: "date", value: s.until || "", oninput: (e) => { s.until = e.target.value || null; } }), { optional: t("common.optional") }).el,
    field(t("cast.note"), note).el,
    h("div", { class: "field check" }, h("label", {}, h("input", { type: "checkbox", checked: s.archived, onchange: (e) => { s.archived = e.target.checked; } }), " ", t("cast.archive"))),
    h("div", { class: "actions sticky" }, h("a", { class: "btn ghost", href: editing ? `#/cast/${params.id}` : "#/cast" }, t("common.cancel")), h("button", { type: "submit", class: "btn primary" }, t("common.save"))));
  attachPicker(root);
  let saving = false;
  const dirt = trackDirty(root);
  root.addEventListener("submit", async (ev) => {
    ev.preventDefault(); if (saving) return;
    if (!s.name.trim()) { err.hidden = false; name.focus(); return; }
    saving = true;
    try { const row = await saveCast(s); toast(t("cast.saved")); dirt.clear(); goReplace(`#/cast/${row.id}`); } catch (x) { toast(M.storageErrorMessage(x)); }
    saving = false;
  });
  setTimeout(() => name.focus(), 0);
  return root;
}
