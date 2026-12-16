// Kissa: universal search (#/search). One box over every page, character, lesson, answer and photo caption; filters as chips;
// recent and saved searches kept as JSON strings in settings. Snippets are shown with text nodes and <mark> only.
import * as M from "../model.js";
import * as db from "../db.js";
import { h } from "../ui.js";
import { t } from "../i18n.js";
import { store, entryById, castById } from "../core.js";
import { graph, searchIndex } from "../knowledge.js";
import { query } from "../search.js";
import { hl, pageRow } from "../linkui.js";

const PAGE = 30;
const load = async (key) => { try { const v = JSON.parse(await db.getSetting(key, "[]")); return Array.isArray(v) ? v : []; } catch { return []; } };
const save = (key, list) => { let s = JSON.stringify(list); while (s.length > 3800 && list.length) { list.pop(); s = JSON.stringify(list); } return db.setSetting(key, s).catch(() => {}); };
const blank = () => ({ kinds: new Set(), cast: new Set(), themes: new Set(), feel: null, from: "", to: "", photo: false, loop: false });
const toFilters = (f) => ({
  kinds: [...f.kinds].flatMap((g) => M.KINDS.filter((k) => k.group === g).map((k) => k.id)), castIds: [...f.cast], themes: [...f.themes],
  feel: f.feel === null ? null : [f.feel, f.feel], from: f.from || null, to: f.to || null, hasPhoto: f.photo, openLoop: f.loop,
});
const count = (f) => f.kinds.size + f.cast.size + f.themes.size + (f.feel === null ? 0 : 1) + (f.from ? 1 : 0) + (f.to ? 1 : 0) + (f.photo ? 1 : 0) + (f.loop ? 1 : 0);
const pack = (f) => ({ k: [...f.kinds], c: [...f.cast], t: [...f.themes], f: f.feel, a: f.from, b: f.to, p: f.photo, l: f.loop });
const unpack = (o) => { const f = blank(); if (!o || typeof o !== "object") return f; f.kinds = new Set(o.k || []); f.cast = new Set((o.c || []).filter((id) => castById(id))); f.themes = new Set(o.t || []); f.feel = typeof o.f === "number" ? o.f : null; f.from = o.a || ""; f.to = o.b || ""; f.photo = !!o.p; f.loop = !!o.l; return f; };

