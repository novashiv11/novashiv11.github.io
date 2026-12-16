import * as M from "../model.js";
import * as db from "../db.js";
import { traitsFor } from "../paths.js";
import { narrate, narratorReply } from "../narrator.js";
import { h, field } from "../ui.js";
import { gloss } from "../term.js";
import { t } from "../i18n.js";
import { tree, plannedBlock, epilogueChip } from "./paths.js";
import { changeRoad } from "./paths.js";
import { attachPicker } from "../picker.js";
import { rich, themeChip } from "../richtext.js";
import { mentionedIn, relatedBlock } from "../linkui.js";
import { photoUrl } from "../photoview.js";
import { promoteButton } from "./rulekit.js";
import { voiceBlock } from "./voicebox.js";
import { store, nav, ruleById, trackDirty, hookBanner, hookCheck, goReplace, entryById, castById, saveEntry, snapshot, reward, toast, confirmSheet, feelEl, fmtDate, pageNo, putLocal } from "../core.js";

const kv = (label, v) => (v ? h("div", {}, h("dt", {}, label), h("dd", { dir: "auto" }, rich(v))) : null); // user text keeps its own direction (English in Arabic UI)
const block = (label, v) => (v ? h("section", { class: "card flat" }, h("p", { class: "eyebrow" }, label), h("p", { class: "prose" }, rich(v))) : null);

