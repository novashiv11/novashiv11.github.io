// Kissa: the words and pictures of a year card. describe() turns a card from year.js into a plain model (text, rows, bars, a line);
// the screen and the 1080x1920 share image both draw that one model, so what you see is what you share.
// With hide on, names become initials and page titles become their kind. Canvas text uses system fonts only, so it is never tainted.

import * as M from "./model.js";
import { t, isRtl, dateLocale } from "./i18n.js";
import { volumeTitle, narratorReply } from "./narrator.js";
import { initials } from "./year.js";

export const W = 1080, H = 1920;
/** One palette per card: gradient top, bottom, text, accent. Light text on dark jewel tones (contrast 6:1 or better). */
export const PALETTES = {
  cover: ["#2b2a6e", "#4a3f9e", "#ffffff", "#ffd98a"], busiest: ["#5e2214", "#a5421f", "#ffffff", "#ffd98a"], kinds: ["#14463d", "#1f7a68", "#ffffff", "#ffd98a"],
  cast: ["#4a2257", "#7b3f8c", "#ffffff", "#ffd98a"], forks: ["#1c3a63", "#2f66a8", "#ffffff", "#ffd98a"], felt: ["#5a3d06", "#8a5f0c", "#ffffff", "#ffe39a"],
  learned: ["#22404a", "#3a7285", "#ffffff", "#ffd98a"], rules: ["#3a2350", "#63408a", "#ffffff", "#ffd98a"], pictures: ["#3a2a1a", "#6b4a2b", "#ffffff", "#ffd98a"], closing: ["#14123f", "#2b2a6e", "#ffffff", "#ffd98a"],
};
const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', 'Noto Sans Devanagari', 'Noto Sans Arabic', sans-serif";
const SERIF = "Georgia, 'Times New Roman', 'Noto Serif', 'Noto Naskh Arabic', 'Noto Serif Devanagari', serif";

const pad = (n) => String(n).padStart(2, "0");
const monthName = (year, m) => new Date(Date.UTC(Number(year), m - 1, 1, 12)).toLocaleDateString(dateLocale(), { month: "long", timeZone: "UTC" });
const castEmoji = (type) => (M.CAST_TYPES.find((c) => c.id === type) || { emoji: "✨" }).emoji;

/**
 * { id, pal, kicker, title, sub, rows: [{ lead, text, small, n }], notes: [string], bars?: [12 counts] + mark, line?: [12 avg|null] + mark, aria }
 * `ctx` = { year, entries, cast }. `hide` hides names and titles.
 */
export function describe(card, ctx, { hide = false } = {}) {
  const y = ctx.year, m = { id: card.id, pal: PALETTES[card.id], kicker: "", title: "", sub: "", rows: [], notes: [], aria: "" };
  const list = (ctx.entries || []).filter((e) => (!e.status || e.status === "happened") && typeof e.date === "string" && e.date.startsWith(`${y}-`));
  if (card.id === "cover") {
    // A major page may headline the volume by its title; hidden, the volume is named by its kind instead.
    const titled = hide ? list.map((e) => ({ ...e, size: "minor" })) : list;
    m.kicker = t("story.volume", { year: y }); m.title = volumeTitle(y, titled); m.sub = t("year.c1.pages", { n: card.pages });
  } else if (card.id === "busiest") {
    const name = monthName(y, card.month);
    m.kicker = t("year.c2.title"); m.title = name; m.sub = t("year.c2.sub", { month: name, n: card.count });
    m.bars = card.perMonth; m.mark = card.month - 1; m.aria = t("year.c2.aria");
  } else if (card.id === "kinds") {
    m.kicker = t("year.c3.title");
    m.rows = card.items.map((it) => { const k = M.kindOf(it.kind); return { lead: k.emoji, text: k.label, n: it.count }; });
  } else if (card.id === "cast") {
    m.kicker = t("year.c4.title"); m.sub = t("year.c4.sub");
    m.rows = card.items.map((it) => ({ lead: castEmoji(it.type), text: hide ? initials(it.name) : it.name, n: it.count }));
  } else if (card.id === "forks") {
    m.kicker = t("year.c5.title"); m.title = String(card.faced);
    m.notes = [t("year.c5.faced", { n: card.faced }), t("year.c5.taken", { n: card.taken }), card.again === null ? null : t("year.c5.again", { pct: card.again })].filter(Boolean);
  } else if (card.id === "felt") {
    const name = monthName(y, card.happiest);
    m.kicker = t("year.c6.title"); m.title = t("year.c6.best", { month: name });
    m.line = card.months; m.mark = card.happiest - 1; m.aria = t("year.c6.aria");
  } else if (card.id === "learned") {
    m.kicker = t("year.c7.title");
    m.rows = card.items.map((it) => {
      const k = M.kindOf(it.kind);
      return hide ? { lead: k.emoji, text: t("year.c7.hidden"), small: k.label } : { lead: k.emoji, text: it.text, small: it.title };
    });
  } else if (card.id === "rules") {
    m.kicker = t("year.c10.title");
    m.rows = card.items.map((it) => ({ lead: "🪶", text: hide ? t("year.c10.hidden") : it.text }));
  } else if (card.id === "pictures") {
    m.kicker = t("year.c9.title"); m.sub = t("year.c9.sub", { n: card.count }); m.photos = card.ids;
  } else if (card.id === "closing") {
    m.kicker = t("brand.name"); m.title = t("year.c8.title", { year: y });
    m.notes = [narratorReply(list, hide ? [] : ctx.cast, card.last || `${y}-12-31`), t("year.c8.next", { next: card.next })].filter(Boolean);
  }
  return m;
}

