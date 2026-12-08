// "Ask the narrator": a sheet of six questions, answered in the narrator's voice from js/insights.js (on this device, no network).
// Every user word (names, titles, morals) goes in as text only.
import * as M from "../model.js";
import * as I from "../insights.js";
import { h, sheet } from "../ui.js";
import { t, dateLocale } from "../i18n.js";
import { store } from "../core.js";

// What is missing, in the words of each question (not a generic page count).
const NEED = {
  recurring: (n) => t("ask.need", { n }), bestCompany: (n) => t("ask.needFelt", { n }), happiest: (n) => t("ask.needFelt", { n }),
  forks: () => t("ask.needFork"), fights: () => t("ask.needFight"), lessons: () => t("ask.needMoral"),
};
/** The kind "Write about this" opens with: the one that unlocks the answer, else the Fourth wall. */
export const WRITE_KIND = { forks: "decision", fights: "fight" };
const pagesOf = (n) => t("ask.pages", { n });
const weekday = (wd) => new Date(Date.UTC(2023, 0, 1 + wd, 12)).toLocaleDateString(dateLocale(), { weekday: "long", timeZone: "UTC" }); // 2023-01-01 was a Sunday
// The mood as the nearest feeling word with its face (no signed numbers: they scramble inside right-to-left sentences).
const moodOf = (avg) => { const f = M.FEELS.reduce((a, x) => (Math.abs(x.value - avg) < Math.abs(a.value - avg) ? x : a)); return `${f.emoji} ${f.label}`; };
const line = (text) => h("li", {}, h("p", { class: "narrator" }, text));
const list = (rows) => h("ul", { class: "ask-items" }, rows);

/** The answer's body: an intro line and the items, all narrator prose. */
export function answerBody(a) {
  if (!a.ready) return [h("p", { class: "narrator ask-need" }, NEED[a.id](a.need))];
  const intro = (key, vars) => h("p", { class: "narrator" }, t(key, vars));
  const none = (key) => h("p", { class: "narrator" }, t(key));
  switch (a.id) {
    case "recurring":
      return [intro("ask.rc.intro"), a.items.length ? list(a.items.map((i) => line(i.type === "cast" ? t("ask.rc.cast", { name: i.name, pages: pagesOf(i.count) })
        : i.type === "kind" ? t("ask.rc.kind", { kind: M.kindOf(i.key).label, pages: pagesOf(i.count) }) : t("ask.rc.word", { word: i.key, pages: pagesOf(i.count) })))) : none("ask.rc.none")];
    case "bestCompany":
      return [intro("ask.bc.intro"), a.items.length ? list(a.items.map((i) => line(t("ask.bc.row", { name: i.name, avg: moodOf(i.avg), pages: pagesOf(i.count) })))) : none("ask.bc.none")];
    case "fights":
      return [intro("ask.fi.intro", { n: a.total, resolved: a.resolved }), a.items.length ? list(a.items.map((i) => line(i.type === "cast"
        ? t("ask.fi.cast", { name: i.name, pages: pagesOf(i.count), resolved: i.resolved }) : t("ask.fi.word", { word: i.key, pages: pagesOf(i.count) })))) : none("ask.fi.none")];
    case "forks":
      return [intro("ask.fk.intro", { n: a.total }), a.total < 5 ? h("p", { class: "muted small" }, t("ask.fk.few")) : null, list(a.items.map((i) => line(i.type === "result" ? t("ask.fk.result", { result: M.RESULTS.find((r) => r.id === i.key).label, pages: pagesOf(i.count) })
        : i.type === "again" ? t("ask.fk.again", { answer: t(`review.again.${i.key}`), pages: pagesOf(i.count) })
        : t(i.type === "best" ? "ask.fk.best" : "ask.fk.worst", { road: t(`ask.road.${i.key}`) }))))];
    case "happiest": {
      const rows = [];
      const pairs = [["weekday", "day", "ask.hp.day", "ask.hp.dayLow", (k) => weekday(Number(k))], ["kind", "kind", "ask.hp.kind", "ask.hp.kindLow", (k) => M.kindOf(k).label]];
      for (const [type, slot, hi, lo, label] of pairs) {
        const of = a.items.filter((i) => i.type === type);
        if (!of.length) continue;
        const best = of[0], worst = of[of.length - 1];
        rows.push(line(t(hi, { [slot]: label(best.key), avg: moodOf(best.avg) })));
        if (worst.avg < best.avg) rows.push(line(t(lo, { [slot]: label(worst.key), avg: moodOf(worst.avg) })));
      }
      return [intro("ask.hp.intro"), list(rows)];
    }
    default: // lessons
      return [intro("ask.ls.intro"), list(a.items.map((i) => h("li", {}, h("a", { class: "ask-link", href: `#/e/${i.id}` },
        h("span", { class: "narrator" }, t(i.type === "moral" ? "ask.ls.moral" : "ask.ls.mystery", { title: i.title, text: i.text }))))))];
  }
}

/** Open the sheet. `today` is injectable for tests; the app passes today's date. */
export function openAsk(today = M.today()) {
  const answers = I.ask(store.entries, store.cast, today);
  const s = sheet((close) => {
    const view = h("div", { class: "stack ask" });
    const heading = (text) => h("h2", { class: "serif", tabindex: "-1" }, text);
    const showList = (focus) => {
      const hd = heading(t("ask.title"));
      view.replaceChildren(hd, h("p", { class: "muted" }, t("ask.intro")),
        h("ul", { class: "ask-list" }, answers.map((a) => h("li", {}, h("button", { type: "button", class: "btn block ask-q", "data-ask": a.id, onclick: () => showAnswer(a) }, t(`ask.q.${a.id}`))))),
        h("button", { type: "button", class: "btn ghost block", onclick: close }, t("common.close")));
      if (focus) hd.focus({ preventScroll: true });
    };
    const showAnswer = (a) => {
      const hd = heading(t(`ask.q.${a.id}`));
      view.replaceChildren(hd, h("div", { class: "ask-answer", "data-ask": a.id, "data-ready": a.ready ? "true" : "false" }, answerBody(a)),
        h("a", { class: "btn primary block", href: `#/new?kind=${a.ready ? "meta" : WRITE_KIND[a.id] || "meta"}&ask=${a.id}` }, t("ask.write")),
        h("button", { type: "button", class: "btn ghost block", onclick: () => showList(true) }, t("ask.back")));
      hd.focus({ preventScroll: true });
    };
    showList(false);
    return view;
  }, { label: t("ask.title") });
  return s;
}

/** The button that opens the sheet (Today under "Previously on", and You). */
export function askButton({ light = false } = {}) {
  return h("button", { type: "button", class: `btn block ask-open${light ? " ghost" : ""}`, onclick: () => openAsk() }, h("span", { "aria-hidden": "true" }, "🪶 "), t("ask.open"));
}
