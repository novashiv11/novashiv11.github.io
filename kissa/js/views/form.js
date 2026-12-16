import * as M from "../model.js";
import * as G from "../game.js";
import * as db from "../db.js";
import { h, field } from "../ui.js";
import { t } from "../i18n.js";
import { attachPicker } from "../picker.js";
import { roadLabel } from "./paths.js";
import { photoEditor } from "./photoedit.js";
import * as RU from "../rules.js";
import { titleOf, bodyOf } from "../capture.js";
import { store, guard, hookBanner, hookCheck, goReplace, saveEntry, saveCast, saveRule, entryById, ruleById, snapshot, reward, toast, kindPicker, addMonths } from "../core.js";

const DRAFT = () => ({ kind: "event", title: "", date: M.today(), size: "minor", feel: null, area: null, castIds: [], body: "", tags: [], pros: [], cons: [], reframe: "" });

export default async function form({ params, query }) {
  const editing = !!params.id;
  const orig = editing ? entryById(params.id) : null;
  if (editing && !orig) return null;
  const s = editing ? structuredClone(orig) : DRAFT();
  if (!editing) {
    if (M.KINDS.some((k) => k.id === query.get("kind"))) s.kind = query.get("kind");
    const c = query.get("cast"); if (c && store.cast.some((x) => x.id === c)) s.castIds = [c];
    // "Write the first step": a planned scene that continues a road you chose. Nothing is saved until Save.
    const parent = entryById(query.get("parent"));
    if (parent) {
      const chosen = parent.paths && parent.paths.offered.find((o) => o.id === parent.paths.chosenId);
      s.parentId = parent.id; s.status = "planned"; s.kind = "event"; s.title = chosen ? roadLabel(chosen) : parent.title;
      s.castIds = [...parent.castIds]; s.date = M.addDays(M.today(), 7);
    }
  }
  // From Loose pages: the words and the link are already in the page, the photos are re-encoded as they come in. Nothing is saved until Save.
  const loose = !editing && query.get("inbox") ? await db.get("inbox", query.get("inbox")).catch(() => null) : null;
  if (loose) { s.title = titleOf(loose) || t("inbox.photoTitle"); s.body = bodyOf(loose); }
  const planned = s.status === "planned" && !editing;
  // Opened from a plot hook: set and reveal exactly what makes it count.
  const questId = query.get("quest");
  const SHOW = ["major", "long-ago", "old-change", "feel", "cast-page", "interest-find", "pros-cons", "oops-lesson"];
  if (questId === "major") s.size = "major";
  if ((questId === "long-ago" || questId === "old-change") && (!editing || M.daysBetween(s.date, M.today()) < 365)) s.date = addMonths(M.today(), -13);
  s.decision = s.decision || { options: "", chose: "", why: "", expect: "", reviewBy: null };
  s.belief = s.belief || { before: "", after: "", ruleId: null };
  if (!editing && s.kind === "belief") { // from "Still true? Changed my mind": the old belief is already written, and the rule it retires is linked
    const rule = ruleById(query.get("rule")), src = entryById(query.get("from"));
    if (rule) { s.belief.before = rule.text; s.belief.ruleId = rule.id; }
    else if (src) s.belief.before = query.get("field") === "answer" ? (src.answer && src.answer.text) || "" : (src.review && src.review.lesson) || "";
  }
  s.fight = s.fight || { about: "", myPart: "", resolved: false, howResolved: "" };
  let mode = !editing ? "1m" : s.decision.reviewBy ? "keep" : "none";
  let dirty = false, saving = false;
  const markDirty = () => { dirty = true; };

  const root = h("form", { class: "stack", novalidate: true, "aria-label": editing ? t("form.edit") : t("form.new") });
  root.addEventListener("input", markDirty);
  guard.dirty = () => dirty;
  root.append(h("header", { class: "page-head" }, h("h1", {}, planned ? t("road.firstStep") : editing ? t("form.edit") : t("form.new")), planned ? h("p", { class: "narrator" }, t("road.firstStepSub")) : null));
  root.append(hookBanner(questId), loose ? h("p", { class: "narrator" }, t("inbox.formHint")) : null);
  const ask = query.get("ask");
  if (!editing && ["recurring", "bestCompany", "fights", "forks", "happiest", "lessons"].includes(ask)) { if (!query.get("kind")) s.kind = "meta"; root.append(h("p", { class: "narrator" }, t("form.opening", { text: t(`ask.q.${ask}`) }))); }
  let prompt = null;
  if (query.get("prompt") === "today") { prompt = G.promptOfDay(M.today()); root.append(h("p", { class: "narrator" }, t("form.opening", { text: prompt.text }))); }

  const hintEl = h("p", { class: "hint" });
  const NEEDS = {
    "oops-lesson": [() => !s.body.trim() && !(s.reframe || "").trim(), () => bodyIn], "cast-page": [() => !s.castIds.length, () => castHost.querySelector("input")],
    "interest-find": [() => !s.castIds.length, () => castHost.querySelector("input")], feel: [() => s.feel === null, () => root.querySelector('input[name="feel"]')],
    "pros-cons": [() => !(s.pros.length && s.cons.length), () => pcHost.querySelector("input")],
  };
  const picker = kindPicker({ value: s.kind, onChange: (k) => { s.kind = k; kindChanged(); markDirty(); } });

  const titleIn = h("input", { type: "text", maxlength: 140, value: s.title, autocomplete: "off", oninput: (e) => { s.title = e.target.value; } });
  // From a hook, Enter in the title moves on to the field the hook needs instead of saving too early.
  titleIn.addEventListener("keydown", (e) => { const n = NEEDS[questId]; if (e.key === "Enter" && n && s.title.trim() && n[0]()) { e.preventDefault(); const el = n[1](); if (el) el.focus(); } });
  const titleF = field(t("form.title"), titleIn, {});
  const titleLabel = titleF.el.querySelector("label"), titleErr = h("p", { class: "error", role: "alert", hidden: true }, t("form.titleError"));
  titleF.el.append(titleErr);
  root.append(titleF.el);
  if (planned) {
    const askIn = h("input", { type: "date", value: s.date, oninput: (e) => { if (e.target.value) s.date = e.target.value; } });
    root.append(field(t("form.askOn"), askIn).el);
  }
  root.append(picker, hintEl);
  const photoEd = await photoEditor({ ids: s.photoIds || [], files: loose ? loose.images || [] : [], onChange: markDirty });
  root.append(photoEd.el);

  const sectionHost = h("div", { class: "stack" });
  const retellHost = h("div", {});

  // details
  const details = h("details", { class: "more", open: editing || !!loose || query.get("open") === "1" || SHOW.includes(questId) });
  details.append(h("summary", {}, t("form.details")));
  const body = h("div", { class: "stack" });
  details.append(body);
  const dateIn = h("input", { type: "date", value: s.date, oninput: (e) => { if (e.target.value) s.date = e.target.value; } });
  if (!planned) body.append(field(t("form.when"), dateIn, { hint: questId === "long-ago" || questId === "old-change" ? t("quest.hintOld") : undefined }).el);
  body.append(seg(t("form.size"), "size", [["minor", t("common.minor")], ["major", t("common.major")]], () => s.size, (v) => { s.size = v; }, t("form.sizeHelp")));
  const feelSeg = seg(t("form.feel"), "feel", [["", "🚫", t("common.skip")], ...M.FEELS.map((f) => [String(f.value), f.emoji, f.label])], () => (s.feel === null ? "" : String(s.feel)), (v) => { s.feel = v === "" ? null : Number(v); }, null, true);
  body.append(feelSeg);
  const area = h("select", { onchange: (e) => { s.area = e.target.value || null; } }, h("option", { value: "" }, t("common.none")), M.AREAS.map((a) => h("option", { value: a.id, selected: a.id === s.area }, `${a.emoji} ${a.label}`)));
  body.append(field(t("form.area"), area).el);
  // cast
  const castHost = h("div", {}), addName = h("input", { type: "text", maxlength: 80, placeholder: t("form.newCharacter") });
  const drawCast = () => {
    const list = store.cast.filter((c) => (!c.archived || s.castIds.includes(c.id)) && (questId !== "interest-find" || c.type === "interest"));
    const wrap = h("fieldset", { class: "fieldset" }, h("legend", {}, t("form.featuring")));
    if (!list.length) wrap.append(h("p", { class: "muted small" }, t("form.noCast")));
    else wrap.append(h("div", { class: "chips" }, list.map((c) => h("label", { class: "chip" }, h("input", { type: "checkbox", checked: s.castIds.includes(c.id), onchange: (e) => { s.castIds = e.target.checked ? [...s.castIds, c.id] : s.castIds.filter((x) => x !== c.id); markDirty(); } }), h("span", {}, `${M.CAST_TYPES.find((x) => x.id === c.type).emoji} ${c.name}`)))));
    castHost.replaceChildren(wrap);
  };
  const addCast = async () => {
    const name = addName.value.trim(); if (!name) return;
    try { const c = await saveCast({ name, type: "person" }); s.castIds = [...s.castIds, c.id]; addName.value = ""; markDirty(); drawCast(); } catch (err) { toast(M.storageErrorMessage(err)); }
  };
  addName.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addCast(); } });
  const addRow = h("div", { class: "row" }, h("div", { class: "grow" }, field(t("form.addCharacter"), addName).el), h("button", { type: "button", class: "btn sm", "aria-label": t("form.addCharacter"), onclick: addCast }, t("common.add")));
  body.append(castHost, addRow);
  drawCast();
  const bodyIn = h("textarea", { rows: 5, maxlength: 4000, placeholder: t("form.storyPh"), oninput: (e) => { s.body = e.target.value; } });
  bodyIn.value = s.body;
  const storyF = field(t("form.story"), bodyIn).el;
  body.append(storyF, retellHost);
  const tagsIn = h("input", { type: "text", value: s.tags.join(", "), placeholder: t("form.tagsPh"), oninput: (e) => { s.tags = e.target.value.split(","); } });
  body.append(field(t("form.tags"), tagsIn, { hint: t("form.tagsHelp") }).el);
  // for / against
  const pcHost = h("div", {});
  const pcOpen = () => s.kind === "decision" || s.pros.length || s.cons.length || pcForce;
  let pcForce = questId === "pros-cons";
  const drawPc = () => {
    if (!pcOpen()) { pcHost.replaceChildren(h("button", { type: "button", class: "btn ghost sm", "aria-label": t("form.pcToggle"), onclick: () => { pcForce = true; drawPc(); } }, t("form.pcToggle"))); return; }
    pcHost.replaceChildren(h("div", { class: "proscons" }, pcList("pros"), pcList("cons")));
  };
  const pcList = (key) => {
    const sec = h("section", { class: key }, h("h3", {}, t(`form.${key}`)));
    const ul = h("ul", {}, s[key].map((item, i) => h("li", { class: "pc-item" }, h("span", { class: "grow" }, item), h("button", { type: "button", class: "icon-btn", "aria-label": t("form.remove", { item }), onclick: () => { s[key].splice(i, 1); markDirty(); drawPc(); } }, "×"))));
    const full = s[key].length >= 20;
    const inp = h("input", { type: "text", maxlength: 200, placeholder: t(`form.${key}Ph`), "aria-label": t(`form.${key}Ph`), disabled: full });
    const add = () => { const v = inp.value.trim(); if (!v) return; s[key].push(v); markDirty(); drawPc(); };
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); add(); } });
    sec.append(ul, h("div", { class: "row" }, h("div", { class: "grow" }, inp), h("button", { type: "button", class: "btn sm", disabled: full, "aria-label": `${t("common.add")}: ${t(`form.${key}`)}`, onclick: add }, t("common.add"))), full ? h("p", { class: "hint" }, t("form.limit")) : null);
    return sec;
  };
  body.append(pcHost, sectionHost);
  let hookNeed = null;
  // Opened from a hook: the one field it needs sits right under the title (moved out of the details), in view without scrolling.
  const NEED_EL = { "cast-page": [castHost, addRow], "interest-find": [castHost, addRow], feel: [feelSeg], "pros-cons": [pcHost], "oops-lesson": [storyF] };
  if (NEED_EL[questId]) {
    const needHost = h("div", { class: "stack hook-need" }, ...NEED_EL[questId]);
    titleF.el.after(needHost);
    hookNeed = needHost;
  }
  root.append(details);

  const bind = (obj, key, label, ph, area = false) => {
    const el = h(area ? "textarea" : "input", { type: area ? null : "text", rows: area ? 2 : null, placeholder: ph, oninput: (e) => { obj[key] = e.target.value; } });
    el.value = obj[key] || "";
    return field(label, el).el;
  };
  function kindChanged() {
    const k = M.kindOf(s.kind);
    hintEl.textContent = t(`kindHint.${s.kind}`);
    if (s.kind === "decision" || s.kind === "fight" || s.kind === "belief") details.open = true;
    titleLabel.textContent = ["question"].includes(s.kind) ? t("form.titleQuestion") : ["thought", "pattern", "meta", "belief"].includes(s.kind) ? t("form.titleMind") : t("form.title");
    titleIn.placeholder = t(`ph.${s.kind}`);
    sectionHost.replaceChildren();
    if (s.kind === "decision") {
      const rev = h("div", { class: "seg" }, h("div", { class: "label" }, t("form.reviewAsk")));
      const dateWrap = h("div", {});
      const opts = h("div", { class: "chips" });
      const choices = [["1m", t("form.in1m")], ["3m", t("form.in3m")], ["1y", t("form.in1y")], ["none", t("form.dontAsk")], ["date", t("form.pickDate")], ...(mode === "keep" ? [["keep", t("form.onDate", { date: s.decision.reviewBy })]] : [])];
      const dateIn2 = h("input", { type: "date", value: s.decision.reviewBy || "", "aria-label": t("form.pickDate"), oninput: (e) => { s.decision.reviewBy = e.target.value || null; } });
      const draw = () => { opts.replaceChildren(...choices.map(([v, l]) => h("button", { type: "button", class: "chip", "aria-pressed": mode === v ? "true" : "false", onclick: () => { mode = v; markDirty(); draw(); } }, l))); dateWrap.replaceChildren(mode === "date" ? dateIn2 : ""); };
      draw();
      sectionHost.append(h("fieldset", { class: "fieldset", "data-kind": "decision" }, h("legend", {}, t("form.fork")),
        bind(s.decision, "options", t("form.options"), t("form.optionsPh")), bind(s.decision, "chose", t("form.chose"), t("form.chosePh")),
        bind(s.decision, "why", t("form.why"), t("form.whyPh")), bind(s.decision, "expect", t("form.expect"), t("form.expectPh")),
        seg(t("form.confidence"), "confidence", [["", t("common.skip")], ...M.CONFIDENCES.map((c) => [String(c), `${c}%`])], () => String(s.decision.confidence || ""), (v) => { s.decision.confidence = v ? Number(v) : null; }, t("form.confidenceHelp")), rev, opts, dateWrap));
    }
    if (s.kind === "belief") {
      const live = store.rules.filter((r) => r.status !== "retired" || r.id === s.belief.ruleId);
      const pick = h("select", { onchange: (e) => { s.belief.ruleId = e.target.value || null; markDirty(); } }, h("option", { value: "" }, t("form.belief.ruleNone")), live.map((r) => h("option", { value: r.id, selected: r.id === s.belief.ruleId }, r.text.slice(0, 80))));
      sectionHost.append(h("fieldset", { class: "fieldset", "data-kind": "belief" }, h("legend", {}, t("form.belief")),
        bind(s.belief, "before", t("form.belief.before"), t("form.belief.beforePh"), true), bind(s.belief, "after", t("form.belief.after"), t("form.belief.afterPh"), true), field(t("form.belief.rule"), pick, { optional: t("common.optional") }).el));
    }
    if (s.kind === "fight") {
      const how = h("div", {});
      const drawHow = () => how.replaceChildren(s.fight.resolved ? bind(s.fight, "howResolved", t("form.how"), t("form.howPh")) : "");
      sectionHost.append(h("fieldset", { class: "fieldset", "data-kind": "fight" }, h("legend", {}, t("form.conflict")),
        bind(s.fight, "about", t("form.about"), t("form.aboutPh")), bind(s.fight, "myPart", t("form.myPart"), t("form.myPartPh")),
        h("div", { class: "field check" }, h("label", {}, h("input", { type: "checkbox", checked: s.fight.resolved, onchange: (e) => { s.fight.resolved = e.target.checked; drawHow(); } }), " ", t("form.resolved"))), how));
      drawHow();
    }
    retellHost.replaceChildren();
    if (M.REFRAME_KINDS.includes(s.kind)) {
      const r = h("textarea", { rows: 3, maxlength: 1000, placeholder: t("form.retellPh"), oninput: (e) => { s.reframe = e.target.value; } });
      r.value = s.reframe || "";
      retellHost.append(field(t("form.retell"), r, { hint: t("form.retellHelp") }).el);
    }
    drawPc();
  }
  kindChanged();

  root.append(h("div", { class: "actions sticky" },
    h("a", { class: "btn ghost", href: editing ? `#/e/${params.id}` : s.parentId ? `#/e/${s.parentId}` : "#/" }, t("common.cancel")),
    h("button", { type: "submit", class: "btn primary" }, t("common.save"))));

  root.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (saving) return;
    const title = s.title.trim();
    if (!title) { titleErr.hidden = false; titleIn.setAttribute("aria-invalid", "true"); titleIn.focus(); titleIn.scrollIntoView({ block: "center" }); return; }
    saving = true;
    try {
      const raw = { ...s, title, tags: s.tags.map((x) => x.trim()).filter(Boolean) };
      if (s.kind === "decision") {
        const by = mode === "none" ? null : mode === "keep" ? s.decision.reviewBy : mode === "date" ? s.decision.reviewBy : addMonths(s.date, mode === "1m" ? 1 : mode === "3m" ? 3 : 12);
        raw.decision = { ...s.decision, reviewBy: by };
      } else delete raw.decision;
      if (s.kind !== "fight") delete raw.fight;
      if (s.kind !== "belief") delete raw.belief;
      if (editing) { raw.id = orig.id; raw.createdAt = orig.createdAt; }
      if (planned) { raw.parentId = s.parentId; raw.status = "planned"; }
      const before = snapshot();
      const entryId = editing ? orig.id : (raw.id = M.newId());
      const photoIds = await photoEd.commit(entryId); // photos first: a page never points at a picture that is not stored
      raw.photoIds = photoIds;
      let row;
      try { row = await saveEntry(raw); } catch (err) { await photoEd.rollback().catch(() => {}); throw err; }
      await photoEd.finish().catch(() => {});
      if (loose) await db.del("inbox", loose.id).catch(() => {}); // filed: the loose page and its raw photos are gone
      if (row.kind === "belief" && row.belief && row.belief.ruleId) { // the page that changed my mind retires its rule
        const rule = ruleById(row.belief.ruleId);
        if (rule && rule.status !== "retired") { await saveRule(RU.retire(rule, row.id, M.today())); toast(t("rules.retired")); }
      }
      if (query.get("rule") || query.get("from")) await db.setSetting("recallDay", M.today()); // answering "Still true?" counts as today's card
      dirty = false;
      if (prompt) await db.setSetting("promptDone", M.today());
      if (editing) { toast(t("form.revised")); goReplace(`#/e/${row.id}`); hookCheck(questId, row); }
      else if (row.status === "planned") goReplace(`#/e/${row.id}`);
      else { goReplace("#/"); reward(before, { newPage: true, honesty: ["oops", "setback"].includes(row.kind) && !!(row.review && row.review.lesson) }); hookCheck(questId, row); }
    } catch (err) { toast(M.storageErrorMessage(err)); }
    saving = false;
  });
  attachPicker(root);
  setTimeout(() => { titleIn.focus(); if (hookNeed) hookNeed.scrollIntoView({ block: "nearest" }); }, 0);
  return root;
}

function seg(label, name, opts, get, set, help, five) {
  const wrap = h("fieldset", { class: "seg" }, h("legend", {}, label));
  const o = h("div", { class: `opts${five ? " five" : ""}` });
  for (const [v, a, b] of opts) {
    o.append(h("label", {}, h("input", { type: "radio", name, value: v, checked: get() === v, onchange: () => set(v) }),
      h("span", {}, b ? [h("span", { class: "emoji", "aria-hidden": "true" }, a), " ", h("span", { class: "txt" }, b)] : a)));
  }
  wrap.append(o);
  if (help) wrap.append(h("p", { class: "hint" }, help));
  return wrap;
}