export async function view({ params }) {
  const e = entryById(params.id);
  if (!e) return null;
  const k = M.kindOf(e.kind), d = M.today();
  const root = h("div", { class: "stack" });
  root.append(h("a", { class: "btn ghost sm", href: "#/story", onclick: (ev) => { if (nav.n > 1) { ev.preventDefault(); history.back(); } } }, h("span", { class: "dir-icon" }, "‹"), " ", t("page.backBtn")));
  root.append(h("header", { class: "detail-head", "data-kind": e.kind },
    h("p", { class: "eyebrow" }, e.status === "planned" || e.status === "skipped" ? t("page.planned") : t("page.no", { n: pageNo(e) }), " · ", fmtDate(e.date)),
    h("div", { class: "row" }, h("span", { class: "badge", "data-kind": e.kind }, `${k.emoji} ${k.label}`), e.size === "major" ? h("span", { class: "badge major" }, t("common.major")) : null,
      feelEl(e.feel, true), e.area ? h("span", { class: "badge" }, (() => { const a = M.AREAS.find((x) => x.id === e.area); return `${a.emoji} ${a.label}`; })()) : null),
    h("h1", {}, e.title), h("p", { class: "narrator lg" }, narrate(e, store.cast))));
  if (e.status === "planned" || e.status === "skipped") root.append(e.status === "planned" ? plannedBlock(e) : h("p", { class: "road-note" }, t("road.skipped")));
  const cast = e.castIds.map(castById).filter(Boolean);
  if (cast.length) root.append(h("div", { class: "chips" }, cast.map((c) => h("a", { class: "chip", href: `#/cast/${c.id}` }, c.name))));
  if (e.photoIds && e.photoIds.length) root.append(await gallery(e));
  if (e.body) root.append(h("div", { class: "prose dropcap card flat" }, e.body.split(/\n+/).map((p) => h("p", {}, rich(p)))));
  if (e.kind === "meta") root.append(h("section", { class: "card recap" }, h("p", { class: "eyebrow" }, t("page.narratorSays")), h("p", { class: "narrator" }, narratorReply(store.entries, store.cast, d))));
  if (e.pros.length || e.cons.length) root.append(h("div", { class: "proscons" },
    h("section", { class: "pros" }, h("h3", {}, t("form.pros")), h("ul", {}, e.pros.map((x) => h("li", {}, rich(x))))),
    h("section", { class: "cons" }, h("h3", {}, t("form.cons")), h("ul", {}, e.cons.map((x) => h("li", {}, rich(x)))))));
  if (e.decision && (e.decision.options || e.decision.chose || e.decision.why || e.decision.expect || e.decision.confidence || e.decision.reviewBy)) {
    root.append(h("section", { class: "card flat" }, h("h2", { class: "section-title" }, t("form.fork")), gloss("fork"), h("dl", { class: "kv" },
      kv(t("form.options"), e.decision.options), kv(t("form.chose"), e.decision.chose), kv(t("form.why"), e.decision.why), kv(t("form.expect"), e.decision.expect),
      kv(t("page.confidence"), e.decision.confidence ? `${e.decision.confidence}%` : ""), kv(t("page.askOn"), e.decision.reviewBy && !e.review ? fmtDate(e.decision.reviewBy) : ""))));
  }
  if (e.fight) root.append(h("section", { class: "card flat" }, h("h2", { class: "section-title" }, t("form.conflict")), h("dl", { class: "kv" },
    kv(t("form.about"), e.fight.about), kv(t("form.myPart"), e.fight.myPart), kv(t("page.status"), e.fight.resolved ? t("page.resolved") : t("page.unresolved")), kv(t("form.how"), e.fight.howResolved))));
  if (e.belief && (e.belief.before || e.belief.after || e.belief.ruleId)) {
    const rule = ruleById(e.belief.ruleId);
    root.append(h("section", { class: "card flat", "data-kind": "belief" }, h("h2", { class: "section-title" }, t("form.belief")), h("dl", { class: "kv" },
      kv(t("page.belief.before"), e.belief.before), kv(t("page.belief.after"), e.belief.after),
      rule ? h("div", {}, h("dt", {}, t("page.belief.rule")), h("dd", {}, h("a", { href: `#/rules?r=${encodeURIComponent(rule.id)}`, dir: "auto" }, rule.text))) : null)));
  }
  if (e.reframe) root.append(block(t("form.retell"), e.reframe), h("div", { class: "actions" }, promoteButton(e, "reframe", e.reframe)));
  if (e.review) {
    const r = M.RESULTS.find((x) => x.id === e.review.result);
    root.append(h("section", { class: "card flat", "data-result": e.review.result }, h("p", { class: "eyebrow" }, t("page.epilogue")), h("p", { class: "row" }, h("span", { class: "badge", "data-result": e.review.result }, `${r.emoji} ${r.label}`)),
      e.review.what ? h("p", { class: "prose" }, rich(e.review.what)) : null, e.review.lesson ? h("p", { class: "quote" }, h("span", { class: "eyebrow" }, `${t("page.moral")} `), rich(e.review.lesson)) : null,
      e.review.again ? h("p", { class: "muted small" }, `${t("review.again")} ${t(`review.again.${e.review.again}`)}`) : null,
      e.review.turned ? h("p", { class: "muted small" }, `${t("review.turned")} ${t(`review.turned.${e.review.turned}`)}`) : null,
      e.review.lesson ? h("div", { class: "actions" }, promoteButton(e, "lesson", e.review.lesson)) : null, epilogueChip(e.review.result, !!e.review.lesson)));
  }
  const mine = store.rules.filter((r) => (r.sources || []).some((x) => x.id === e.id));
  if (mine.length) root.append(h("section", { class: "card flat" }, h("p", { class: "eyebrow" }, t("rules.fromThis")), h("ul", { class: "rule-links" }, mine.map((r) => h("li", {}, h("a", { href: `#/rules?r=${encodeURIComponent(r.id)}`, dir: "auto" }, r.text, r.status === "retired" ? ` · ${t("rules.outgrew")}` : ""))))));
  if (e.answer) root.append(h("section", { class: "answer card flat" }, h("p", { class: "eyebrow" }, t("page.answer")), h("p", { class: "text prose" }, rich(e.answer.text))));
  if (e.tags.length) root.append(h("p", { class: "tags small" }, e.tags.map((x) => themeChip(x))));
  const treeEl = tree(e);
  if (treeEl) root.append(treeEl);
  root.append(mentionedIn(e.id), relatedBlock(e));
  if (e.status !== "planned" && e.status !== "skipped") { // filled in after the page is on screen, so it never delays the photos
    const slot = h("div", { class: "voice-slot" });
    voiceBlock(e).then((el) => { if (el) slot.replaceWith(el); }).catch(() => {});
    root.append(slot);
  }
  const fork = e.kind === "decision", played = !!(e.paths && e.paths.chosenId);
  const acts = h("div", { class: "actions" }, e.status === "skipped" || (e.status === "planned" && e.parentId) ? null : h("a", { class: `wide ${fork && !played && !e.review ? "btn primary" : "btn"}`, href: `#/e/${e.id}/paths` }, played ? t("road.see") : fork ? t("road.play") : t("road.next")),
    fork && played ? h("button", { type: "button", class: "btn ghost sm wide", onclick: () => changeRoad(e) }, t("road.change")) : null, h("a", { class: "btn", href: `#/e/${e.id}/edit` }, t("page.revise")));
  if (e.kind === "question") acts.append(h("a", { class: "btn primary", href: `#/e/${e.id}/answer` }, e.answer ? t("page.reanswer") : t("page.solve")));
  else acts.append(h("a", { class: e.review || (fork && !played) ? "btn" : "btn primary", href: `#/e/${e.id}/review` }, e.review ? t("page.reviewAgain") : t("page.howDid")));
  acts.append(h("button", { type: "button", class: "btn danger ghost", onclick: async () => {
    if (!(await confirmSheet({ title: t("page.tear"), text: t("page.tearText"), ok: t("page.tearOk"), danger: true }))) return;
    try { await db.del("entries", e.id); store.entries = store.entries.filter((x) => x.id !== e.id); toast(t("page.torn")); location.hash = "#/story"; } catch (err) { toast(M.storageErrorMessage(err)); }
  } }, t("page.tear")));
  root.append(acts);
  return root;
}

