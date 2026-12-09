import * as M from "../model.js";
import * as G from "../game.js";
import * as db from "../db.js";
import { previouslyOn, nextTime, narrate } from "../narrator.js";
import { h, svg, sheet } from "../ui.js";
import { t } from "../i18n.js";
import { term } from "../term.js";
import { flyToCover, inkRise, tick, play, reduced } from "../motion.js";
import { dueRoads, roadLabel } from "./paths.js";
import { askButton, openAsk } from "./ask.js";
import * as I from "../insights.js";
import { install, pageCount, happened, store, saveEntry, snapshot, reward, toast, kindPicker, fmtDate, fmtShort, addMonths, monthsAgo, entryRow, entryById } from "../core.js";

export function coverSvg(c) {
  const r = M.seededRandom(`cover-draw:${c.seed}`);
  const [paper, accent, ink] = c.palette;
  const g = svg("g", {});
  const count = 6 + Math.round(c.density * 30);
  const motifs = c.motifs.length ? c.motifs : [{ kind: "note", weight: 1 }];
  for (let i = 0; i < count; i++) {
    let pick = r() * motifs.reduce((s, m) => s + m.weight, 0), m = motifs[0];
    for (const x of motifs) { pick -= x.weight; if (pick <= 0) { m = x; break; } }
    const x = 70 + r() * 190, y = 50 + r() * 190, s = 8 + r() * 22, op = 0.25 + r() * 0.4;
    const common = { fill: "none", stroke: accent, "stroke-width": 2, "stroke-linecap": "round", opacity: op.toFixed(2) };
    const group = (M.kindOf(m.kind) || {}).group;
    if (m.kind === "question" || m.kind === "curiosity") g.append(svg("circle", { ...common, cx: x, cy: y, r: s / 2 }));
    else if (m.kind === "decision") g.append(svg("path", { ...common, d: `M${x} ${y + s} V${y} M${x} ${y} l${-s / 2} ${-s / 2} M${x} ${y} l${s / 2} ${-s / 2}` }));
    else if (group === "mind") g.append(svg("path", { ...common, d: `M${x} ${y} q${s / 2} ${-s} ${s} 0 t${s} 0` }));
    else g.append(svg("path", { ...common, d: `M${x} ${y} l${s} ${s / 3}` }));
  }
  // Cloth-bound book: deep cloth from the user's ink hue, motifs + foil in their accent and gold.
  const foil = "#e9c77b";
  return svg("svg", { class: "cover", viewBox: "0 0 300 400", role: "img", "aria-label": `${c.title}. ${c.subtitle}` },
    svg("rect", { x: 0, y: 0, width: 300, height: 400, rx: 12, fill: ink }),
    svg("rect", { x: 0, y: 0, width: 26, height: 400, rx: 12, fill: "#000", opacity: 0.28 }),
    svg("rect", { x: 26, y: 0, width: 2, height: 400, fill: "#fff", opacity: 0.08 }),
    svg("rect", { x: 44, y: 18, width: 238, height: 364, rx: 6, fill: "none", stroke: foil, "stroke-width": 1.2, opacity: 0.7 }),
    g,
    svg("text", { x: 163, y: 292, "text-anchor": "middle", "font-size": 12, "letter-spacing": 5, fill: foil, opacity: 0.85 }, "KISSA"),
    svg("text", { x: 163, y: 326, "text-anchor": "middle", "font-size": 21, "font-family": "Georgia, serif", fill: foil }, c.title),
    svg("text", { x: 163, y: 352, "text-anchor": "middle", "font-size": 11.5, fill: paper, opacity: 0.75 }, c.subtitle));
}

