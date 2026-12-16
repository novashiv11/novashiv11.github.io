// Kissa: "Rules I live by" (#/rules) and "How sure was I?" (#/calibration). Rules are the user's own words; pages they came from are shown
// with the same rows and backlinks as everywhere else (linkui.js). Texts are set with textContent only.
import * as M from "../model.js";
import * as RU from "../rules.js";
import { calibrate } from "../calibrate.js";
import { h, sheet, field } from "../ui.js";
import { t } from "../i18n.js";
import { rich } from "../richtext.js";
import { attachPicker } from "../picker.js";
import { pageRow } from "../linkui.js";
import { graph } from "../knowledge.js";
import { store, entryById, saveRule, delRule, toast, confirmSheet, fmtDate } from "../core.js";
import { retireSheet } from "./rulekit.js";

const back = (href, label) => h("a", { class: "btn ghost sm", href }, h("span", { class: "dir-icon" }, "‹"), " ", label);
const sources = (r) => [...new Set((r.sources || []).map((s) => s.id))].map(entryById).filter(Boolean);

/** Add / edit sheet: one textarea. `after` runs once saved. */
function editSheet(rule, after) {
  const ta = h("textarea", { rows: 3, maxlength: M.LIMITS.rule, placeholder: t("rules.textPh"), id: "rule-text" }); ta.value = rule ? rule.text : "";
  const err = h("p", { class: "error", role: "alert", hidden: true }, t("rules.error"));
  const title = rule ? t("rules.editTitle") : t("rules.addTitle");
  const s = sheet((close) => h("form", { class: "stack", novalidate: true, onsubmit: async (ev) => {
    ev.preventDefault();
    if (!ta.value.trim()) { err.hidden = false; ta.focus(); return; }
    try { await saveRule(rule ? { ...rule, text: ta.value } : RU.handWritten(ta.value, M.today())); toast(t("rules.saved")); close(); after(); } catch (e) { toast(M.storageErrorMessage(e)); }
  } }, h("h2", { class: "serif" }, title), field(t("rules.text"), ta).el, err,
    h("div", { class: "actions" }, h("button", { type: "button", class: "btn ghost", onclick: close }, t("common.cancel")), h("button", { type: "submit", class: "btn primary" }, t("common.save")))), { label: title });
  attachPicker(s.dlg); setTimeout(() => ta.focus(), 0);
}

/** Merge sheet: pick the other rule, word the merged one; both rules' source pages are kept. */
function mergeSheet(rule, others, after) {
  let other = others[0];
  const ta = h("textarea", { rows: 3, maxlength: M.LIMITS.rule, id: "merge-text" }); ta.value = rule.text;
  sheet((close) => h("form", { class: "stack", onsubmit: async (ev) => {
    ev.preventDefault();
    if (!ta.value.trim()) { ta.focus(); return; }
    try { await saveRule(RU.merge(rule, other, ta.value)); await delRule(other.id); toast(t("rules.merged")); close(); after(); } catch (e) { toast(M.storageErrorMessage(e)); }
  } }, h("h2", { class: "serif" }, t("rules.mergeTitle")), h("p", { class: "muted" }, t("rules.mergeHelp")),
    h("fieldset", { class: "stack merge-pick" }, h("legend", { class: "eyebrow" }, t("rules.mergeWith")), others.map((o, i) => h("label", { class: "pick-row" },
      h("input", { type: "radio", name: "merge-with", value: o.id, checked: i === 0, onchange: () => { other = o; } }), h("span", { dir: "auto" }, o.text)))),
    field(t("rules.mergeText"), ta).el,
    h("div", { class: "actions" }, h("button", { type: "button", class: "btn ghost", onclick: close }, t("common.cancel")), h("button", { type: "submit", class: "btn primary" }, t("rules.mergeGo")))), { label: t("rules.mergeTitle") });
}