export async function review({ params, query }) {
  const e = entryById(params.id);
  if (!e) return null;
  const s = { result: e.review ? e.review.result : "as-expected", what: e.review ? e.review.what : "", lesson: e.review ? e.review.lesson : "", again: e.review ? e.review.again : null, turned: e.review ? e.review.turned || null : null };
  const root = h("form", { class: "stack", novalidate: true },
    h("header", { class: "page-head" }, h("h1", {}, t("review.title")), h("p", { class: "narrator" }, e.title)), hookBanner(query && query.get("quest")));
  const res = h("fieldset", { class: "seg" }, h("legend", {}, t("review.result")), h("div", { class: "opts" }, M.RESULTS.map((r) =>
    h("label", {}, h("input", { type: "radio", name: "result", value: r.id, checked: s.result === r.id, onchange: () => { s.result = r.id; } }), h("span", { "data-result": r.id }, h("span", { class: "emoji", "aria-hidden": "true" }, r.emoji), " ", h("span", { class: "txt" }, r.label))))));
  const what = h("textarea", { rows: 4, maxlength: 4000, placeholder: t("review.whatPh"), oninput: (ev) => { s.what = ev.target.value; } }); what.value = s.what;
  const lesson = h("textarea", { rows: 3, maxlength: 4000, id: "moral", placeholder: t("review.moralPh"), oninput: (ev) => { s.lesson = ev.target.value; } }); lesson.value = s.lesson;
  const again = h("fieldset", { class: "seg" }, h("legend", {}, t("review.again")), h("div", { class: "opts" }, ["yes", "maybe", "no"].map((v) =>
    h("label", {}, h("input", { type: "radio", name: "again", value: v, checked: s.again === v, onchange: () => { s.again = v; } }), h("span", {}, t(`review.again.${v}`))))));
  const turned = e.kind === "decision" ? h("fieldset", { class: "seg" }, h("legend", {}, t("review.turned")), h("div", { class: "opts" }, ["yes", "partly", "no"].map((v) =>
    h("label", {}, h("input", { type: "radio", name: "turned", value: v, checked: s.turned === v, onchange: () => { s.turned = v; } }), h("span", {}, t(`review.turned.${v}`)))))) : null;
  const chipHost = h("div", { class: "ending-host", "aria-live": "polite" });
  const drawChip = () => chipHost.replaceChildren(epilogueChip(s.result, !!s.lesson.trim()));
  root.addEventListener("input", drawChip); root.addEventListener("change", drawChip); drawChip();
  root.append(res, field(t("review.what"), what).el, field(t("review.moral"), lesson).el, chipHost, again, turned,
    h("div", { class: "actions sticky" }, h("a", { class: "btn ghost", href: `#/e/${e.id}` }, t("common.cancel")), h("button", { type: "submit", class: "btn primary" }, t("common.save"))));
  attachPicker(root);
  let saving = false;
  const dirt = trackDirty(root);
  root.addEventListener("submit", async (ev) => {
    ev.preventDefault(); if (saving) return; saving = true;
    try {
      const before = snapshot();
      const review = { ...s, at: e.review && (e.review.lesson || !s.lesson) ? e.review.at : new Date().toISOString() }; // adding a lesson later counts as a fresh review
      const row = await saveEntry({ ...e, review, traits: traitsFor({ ...e, review }) });
      reward(before, { honesty: ["oops", "setback"].includes(row.kind) && !!s.lesson });
      dirt.clear();
      goReplace(`#/e/${row.id}`); hookCheck(query && query.get("quest"), row);
    } catch (err) { toast(M.storageErrorMessage(err)); }
    saving = false;
  });
  if (location.hash.includes("moral")) setTimeout(() => lesson.focus(), 0);
  return root;
}