const standalone = () => { try { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; } catch { return false; } };
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
/** "Keep Kissa on your home screen": after 3 pages, never when already installed, dismissible forever. Chrome uses the saved install prompt; iOS gets the Share steps. */
function homeCard() {
  const host = h("div", { class: "home-card-host" });
  const draw = () => {
    if (standalone()) { host.replaceChildren(); return; }
    const ios = isIos() && !install.evt;
    if (!install.evt && !ios) { host.replaceChildren(); return; }
    host.replaceChildren(h("section", { class: "card stack home-card", id: "home-card" }, h("h2", { class: "section-title" }, t("home.title")), h("p", { class: "muted" }, ios ? t("home.ios") : t("home.text")),
      h("div", { class: "actions" }, h("button", { type: "button", class: "btn ghost", id: "home-no", onclick: async () => { host.replaceChildren(); try { await db.setSetting("installDismissed", true); } catch { /* ignore */ } } }, t("home.no")),
        ios ? null : h("button", { type: "button", class: "btn primary", id: "home-add", onclick: async () => { const e = install.evt; if (!e) return; try { await e.prompt(); await e.userChoice; } catch { /* ignore */ } install.evt = null; draw(); } }, t("home.add")))));
  };
  draw();
  const again = () => { if (host.isConnected) draw(); else window.removeEventListener("kissa-install", again); };
  window.addEventListener("kissa-install", again);
  return host;
}