export default async function search({ query: qs }) {
  const F = unpack({ c: qs.get("person") ? [qs.get("person")] : [], t: qs.get("theme") ? [qs.get("theme")] : [] });
  let q = qs.get("q") || "", limit = PAGE, timer = 0, idx = null;
  let recent = await load("recentSearches"), saved = await load("savedSearches");
  const input = h("input", { type: "search", id: "usq", value: q, placeholder: t("search.ph"), autocomplete: "off", enterkeyhint: "search", oninput: (e) => { q = e.target.value; limit = PAGE; clearTimeout(timer); timer = setTimeout(run, 120); } });
  const status = h("p", { class: "muted small", role: "status", "aria-live": "polite" });
  const results = h("ul", { class: "mention-list" }), rest = h("div", { class: "stack" });
  const more = h("button", { type: "button", class: "btn block", hidden: true, onclick: () => { limit += PAGE; run(); } }, t("search.more"));
  const saveBtn = h("button", { type: "button", class: "btn sm", onclick: () => doSave() }, t("search.save"));
  const clearBtn = h("button", { type: "button", class: "btn ghost sm", onclick: () => { Object.assign(F, blank()); drawFilters(); run(); } }, t("search.clear"));
  const allLink = h("a", { class: "btn", href: "#/ask/" }, "");
  const sum = h("summary", {});
  const body = h("div", { class: "stack" });
  const chip = (label, on, flip, aria) => { const b = h("button", { type: "button", class: "chip", "aria-pressed": on() ? "true" : "false", "aria-label": aria || null, onclick: () => { flip(); b.setAttribute("aria-pressed", on() ? "true" : "false"); sumText(); limit = PAGE; run(); } }, label); return b; };
  const toggleSet = (set, v) => () => { if (set.has(v)) set.delete(v); else set.add(v); };
  const group = (title, ...kids) => h("fieldset", { class: "fgroup" }, h("legend", { class: "eyebrow" }, title), h("div", { class: "chips" }, kids));
  const g = graph();
  const sumText = () => { const n = count(F); sum.textContent = n ? t("search.filtersOn", { n }) : t("search.filters"); clearBtn.hidden = !n; };
  const drawFilters = () => {
    const people = store.cast.map((c) => [c, M.castStats(c.id, store.entries).count]).sort((a, b) => b[1] - a[1] || a[0].name.localeCompare(b[0].name)).slice(0, 24);
    const themes = [...g.themes].map(([k, ids]) => [k, ids.length]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12);
    const date = (label, key) => h("div", { class: "field" }, h("label", { for: `usd-${key}` }, label), h("input", { type: "date", id: `usd-${key}`, value: F[key], oninput: (e) => { F[key] = e.target.value; sumText(); limit = PAGE; run(); } }));
    body.replaceChildren(
      group(t("search.fKind"), M.KIND_GROUPS.map((k) => chip(k.label, () => F.kinds.has(k.id), toggleSet(F.kinds, k.id)))),
      people.length ? group(t("search.fPerson"), people.map(([c]) => chip(c.name, () => F.cast.has(c.id), toggleSet(F.cast, c.id)))) : null,
      themes.length ? group(t("search.fTheme"), themes.map(([k]) => chip(`#${g.themeNames.get(k)}`, () => F.themes.has(k), toggleSet(F.themes, k)))) : null,
      group(t("search.fFeel"), M.FEELS.map((f) => { const b = chip(f.emoji, () => F.feel === f.value, () => { F.feel = F.feel === f.value ? null : f.value; body.querySelectorAll("[data-feel]").forEach((x) => x.setAttribute("aria-pressed", String(+x.dataset.feel === F.feel))); }, f.label); b.dataset.feel = f.value; return b; })),
      h("div", { class: "row-2" }, date(t("search.from"), "from"), date(t("search.to"), "to")),
      group(t("search.fMore"), chip(t("search.photo"), () => F.photo, () => { F.photo = !F.photo; }), chip(t("search.loop"), () => F.loop, () => { F.loop = !F.loop; })),
      clearBtn);
    sumText();
  };
  const remember = async () => { const v = q.trim(); if (v.length < 2) return; recent = [v, ...recent.filter((x) => x !== v)].slice(0, 8); await save("recentSearches", recent); };
  const doSave = async () => {
    const name = q.trim() || [...F.kinds].map((k) => (M.KIND_GROUPS.find((x) => x.id === k) || {}).label).concat([...F.themes].map((k) => `#${g.themeNames.get(k) || k}`), [...F.cast].map((id) => (castById(id) || {}).name)).filter(Boolean).join(" ") || t("search.filters");
    saved = [{ n: name.slice(0, 80), q: q.trim(), f: pack(F) }, ...saved.filter((s) => !(s.q === q.trim() && JSON.stringify(s.f) === JSON.stringify(pack(F))))].slice(0, 12);
    await save("savedSearches", saved); status.textContent = t("search.saved.ok"); drawLists();
  };
  const lists = h("div", { class: "stack" });
  const drawLists = () => {
    lists.replaceChildren(
      recent.length ? h("section", { class: "stack" }, h("h2", { class: "section-title" }, t("search.recent")), h("div", { class: "chips" }, recent.map((r) => h("button", { type: "button", class: "chip", onclick: () => { q = r; input.value = r; limit = PAGE; run(); input.focus(); } }, r)))) : null,
      saved.length ? h("section", { class: "stack" }, h("h2", { class: "section-title" }, t("search.savedH")), h("ul", { class: "saved-list" }, saved.map((s, i) => h("li", { class: "saved" },
        h("button", { type: "button", class: "chip grow", onclick: () => { q = s.q; input.value = s.q; Object.assign(F, unpack(s.f)); drawFilters(); limit = PAGE; run(); } }, s.n),
        h("button", { type: "button", class: "btn ghost sm", "aria-label": t("search.remove", { q: s.n }), onclick: async () => { saved.splice(i, 1); await save("savedSearches", saved); drawLists(); } }, "×"))))) : null);
  };
  async function run() {
    clearTimeout(timer);
    idx = idx || await searchIndex();
    const text = q.trim(), n = count(F), active = !!text || n > 0;
    rest.hidden = active; saveBtn.hidden = !active; allLink.hidden = !text;
    if (text) { allLink.setAttribute("href", `#/ask/${encodeURIComponent(text)}`); allLink.textContent = t("ask.about", { q: text }); }
    results.replaceChildren(); more.hidden = true;
    if (!active) { status.textContent = ""; return; }
    const rows = query(idx, q, toFilters(F), limit + 1), extra = rows.length > limit;
    for (const r of rows.slice(0, limit)) results.append(row(r));
    status.textContent = !rows.length ? t("search.none") : extra ? t("search.first", { n: limit }) : t("search.results", { n: rows.length });
    more.hidden = !extra;
  }
  const row = (r) => {
    const sn = r.snippet, title = r.field === "title";
    if (r.type === "cast") {
      const c = castById(r.id); if (!c) return null;
      const ty = M.CAST_TYPES.find((x) => x.id === c.type) || M.CAST_TYPES[0];
      return h("li", {}, h("a", { class: "mention", href: `#/cast/${encodeURIComponent(c.id)}`, "data-type": "cast" }, h("span", { class: "m-title", dir: "auto" }, title ? hl(sn.text, sn.ranges) : c.name),
        h("span", { class: "meta small muted" }, `${ty.emoji} ${t("search.cast")}${c.relation ? ` · ${c.relation}` : ""}`), !title && sn.text ? h("span", { class: "m-snip small", dir: "auto" }, hl(sn.text, sn.ranges)) : null));
    }
    if (r.type === "rule") return h("li", {}, h("a", { class: "mention", href: `#/rules?r=${encodeURIComponent(r.id)}`, "data-type": "rule" }, h("span", { class: "m-title", dir: "auto" }, hl(sn.text, sn.ranges)), h("span", { class: "meta small muted" }, `🪶 ${t("search.rule")}`)));
    const e = entryById(r.id); if (!e) return null;
    return title && sn.text === e.title ? pageRow(e, "", null, hl(sn.text, sn.ranges)) : pageRow(e, sn);
  };
  results.addEventListener("click", (e) => { if (e.target.closest("a")) remember(); });
  const form = h("form", { class: "stack", role: "search", onsubmit: (e) => { e.preventDefault(); remember(); run(); } },
    h("div", { class: "search" }, h("label", { class: "sr-only", for: "usq" }, t("search.label")), input),
    h("details", { class: "filters card flat" }, sum, body), h("div", { class: "actions" }, saveBtn, allLink));
  const root = h("div", { class: "stack" }, h("a", { class: "btn ghost sm", href: "#/story" }, h("span", { class: "dir-icon" }, "‹"), " ", t("nav.story")),
    h("header", { class: "page-head" }, h("h1", {}, t("search.title")), h("p", { class: "plain" }, t("search.sub"))), form, status, results, more,
    rest);
  rest.append(h("p", { class: "muted" }, t("search.hint")), lists);
  drawFilters(); drawLists();
  if (count(F)) form.querySelector("details").open = true;
  await run();
  setTimeout(() => input.focus({ preventScroll: true }), 0);
  return root;
}
