// Kissa: the pieces of "Rules I live by" that other screens share: the one "Still true?" card on Today, the "Changed my mind" sheet,
// and the "Make it a rule" button. Rules are plain rows (model.normalizeRule); the schedule lives in recall.js and rules.js (pure).
import * as M from "../model.js";
import * as R from "../recall.js";
import * as RU from "../rules.js";
import * as db from "../db.js";
import { h, sheet, field } from "../ui.js";
import { t } from "../i18n.js";
import { rich } from "../richtext.js";
import { store, entryById, ruleById, saveRule, saveEntry, snapshot, reward, toast, fmtDate } from "../core.js";

/** Where "Changed my mind" writes the page: a rule it retires, or a solved mystery / moral it is about. */
export const beliefHref = (q) => `#/new?kind=belief&${new URLSearchParams(q)}`;

/** The one card for today (or null): what is due, unless a card was already dealt with today. */
export const todaysItem = (lastDay, now = M.today()) => R.pickToday({ rules: store.rules, entries: store.entries }, now, lastDay);

/** The sheet for a rule you no longer hold: write a "Changed my mind" page, or just retire it (optionally naming the page that changed it). */
export function retireSheet(rule, after = () => {}) {
  const pages = [...store.entries].filter((e) => !e.status || e.status === "happened").sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
  const pick = h("select", {}, h("option", { value: "" }, t("rules.noPage")), pages.map((e) => h("option", { value: e.id }, `${M.kindOf(e.kind).emoji} ${e.title}`)));
  sheet((close) => h("div", { class: "stack" }, h("h2", { class: "serif" }, t("rules.retireTitle")), h("p", { class: "quote", dir: "auto" }, rich(rule.text)), h("p", { class: "muted" }, t("rules.retireText")),
    h("div", { class: "actions" }, h("a", { class: "btn primary", href: beliefHref({ rule: rule.id }), onclick: () => { after(); close(); } }, t("rules.retireWrite"))),
    field(t("rules.retirePage"), pick).el,
    h("div", { class: "actions" }, h("button", { type: "button", class: "btn ghost", onclick: close }, t("common.cancel")),
      h("button", { type: "button", class: "btn", onclick: async () => {
        try { await saveRule(RU.retire(rule, pick.value, M.today())); toast(t("rules.retired")); close(); after(); } catch (err) { toast(M.storageErrorMessage(err)); }
      } }, t("rules.retireJust")))), { label: t("rules.retireTitle") });
}

/** "Make it a rule" for a page's moral (field "lesson") or reframe; once it is one, a link to the rules book instead. */
export function promoteButton(e, field, text) {
  const link = (r) => h("a", { class: "btn ghost sm", href: `#/rules?r=${encodeURIComponent(r.id)}` }, `🪶 ${t("rules.inRules")}`);
  const have = RU.promotedFrom(store.rules, e.id, field);
  if (have) return link(have);
  const btn = h("button", { type: "button", class: "btn sm", onclick: async () => {
    try {
      const r = await saveRule(RU.fromPage(e, field, text, M.today()));
      toast(t("rules.made"), { action: { label: t("rules.open"), fn: () => { location.hash = `#/rules?r=${encodeURIComponent(r.id)}`; } } });
      btn.replaceWith(link(r));
    } catch (err) { toast(M.storageErrorMessage(err)); }
  } }, `🪶 ${t("rules.make")}`);
  return btn;
}

/** The "Still true?" card. `item` is {type, id} from todaysItem; `done()` runs once it is answered or skipped (the card then goes). */
export function recallCard(item, done) {
  const now = M.today();
  const rule = item.type === "rule" ? ruleById(item.id) : null, e = item.type === "rule" ? null : entryById(item.id);
  if (!rule && !e) return null;
  const text = rule ? rule.text : item.type === "mystery" ? e.answer.text : e.review.lesson;
  const state = rule ? rule.recall : e.recall;
  const first = rule ? (rule.sources || []).map((s) => entryById(s.id)).find(Boolean) : e;
  const finish = async () => { try { await db.setSetting("recallDay", now); } catch { /* the card may come back once: harmless */ } done(); };
  const answer = async (how) => {
    try {
      const next = R.advance(state, how, now);
      if (rule) await saveRule({ ...rule, recall: next });
      else { const before = snapshot(); await saveEntry({ ...e, recall: next }); if (how === "yes") reward(before, { recall: true }); }
      toast(t("recall.back", { date: fmtDate(next.due) }));
      await finish();
    } catch (err) { toast(M.storageErrorMessage(err)); }
  };
  const changed = async () => {
    if (rule) { retireSheet(rule, finish); return; }
    try { await saveEntry({ ...e, recall: R.advance(state, "changed", now) }); await finish(); location.hash = beliefHref({ from: e.id, field: item.type === "mystery" ? "answer" : "lesson" }); } catch (err) { toast(M.storageErrorMessage(err)); }
  };
  return h("section", { class: "card recall-card", "data-type": item.type, "aria-labelledby": "recall-h" },
    h("p", { class: "eyebrow" }, t(`recall.${item.type}`)), h("h2", { id: "recall-h" }, t("recall.title")),
    h("p", { class: "lead quote", dir: "auto" }, rich(text)),
    first ? h("p", { class: "muted small" }, h("a", { href: `#/e/${encodeURIComponent(first.id)}`, dir: "auto" }, t("recall.from", { title: first.title }))) : null,
    h("div", { class: "row" },
      h("button", { type: "button", class: "btn primary", id: "recall-yes", onclick: () => answer("yes") }, t("recall.yes")),
      h("button", { type: "button", class: "btn", id: "recall-changed", onclick: changed }, t("recall.changed")),
      h("button", { type: "button", class: "btn", id: "recall-unsure", onclick: () => answer("unsure") }, t("recall.unsure")),
      h("button", { type: "button", class: "btn ghost", id: "recall-skip", onclick: finish }, t("recall.skip"))));
}