export default async function today({ query } = {}) {
  const d = M.today(), { entries, cast } = store;
  const root = h("div", { class: "stack" });
  const first = entries.length === 0;
  const installDismissed = await db.getSetting("installDismissed", false);
  if (query && query.get("ask") === "1" && !first) setTimeout(() => openAsk(), 0); // manifest shortcut: Ask the narrator

  // head
  let sub = t("today.page0");
  if (!first) {
    const earliest = [...entries].map((e) => e.date).sort()[0];
    const months = monthsAgo(earliest, d);
    sub = months >= 1 ? t("today.writing", { n: months }) : t("today.pages", { n: pageCount() });
  }
  const tickable = first || sub === t("today.pages", { n: pageCount() }); // subtitle shows a page count
  const subEl = h("p", { class: "narrator" }, first ? t("today.page0") : sub);
  root.append(h("header", { class: "page-head" }, h("span", { class: "ribbon", "aria-hidden": "true" }),
    h("p", { class: "eyebrow" }, fmtDate(d)), h("h1", {}, t("today.title")), subEl));
  // Cover: a new book wears the theme's indigo cloth; once pages exist it uses your own data palette.
  const bookCover = () => { const c = G.cover(store.entries, store.cast, d); return store.entries.length ? c : { ...c, palette: ["#efe6d2", "#b9b4ff", "#34317c"] }; };
  const inside = h("div", { class: "cover-inside", "aria-hidden": "true" });
  const stage = h("div", { class: "cover-stage", role: "button", tabindex: "0", "aria-expanded": "false", "aria-label": t("cover.open"), "data-new": first ? "true" : "false" }, inside, coverSvg(bookCover()));
  const coverWrap = h("div", { class: "cover-wrap" }, stage);
  const cv = () => stage.querySelector("svg.cover");
  const fillInside = () => {
    const latest = store.entries.some(happened) ? store.entries.filter(happened).sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? -1 : 1)).at(-1) : null;
    inside.replaceChildren(...(latest ? [h("p", { class: "eyebrow" }, t("cover.latest")), h("p", { class: "ptitle" }, latest.title), h("p", { class: "narrator" }, narrate(latest, store.cast))] : [h("p", { class: "narrator" }, t("cover.new"))]));
  };
  fillInside();
  const toggleCover = () => {
    const o = stage.classList.toggle("open");
    stage.setAttribute("aria-expanded", String(o)); stage.setAttribute("aria-label", t(o ? "cover.close" : "cover.open")); inside.setAttribute("aria-hidden", String(!o));
  };
  stage.addEventListener("click", toggleCover);
  stage.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleCover(); } });
  root.append(coverWrap);

  // quick capture
  const input = h("input", { type: "text", id: "qc", maxlength: 140, placeholder: t("qc.placeholder"), autocomplete: "off", enterkeyhint: "done" });
  const filed = h("div", { class: "filed", "aria-live": "polite" });
  const form = h("form", { class: "card capture", novalidate: true },
    h("label", { class: "sr-only", for: "qc" }, t("qc.label")),
    h("div", { class: "row" }, h("div", { class: "grow" }, input), h("button", { class: "send", type: "submit", "aria-label": t("common.save") }, "→")), filed);
  let busy = false;
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const title = input.value.trim();
    if (!title || busy) { input.focus(); return; }
    busy = true;
    try {
      const kind = M.guessKind(title);
      const before = snapshot();
      const wasEmpty = store.entries.length === 0;
      const raw = { title, kind, date: d, size: "minor" };
      if (kind === "decision") raw.decision = { reviewBy: addMonths(d, 1) };
      const row = await saveEntry(raw);
      const flying = flyToCover(title, input, cv());
      input.value = "";
      showFiled(row);
      reward(before, { newPage: true });
      refreshBelow(before);
      const gain = snapshot().xp - before.xp;
      flying.then(() => {
        cv().replaceWith(coverSvg(bookCover())); stage.dataset.new = "false"; fillInside();
        play(cv(), [{ transform: "rotate(-1.5deg) scale(1)" }, { transform: "rotate(-1.5deg) scale(1.04)", offset: .4 }, { transform: "rotate(-1.5deg) scale(1)" }], 250);
        if (gain > 0) inkRise(t("ink.gain", { n: gain }), cv());
        if (tickable) { const n = pageCount(); if (wasEmpty) subEl.textContent = t("today.pages", { n }); else tick(n - 1, n, (v) => { subEl.textContent = t("today.pages", { n: v }); }); }
      });
    } catch (err) { toast(M.storageErrorMessage(err)); }
    busy = false;
    input.focus();
  });
  function showFiled(row) {
    const k = M.kindOf(row.kind);
    filed.replaceChildren(h("p", { class: "small" }, t("qc.filed", { emoji: k.emoji, kind: k.label }), " ",
      h("button", { type: "button", class: "chip", onclick: () => change(row.id) }, t("qc.change")), " ",
      h("a", { href: `#/e/${row.id}/edit?open=1` }, t("qc.details"))));
  }
  function change(id) {
    sheet((close) => h("div", { class: "stack" }, h("h2", { class: "serif" }, t("qc.pickerTitle")),
      kindPicker({ value: entryById(id).kind, onChange: async (k) => {
        const e = entryById(id), raw = { ...e, kind: k };
        if (k === "decision" && !(e.decision && e.decision.reviewBy)) raw.decision = { ...(e.decision || {}), reviewBy: addMonths(e.date, 1) };
        const row = await saveEntry(raw); showFiled(row); close(); input.focus();
      } }),
      h("button", { type: "button", class: "btn ghost", onclick: close }, t("common.cancel"))), { label: t("qc.pickerTitle") });
  }
  root.append(form);

  const below = h("div", { class: "stack" });
  root.append(below);
  const promptDone = await db.getSetting("promptDone", null);
  // Season finale: shown once per new week (remembered the moment it is shown), never for a quiet week.
  let fin = null;
  try {
    fin = I.finale(store.entries, store.cast, d, await db.getSetting("finaleSeen", null));
    if (fin) await db.setSetting("finaleSeen", fin.weekId);
  } catch { fin = null; }
  let shown = null; // ink well values on screen, so a save can count up
  function refreshBelow(before) {
    justDone = before && !reduced() ? before.hooks : null;
    below.replaceChildren(...buildBelow(promptDone));
    justDone = null;
  }
  let justDone = null;
  refreshBelow();
  return root;

  function buildBelow(promptDoneOn) {
    const out = [];
    const { entries, cast } = store;
    if (fin) out.push(finaleCard());
    const xp = G.totalXp(entries, cast), lv = G.level(xp);
    if (!entries.length) {
      out.push(h("p", { class: "first-line" }, t("welcome.hint")));
    } else {
      const recap = previouslyOn(entries, cast, d), next = nextTime(M.openLoops(entries, d), d);
      out.push(h("section", { class: "card recap" }, h("p", { class: "eyebrow" }, recap[0]),
        h("ul", {}, recap.slice(1).map((l) => h("li", {}, l))), h("p", { class: "next" }, next)));
    }
    out.push(askButton());
    if (pageCount() >= 3 && !installDismissed) out.push(homeCard());
    // ink well
    const label = lv.level >= 10 ? t("ink.chapterLegend", { n: lv.level }) : t("ink.chapter", { n: lv.level, title: lv.title });
    const prevShown = shown; shown = { toNext: lv.toNext, progress: lv.progress, level: lv.level };
    const animate = prevShown && !reduced() && prevShown.level === lv.level && (prevShown.toNext !== lv.toNext);
    const xpCard = h("a", { class: "card xp", href: "#/you", "data-near": lv.progress >= 0.8 ? "true" : null, vars: { "--v": (animate ? prevShown.progress : lv.progress).toFixed(3) } },
      h("span", { class: "lvl" }, h("span", { class: "n" }, lv.level), h("span", { class: "lv", "aria-hidden": "true" }, "✒")),
      h("div", { class: "grow" }, h("div", { class: "title" }, label),
        h("div", { class: "xp-track", role: "progressbar", "aria-label": t("ink.well"), "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.round(lv.progress * 100) }, h("span", { class: "fill" })),
        h("p", { class: "to-go" }, entries.length ? h("span", {}, t("ink.toGo", { n: animate ? prevShown.toNext : lv.toNext, next: lv.nextTitle })) : t("ink.first"))));
    out.push(xpCard);
    if (animate) {
      requestAnimationFrame(() => xpCard.style.setProperty("--v", lv.progress.toFixed(3)));
      tick(prevShown.toNext, lv.toNext, (v) => { const s = xpCard.querySelector(".to-go span"); if (s) s.textContent = t("ink.toGo", { n: v, next: lv.nextTitle }); });
    }
    if (!entries.length) return out;
    // morals
    const lessons = M.dueLessons(entries, d);
    if (lessons.length) out.push(moralsCard(lessons));
    // hooks
    const hooks = G.quests(entries, d, cast), tg = G.hookTargets(entries, d, cast);
    out.push(h("section", { class: "card" }, h("h2", { class: "section-title" }, term("hook", t("hooks.title"))),
      h("ul", { class: "quests" }, hooks.map((q) => {
        const href = hookHref(q, tg);
        const fresh = q.done && justDone && !justDone.has(q.id);
        return h("li", {}, h(href ? "a" : "div", { class: `quest${fresh ? " just" : ""}`, href, "data-done": q.done ? "true" : "false" },
          h("span", { class: "check", "aria-hidden": "true" }, ""), h("span", { class: "q-text" }, q.text),
          h("span", { class: "reward" }, q.done ? h("span", { class: "sr-only" }, t("hooks.done")) : null, t("ink.gain", { n: q.xp }))));
      })),
      hooks.every((q) => q.done) ? h("p", { class: "muted small" }, t("hooks.allDone")) : null));
    // roads you chose that are waiting
    const waiting = dueRoads(entries, d);
    if (waiting.length) out.push(h("section", { class: "card road-waiting" }, h("h2", { class: "section-title" }, t("road.waiting")),
      h("ul", { class: "list" }, waiting.slice(0, 3).map((e) => h("li", {}, h("a", { href: `#/e/${e.id}` }, h("span", { class: "grow" }, e.title), h("span", { class: "go dir-icon" }, "›")))))));
    // cliffhangers
    const loops = M.openLoops(entries, d);
    const items = [...loops.dueReviews.map((e) => ["review", e]), ...loops.openQuestions.map((e) => ["answer", e]), ...loops.unresolvedFights.map((e) => ["fight", e])];
    const card = h("section", { class: "card loops", id: "cliffhangers", tabindex: "-1" });
    if (!items.length) card.append(h("p", { class: "muted" }, t("loops.none")));
    else {
      card.append(h("div", { class: "head" }, h("h2", {}, term("cliffhanger", t("loops.title", { n: loops.total })))));
      card.append(h("ul", {}, items.slice(0, 5).map(([type, e]) => {
        const href = type === "review" ? `#/e/${e.id}/review` : type === "answer" ? `#/e/${e.id}/answer` : `#/e/${e.id}/edit?open=1`;
        return h("li", {}, h("a", { href, "data-kind": e.kind }, h("span", { class: "emoji", "aria-hidden": "true" }, M.kindOf(e.kind).emoji),
          h("span", { class: "grow" }, h("span", { class: "t" }, e.title), h("span", { class: "why" }, t(`loops.${type}`))), h("span", { class: "go dir-icon" }, "›")),
          type === "review" ? h("button", { type: "button", class: "btn ghost sm", onclick: async () => {
            await saveEntry({ ...e, decision: { ...e.decision, reviewBy: addMonths(d, 1) } }); toast(t("loops.later")); refreshBelow();
          } }, t("loops.askLater")) : null);
      })));
      if (items.length > 5) card.append(h("a", { class: "more", href: "#/story?chip=loops" }, t("loops.more", { n: items.length - 5 })));
    }
    out.push(card);
    // opening line
    const p = G.promptOfDay(d);
    out.push(h("section", { class: "card prompt" }, h("p", { class: "eyebrow" }, t("prompt.title")),
      promptDoneOn === d ? h("p", { class: "muted" }, t("prompt.done")) : [h("p", { class: "text" }, p.text),
        h("a", { class: "btn", href: `#/new?kind=${p.kind}&prompt=today` }, t("prompt.cta"))]));
    // memory
    const flash = M.onThisDay ? G.onThisDay(entries, d) : [];
    if (flash.length) {
      out.push(h("section", { class: "card memory", "data-source": "on-this-day" }, h("p", { class: "eyebrow" }, t("memory.flashback")),
        h("ul", { class: "list" }, flash.slice(0, 3).map((e) => h("li", {}, h("a", { href: `#/e/${e.id}`, "data-kind": e.kind },
          h("span", { class: "dot", "aria-hidden": "true" }, M.kindOf(e.kind).emoji), h("span", { class: "grow" }, h("span", { class: "title" }, e.title)),
          h("span", { class: "nudge" }, t("memory.yearsAgo", { n: Number(d.slice(0, 4)) - Number(e.date.slice(0, 4)) }))))))));
    } else {
      const e = G.resurface(entries, d);
      if (e) {
        const mo = monthsAgo(e.date, d), when = mo >= 12 ? t("memory.yearsAgo", { n: Math.floor(mo / 12) }) : t("memory.monthsAgo", { n: Math.max(1, mo) });
        out.push(h("section", { class: "card memory", "data-source": "vault" }, h("p", { class: "eyebrow" }, t("memory.callback")),
          h("a", { href: `#/e/${e.id}`, "data-kind": e.kind }, h("span", { class: "dot", "aria-hidden": "true" }, M.kindOf(e.kind).emoji),
            h("span", { class: "grow" }, h("span", { class: "title" }, e.title), h("span", { class: "date" }, fmtDate(e.date))), h("span", { class: "nudge" }, when)),
          h("div", { class: "row" }, h("a", { class: "btn sm", href: `#/e/${e.id}` }, t("memory.open")),
            !e.review && !(e.answer && e.answer.text) ? h("a", { class: "btn sm ghost", href: e.kind === "question" ? `#/e/${e.id}/answer` : `#/e/${e.id}/review` }, e.kind === "question" ? t("memory.solve") : t("loops.review")) : null)));
      }
    }
    // weeks
    const wk = G.weeks(entries, d);
    out.push(h("section", { class: "card" }, h("h2", { class: "section-title" }, t("weeks.title")),
      h("ol", { class: "weeks" }, wk.map((w, i) => h("li", { "data-n": w.count === 0 ? 0 : w.count < 3 ? 1 : w.count < 6 ? 2 : 3, "data-now": i === wk.length - 1 ? "true" : null },
        h("span", { class: "sr-only" }, t("weeks.dot", { date: fmtShort(w.weekStart), n: w.count }))))),
      h("p", { class: "weeks-legend muted small" }, t("weeks.help"))));
    return out;
  }

  /** Where a hook leads: the exact page that can finish it (never a screen that can't). */
  function hookHref(q, tg) {
    if (q.done) return null;
    const Q = `quest=${q.id}`;
    if (q.id === "close-loop" && tg.loop) {
      const { type, entry } = tg.loop;
      return type === "review" ? `#/e/${entry.id}/review?${Q}` : type === "answer" ? `#/e/${entry.id}/answer?${Q}` : `#/e/${entry.id}/edit?open=1&${Q}`;
    }
    if (q.id === "answer" && tg.question) return `#/e/${tg.question.id}/answer?${Q}`;
    if (q.id === "lesson" && tg.fork) return `#/e/${tg.fork.id}/review?moral=1&${Q}`;
    return q.kind ? `#/new?kind=${q.kind}&${Q}` : `#/new?${Q}&open=1`;
  }

  function finaleCard() {
    const road = fin.road ? (fin.road.chosen ? roadLabel(fin.road.chosen) : fin.road.title) : null;
    const card = h("section", { class: "card finale", "aria-label": t("finale.eyebrow") }, h("p", { class: "eyebrow" }, t("finale.eyebrow")),
      h("ul", { class: "finale-facts" }, h("li", {}, t("finale.pages", { n: fin.pages })), fin.ink ? h("li", {}, t("finale.ink", { n: fin.ink })) : null,
        road ? h("li", {}, t("finale.road", { road })) : null, fin.closed ? h("li", {}, t("finale.closed", { title: fin.closed.title })) : null),
      h("p", { class: "narrator" }, t(`finale.line.${fin.line}`)),
      h("button", { type: "button", class: "btn sm", onclick: () => { fin = null; card.remove(); } }, t("finale.done")));
    return card;
  }

  function moralsCard(lessons) {
    let i = 0;
    const box = h("section", { class: "card review-card" });
    const draw = () => {
      if (i >= lessons.length) { box.replaceChildren(h("p", { class: "muted" }, t("morals.done"))); return; }
      const e = lessons[i];
      box.replaceChildren(h("h2", {}, term("moral", t("morals.title", { n: lessons.length }))), h("p", { class: "lead quote" }, e.review.lesson),
        h("p", { class: "muted small" }, t("morals.from", { title: e.title, date: fmtDate(e.date) })),
        h("div", { class: "row" },
          h("button", { type: "button", class: "btn primary", onclick: async () => {
            const before = snapshot();
            await saveEntry({ ...e, recall: M.nextRecall(e.recall, true, d) });
            reward(before, { recall: true }); i++; draw();
          } }, t("morals.true")),
          h("button", { type: "button", class: "btn", onclick: async () => {
            await saveEntry({ ...e, recall: M.nextRecall(e.recall, false, d) }); location.hash = `#/e/${e.id}/review`;
          } }, t("morals.changed")),
          h("button", { type: "button", class: "btn ghost", onclick: () => { i++; draw(); } }, t("morals.skip"))));
    };
    draw();
    return box;
  }
}