/** Every string a model puts on a card, in drawing order (also the accessible description of the picture). */
export function textsOf(m) {
  return [m.kicker, m.title, m.sub, ...m.rows.flatMap((r) => [r.lead, r.text, r.small, r.n === undefined ? "" : String(r.n)]), ...m.notes].filter((s) => s !== "" && s !== undefined && s !== null);
}

function wrap(ctx, text, maxW, maxLines) {
  const words = String(text).split(/\s+/).filter(Boolean), lines = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width <= maxW || !cur) cur = next; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { const keep = lines.slice(0, maxLines); keep[maxLines - 1] = `${keep[maxLines - 1].replace(/[.,;:\s]+$/, "")}…`; return keep; }
  return lines;
}

/**
 * Draw a model onto a new 1080x1920 canvas. Returns { canvas, texts }; `texts` is what was drawn.
 * `footer` is the small line at the bottom (the app name and year). No images are loaded, so the canvas stays untainted.
 */
export function drawCard(m, { footer = "", images = [] } = {}) {
  const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
  // Content is laid out on a transparent layer first, then centred vertically on the card (same-origin canvas: never tainted).
  const layer = document.createElement("canvas"); layer.width = W; layer.height = H;
  const main = canvas.getContext("2d"), c = layer.getContext("2d"), rtl = isRtl(), [top, bot, ink, accent] = m.pal;
  const g = main.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bot);
  main.fillStyle = g; main.fillRect(0, 0, W, H);
  main.direction = rtl ? "rtl" : "ltr"; main.textAlign = "start"; main.textBaseline = "alphabetic";
  c.direction = rtl ? "rtl" : "ltr"; c.textAlign = "start"; c.textBaseline = "alphabetic";
  const M0 = 96, x0 = rtl ? W - M0 : M0, maxW = W - 2 * M0;
  const drawn = [];
  const text = (s, x, y, font, color, whole) => { if (s === "" || s === null || s === undefined) return; c.font = font; c.fillStyle = color; c.fillText(String(s), x, y); if (whole !== false) drawn.push(String(s)); };
  const note = (s) => { if (s) drawn.push(String(s)); }; // a wrapped text is recorded once, whole
  let y = 300;
  c.font = `600 44px ${SANS}`;
  note(m.kicker); for (const l of wrap(c, m.kicker, maxW, 2)) { text(l, x0, y, `600 44px ${SANS}`, accent, false); y += 60; }
  y += 40;
  if (m.title) {
    c.font = `700 ${m.id === "forks" ? 260 : 108}px ${SERIF}`;
    const size = m.id === "forks" ? 260 : 108, lh = Math.round(size * 1.15);
    note(m.title); for (const l of wrap(c, m.title, maxW, 5)) { y += m.id === "forks" ? size * 0.8 : lh * 0.85; text(l, x0, y, `700 ${size}px ${SERIF}`, ink, false); y += m.id === "forks" ? size * 0.2 : lh * 0.15; }
    y += 30;
  }
  if (m.sub) { c.font = `400 48px ${SANS}`; note(m.sub); for (const l of wrap(c, m.sub, maxW, 3)) { y += 64; text(l, x0, y, `400 48px ${SANS}`, ink, false); } y += 30; }
  if (m.photos && images.length) { // a 3 x 2 grid of thumbnails, each cropped to a square
    const gap = 20, cell = Math.floor((maxW - 2 * gap) / 3);
    images.slice(0, 6).forEach((bmp, i) => {
      const col = i % 3, row = Math.floor(i / 3), gx = rtl ? W - M0 - cell - col * (cell + gap) : M0 + col * (cell + gap), gy = y + 30 + row * (cell + gap);
      const side = Math.min(bmp.width, bmp.height);
      c.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, gx, gy, cell, cell);
    });
    y += 30 + Math.ceil(Math.min(images.length, 6) / 3) * (cell + gap);
  }
  if (m.bars) { // pages per month: 12 bars
    const max = Math.max(...m.bars, 1), bw = (maxW - 11 * 14) / 12, base = y + 380;
    m.bars.forEach((n, i) => {
      const bh = Math.max(8, Math.round((n / max) * 360)), bx = rtl ? W - M0 - bw - i * (bw + 14) : M0 + i * (bw + 14);
      c.fillStyle = i === m.mark ? accent : "rgba(255,255,255,0.45)"; c.fillRect(bx, base - bh, bw, bh);
    });
    y = base + 40;
  }
  if (m.line) { // average feel by month: a soft line from -2 to 2
    const x = (i) => (rtl ? W - M0 - (i / 11) * maxW : M0 + (i / 11) * maxW), yy = (v) => y + 360 - ((v + 2) / 4) * 340 + 10;
    c.strokeStyle = "rgba(255,255,255,0.25)"; c.lineWidth = 3; c.beginPath(); c.moveTo(M0, yy(0)); c.lineTo(W - M0, yy(0)); c.stroke();
    c.strokeStyle = ink; c.lineWidth = 8; c.lineJoin = "round"; c.lineCap = "round"; c.beginPath();
    let started = false;
    m.line.forEach((v, i) => { if (v === null) return; if (!started) { c.moveTo(x(i), yy(v)); started = true; } else c.lineTo(x(i), yy(v)); });
    c.stroke();
    if (m.line[m.mark] !== null && m.line[m.mark] !== undefined) { c.fillStyle = accent; c.beginPath(); c.arc(x(m.mark), yy(m.line[m.mark]), 22, 0, Math.PI * 2); c.fill(); }
    y += 420;
  }
  for (const r of m.rows) {
    y += 110;
    text(r.lead, x0, y, `400 72px ${SANS}`, ink);
    const tx = rtl ? x0 - 110 : x0 + 110, room = maxW - 110 - (r.n === undefined ? 0 : 170);
    c.font = `600 56px ${SANS}`;
    const lines = wrap(c, r.text, room, 3);
    note(r.text); lines.forEach((l, i) => text(l, tx, y + i * 66, `600 56px ${SANS}`, ink, false));
    if (r.n !== undefined) { c.textAlign = "end"; text(r.n, rtl ? M0 : W - M0, y, `700 64px ${SERIF}`, accent); c.textAlign = "start"; }
    y += (lines.length - 1) * 66;
    if (r.small) { y += 60; text(r.small, tx, y, `400 40px ${SANS}`, ink); }
    y += 30;
  }
  for (const n of m.notes) {
    c.font = `400 54px ${SANS}`;
    note(n); for (const l of wrap(c, n, maxW, 4)) { y += 76; text(l, x0, y, `400 54px ${SANS}`, ink, false); }
    y += 40;
  }
  const START = 300 - 60, used = Math.max(0, y - START), room = H - 260; // keep clear of the footer
  const offset = Math.max(0, Math.round((room - used) / 2) - START + 40);
  main.drawImage(layer, 0, offset);
  if (footer) { main.font = `600 44px ${SANS}`; main.fillStyle = accent; main.fillText(String(footer), x0, H - 120); drawn.push(String(footer)); }
  canvas.setAttribute("role", "img");
  return { canvas, texts: drawn };
}