export async function answer({ params, query }) {
  const e = entryById(params.id);
  if (!e) return null;
  const ta = h("textarea", { rows: 6, maxlength: 10000, placeholder: t("answer.ph") }); ta.value = e.answer ? e.answer.text : "";
  const err = h("p", { class: "error", role: "alert", hidden: true }, t("answer.error"));
  const root = h("form", { class: "stack", novalidate: true },
    h("header", { class: "page-head" }, h("h1", {}, t("answer.title")), h("p", { class: "narrator" }, e.title)), hookBanner(query && query.get("quest")),
    field(t("answer.label"), ta).el, err,
    h("div", { class: "actions sticky" }, h("a", { class: "btn ghost", href: `#/e/${e.id}` }, t("common.cancel")), h("button", { type: "submit", class: "btn primary" }, t("common.save"))));
  attachPicker(root);
  let saving = false;
  const dirt = trackDirty(root);
  root.addEventListener("submit", async (ev) => {
    ev.preventDefault(); if (saving) return;
    if (!ta.value.trim()) { err.hidden = false; ta.focus(); return; }
    saving = true;
    try {
      const before = snapshot();
      const row = await saveEntry({ ...e, answer: { text: ta.value, at: e.answer ? e.answer.at : new Date().toISOString() } });
      reward(before); dirt.clear(); goReplace(`#/e/${row.id}`); hookCheck(query && query.get("quest"), row);
    } catch (x) { toast(M.storageErrorMessage(x)); }
    saving = false;
  });
  setTimeout(() => ta.focus(), 0);
  return root;
}

/** The page's photos as a small grid; a tap opens the full-screen viewer. Pictures load after the page is on screen. */
async function gallery(e) {
  const rows = await db.photosOf(e);
  const grid = h("ul", { class: "gallery", "data-count": String(rows.length) });
  rows.forEach((r, i) => {
    const img = h("img", { class: "photo-thumb", alt: t("photo.alt", { title: e.title, n: i + 1 }), decoding: "async" });
    photoUrl(r.id, "thumb").then((u) => { if (u && img.isConnected) img.src = u; }).catch(() => {});
    grid.append(h("li", {}, h("button", { type: "button", class: "photo-open", "aria-label": t("photo.open", { n: i + 1, total: rows.length }), onclick: async () => { const v = await import("./viewer.js"); v.openViewer({ ids: rows.map((x) => x.id), start: i, title: e.title }); } }, img),
      r.caption ? h("p", { class: "photo-caption small muted" }, r.caption) : null));
  });
  return h("section", { class: "photos-block", "aria-label": t("photo.title") }, grid);
}
