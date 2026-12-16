// Your year in Kissa: a full-screen, tap-through story of one year, computed on this phone. Each card can be shared as an image (names hidden by default).
import * as db from "../db.js";
import { h, svg, sheet } from "../ui.js";
import { t, isRtl } from "../i18n.js";
import { store, nav, toast } from "../core.js";
import { yearStory } from "../year.js";
import { describe, drawCard } from "../yearcard.js";
import { thumbImg } from "../photoview.js";

const ROWS_MAX = 3;

/** Remember that a year's story was opened (the Today block then steps back). Settings hold primitives, so ids are joined by ",". */
export async function markSeen(year) {
  const cur = String(await db.getSetting("yearSeen", "") || "").split(",").filter(Boolean);
  if (!cur.includes(String(year))) await db.setSetting("yearSeen", [...cur, String(year)].slice(-20).join(","));
}

function spark(m) {
  const w = 240, ht = 80, max = Math.max(...m.bars, 1), bw = w / 12;
  return svg("svg", { class: "ys-spark", viewBox: `0 0 ${w} ${ht}`, role: "img", "aria-label": m.aria },
    ...m.bars.map((n, i) => { const bh = Math.max(2, Math.round((n / max) * (ht - 4))); return svg("rect", { x: (isRtl() ? 11 - i : i) * bw + 2, y: ht - bh, width: bw - 4, height: bh, rx: 2, class: i === m.mark ? "mark" : "" }); }));
}
function feelLine(m) {
  const w = 240, ht = 80, x = (i) => (isRtl() ? 11 - i : i) * (w / 11), yy = (v) => 6 + (1 - (v + 2) / 4) * (ht - 12);
  let d = ""; m.line.forEach((v, i) => { if (v !== null) d += `${d ? "L" : "M"}${x(i).toFixed(1)} ${yy(v).toFixed(1)}`; });
  const mk = m.line[m.mark];
  return svg("svg", { class: "ys-spark ys-line", viewBox: `0 0 ${w} ${ht}`, role: "img", "aria-label": m.aria },
    svg("line", { x1: 0, x2: w, y1: yy(0), y2: yy(0), class: "mid" }), svg("path", { d, fill: "none", class: "path" }),
    mk === null || mk === undefined ? null : svg("circle", { cx: x(m.mark), cy: yy(mk), r: 5, class: "mark" }));
}