function ruleCard(r, live, redraw) {
  const from = sources(r), g = graph(), seen = new Set(from.map((e) => e.id)), also = [];
  for (const e of from) for (const b of g.backlinks.get(e.id) || []) { const o = entryById(b.fromId); if (o && !seen.has(o.id)) { seen.add(o.id); also.push([o, b.snippet]); } }
  const changer = r.changedBy ? entryById(r.changedBy) : null;
  const card = h("li", { class: `card rule${live ? "" : " retired"}`, id: `rule-${r.id}`, "data-rule": r.id, tabindex: "-1" },
    h("p", { class: "lead quote", dir: "auto" }, rich(r.text)),
    live ? (r.recall ? h("p", { class: "muted small" }, t("rules.next", { date: fmtDate(r.recall.due) })) : null) : h("p", { class: "muted small" }, t("rules.retiredOn", { date: fmtDate(r.retiredAt) })),
    !live && changer ? h("div", { class: "stack" }, h("p", { class: "eyebrow" }, t("rules.changedBy")), h("ul", { class: "mention-list" }, pageRow(changer, ""))) : null,
    h("div", { class: "stack" }, h("p", { class: "eyebrow" }, t("rules.from")), from.length ? h("ul", { class: "mention-list" }, from.map((e) => pageRow(e, ""))) : h("p", { class: "muted small" }, t("rules.byHand"))),
    live && also.length ? h("div", { class: "stack" }, h("p", { class: "eyebrow" }, t("rules.also")), h("ul", { class: "mention-list" }, also.slice(0, 3).map(([e, s]) => pageRow(e, s)))) : null);
  if (live) {
    const others = store.rules.filter((o) => o.status !== "retired" && o.id !== r.id);
    card.append(h("div", { class: "actions wrap" },
      h("button", { type: "button", class: "btn sm", onclick: () => editSheet(r, redraw) }, t("rules.edit")),
      others.length ? h("button", { type: "button", class: "btn sm", onclick: () => mergeSheet(r, others, redraw) }, t("rules.merge")) : null,
      h("button", { type: "button", class: "btn sm", onclick: () => retireSheet(r, redraw) }, t("rules.retire")),
      h("button", { type: "button", class: "btn ghost sm", onclick: async () => {
        if (!(await confirmSheet({ title: t("rules.deleteTitle"), text: t("rules.deleteText"), ok: t("rules.deleteOk"), danger: true }))) return;
        try { await delRule(r.id); toast(t("rules.deleted")); redraw(); } catch (e) { toast(M.storageErrorMessage(e)); }
      } }, t("rules.delete"))));
  }
  return card;
}

export default async function rules({ query }) {
  const focus = query && query.get("r");
  const host = h("div", { class: "stack" });
  const draw = () => {
    const { live, gone } = RU.split(store.rules);
    host.replaceChildren(
      h("div", { class: "actions" }, h("button", { type: "button", class: "btn primary", id: "rule-add", onclick: () => editSheet(null, draw) }, `+ ${t("rules.add")}`), h("a", { class: "btn", href: "#/calibration" }, t("cal.title"))),
      live.length ? h("ul", { class: "rule-list" }, live.map((r) => ruleCard(r, true, draw))) : h("div", { class: "empty card" }, h("p", { class: "muted" }, t("rules.empty"))),
      gone.length ? h("section", { class: "stack outgrew", "aria-labelledby": "outgrew-h" }, h("h2", { class: "section-title", id: "outgrew-h" }, t("rules.outgrew")), h("p", { class: "muted small" }, t("rules.outgrewSub")),
        h("ul", { class: "rule-list" }, gone.map((r) => ruleCard(r, false, draw)))) : null);
    const el = focus && host.querySelector(`[data-rule="${CSS.escape(focus)}"]`);
    if (el) { el.dataset.focus = "true"; setTimeout(() => { el.scrollIntoView({ block: "center" }); el.focus({ preventScroll: true }); }, 0); }
  };
  draw();
  return h("div", { class: "stack" }, back("#/you", t("nav.you")), h("header", { class: "page-head" }, h("h1", {}, t("rules.title")), h("p", { class: "plain" }, t("rules.sub"))), host);
}

const num = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** "How sure was I?": for each confidence level, how often the fork turned out as expected. A bar list with a sentence for every row. */
export async function calibration() {
  const c = calibrate(store.entries), root = h("div", { class: "stack" });
  root.append(back("#/rules", t("rules.title")), h("header", { class: "page-head" }, h("h1", {}, t("cal.title")), h("p", { class: "plain" }, t("cal.sub"))));
  if (!c.answered) {
    root.append(h("div", { class: "empty card" }, h("p", { class: "muted" }, t("cal.empty")), h("a", { class: "btn primary", href: "#/new?kind=decision" }, t("nav.write"))));
    return root;
  }
  root.append(h("section", { class: "card stack", "aria-label": t("cal.chart") },
    h("ul", { class: "bars cal-bars", "aria-hidden": "true" }, c.buckets.map((b) => h("li", { class: "bar cal", vars: { "--v": b.rate.toFixed(2), "--t": (b.confidence / 100).toFixed(2) } },
      h("span", { class: "label" }, `${b.confidence}%`), h("span", { class: "track" }, h("span", { class: "fill" })), h("span", { class: "value" }, `${Math.round(b.rate * 100)}%`)))),
    h("ul", { class: "cal-lines" }, c.buckets.map((b) => h("li", {}, t("cal.line", { conf: b.confidence, right: num(b.right), n: b.n })))),
    h("p", { class: "muted small" }, t("cal.partly")), c.tone ? h("p", { class: "narrator" }, t(`cal.${c.tone}`)) : null));
  return root;
}