/** The share sheet: preview, "Hide names and titles" (on by default), Share / Save. Nothing leaves the phone until the button is pressed. */
async function shareSheet(card, ctx) {
  // The photo card draws its pictures too: thumbnails are decoded here, on the phone, from the stored blobs (never from a URL).
  let images = [];
  if (card.id === "pictures") {
    for (const id of card.ids) { try { const row = await db.getPhoto(id); if (row) images.push(await createImageBitmap(row.thumb)); } catch { /* skip */ } }
  }
  const footer = `${t("brand.name")} · ${ctx.year}`;
  const hideBox = h("input", { type: "checkbox", id: "ys-hide", checked: true });
  const prevWrap = h("div", { class: "ys-prev-wrap" });
  let cur = null;
  const draw = () => {
    cur = drawCard(describe(card, ctx, { hide: hideBox.checked }), { footer, images });
    cur.canvas.classList.add("ys-preview"); cur.canvas.setAttribute("aria-label", `${t("year.preview")}: ${cur.texts.join(". ")}`);
    prevWrap.replaceChildren(cur.canvas);
  };
  draw();
  hideBox.addEventListener("change", draw);
  const canFiles = typeof navigator.canShare === "function" && typeof navigator.share === "function" && (() => { try { return navigator.canShare({ files: [new File([""], "a.png", { type: "image/png" })] }); } catch { return false; } })();
  const go = h("button", { type: "button", class: "btn primary", id: "ys-go", onclick: async () => {
    go.disabled = true;
    try {
      const blob = await new Promise((res, rej) => cur.canvas.toBlob((b) => (b ? res(b) : rej(new Error("no image"))), "image/png"));
      const name = `kissa-${ctx.year}-${card.id}.png`, file = new File([blob], name, { type: "image/png" });
      if (canFiles && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { if (!e || e.name !== "AbortError") throw e; } }
      else { const url = URL.createObjectURL(blob); const a = h("a", { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); toast(t("year.saved")); }
      handle.close();
    } catch { toast(t("year.shareFail")); go.disabled = false; }
  } }, canFiles ? t("year.shareGo") : t("year.shareSave"));
  const handle = sheet((close) => h("div", { class: "stack ys-share" },
    h("h2", {}, t("year.shareTitle")), prevWrap,
    h("div", { class: "field check" }, hideBox, h("label", { for: "ys-hide" }, t("year.hide"))), h("p", { class: "hint" }, t("year.hideHint")),
    go, h("button", { type: "button", class: "btn ghost", onclick: close }, t("common.cancel"))), { label: t("year.shareTitle") });
  return handle;
}

export default async function year({ params }) {
  const y = params.id;
  const story = yearStory(store.entries, store.cast, y, store.rules);
  if (!story.ready) {
    return h("div", { class: "stack" }, h("div", { class: "empty card" }, h("h2", {}, t("year.row")), h("p", { class: "muted" }, t("year.empty"))), h("a", { class: "btn primary", href: "#/you" }, t("page.backBtn")));
  }
  markSeen(y).catch(() => {});
  const ctx = { year: y, entries: store.entries, cast: store.cast };
  const cards = story.cards, rtl = isRtl();
  let i = 0;
  const bars = h("div", { class: "ys-bars", "aria-hidden": "true" }, cards.map(() => h("span", { class: "seg" })));
  const stage = h("div", { class: "ys-stage", "aria-live": "polite" });
  const leave = () => { if (nav.n > 1) history.back(); else location.hash = "#/you"; };
  const close = h("button", { type: "button", class: "ys-close", "aria-label": t("common.close"), onclick: leave }, "×");
  const go = (n) => { if (n < 0 || n >= cards.length) return; i = n; draw(); };
  let swiped = false;
  const zone = (cls, label, fn) => h("button", { type: "button", class: `ys-zone ${cls}`, "aria-label": label, onclick: () => { if (swiped) return; fn(); } });
  // Physical sides: in a right-to-left language "next" is on the left.
  const nextZone = zone(rtl ? "left" : "right", t("year.next"), () => go(i + 1)), prevZone = zone(rtl ? "right" : "left", t("year.prev"), () => go(i - 1));

  function cardEl(card) {
    const m = describe(card, ctx);
    const el = h("section", { class: "ys-card", "data-card": card.id, "aria-label": t("year.step", { i: i + 1, n: cards.length }) });
    el.style.setProperty("--ys-top", m.pal[0]); el.style.setProperty("--ys-bot", m.pal[1]); el.style.setProperty("--ys-ink", m.pal[2]); el.style.setProperty("--ys-acc", m.pal[3]);
    el.append(h("p", { class: "ys-kicker" }, m.kicker));
    if (m.title) el.append(h(card.id === "forks" ? "p" : "h2", { class: `ys-title${card.id === "forks" ? " big" : ""}` }, m.title));
    if (m.sub) el.append(h("p", { class: "ys-sub" }, m.sub));
    if (m.photos) el.append(h("ul", { class: "ys-pics" }, m.photos.map((id) => h("li", {}, thumbImg(id, { cls: "ys-pic" })))));
    if (m.bars) el.append(spark(m));
    if (m.line) el.append(feelLine(m));
    if (m.rows.length) el.append(h("ul", { class: "ys-rows" }, m.rows.slice(0, ROWS_MAX).map((r) => h("li", {},
      h("span", { class: "lead", "aria-hidden": "true" }, r.lead), h("span", { class: "grow" }, h("span", { class: "txt" }, r.text), r.small ? h("span", { class: "small" }, r.small) : null),
      r.n === undefined ? null : h("span", { class: "n" }, r.n)))));
    for (const n of m.notes) el.append(h("p", { class: "ys-note" }, n));
    const acts = h("div", { class: "ys-actions" });
    if (card.id === "closing") acts.append(h("a", { class: "btn", href: `#/print/${y}` }, t("year.c8.print")), h("button", { type: "button", class: "btn ghost", onclick: leave }, t("common.close")));
    acts.append(h("button", { type: "button", class: "btn ghost ys-share-btn", onclick: () => shareSheet(card, ctx) }, "📤 ", t("year.share")));
    el.append(acts);
    if (i === 0) el.append(h("p", { class: "ys-hint" }, t("year.hint")));
    return el;
  }
  function draw() {
    [...bars.children].forEach((s, n) => { s.dataset.state = n < i ? "done" : n === i ? "now" : "todo"; });
    stage.replaceChildren(cardEl(cards[i]));
    root.dataset.card = cards[i].id;
  }
  const root = h("div", { class: "year-story", role: "region", "aria-label": t("year.row"), tabindex: "-1", "data-year": y }, bars, close, prevZone, nextZone, stage);
  root.addEventListener("keydown", (e) => {
    if (e.target.closest && e.target.closest("dialog")) return;
    const fwd = rtl ? "ArrowLeft" : "ArrowRight", back = rtl ? "ArrowRight" : "ArrowLeft";
    if (e.key === fwd) { e.preventDefault(); go(i + 1); } else if (e.key === back) { e.preventDefault(); go(i - 1); } else if (e.key === "Escape") { e.preventDefault(); leave(); }
  });
  let x0 = null;
  root.addEventListener("pointerdown", (e) => { x0 = e.clientX; swiped = false; });
  root.addEventListener("pointerup", (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 48) { swiped = true; setTimeout(() => { swiped = false; }, 80); go(dx < 0 !== rtl ? i + 1 : i - 1); }
  });
  draw();
  setTimeout(() => { if (root.isConnected && !root.contains(document.activeElement)) root.focus({ preventScroll: true }); }, 120);
  return root;
}
