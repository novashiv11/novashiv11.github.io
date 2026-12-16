// Loose pages (the inbox): what was shared into Kissa from another app, or jotted down without deciding. Each one can become a page,
// be filed as a kind, be linked to a character, or be discarded (with undo). Swipe has a button for everything. Links are plain text: never opened, never fetched.
import * as M from "../model.js";
import * as db from "../db.js";
import { h, sheet, field } from "../ui.js";
import { t, isRtl } from "../i18n.js";
import { processFile, urlFor } from "../photos.js";
import { titleOf, bodyOf, linkTo, INBOX } from "../capture.js";
import { reduced } from "../motion.js";
import { store, toast, kindPicker, fmtDate, saveEntry } from "../core.js";

const SWIPE = 80; // px of a sideways drag that counts

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  const ta = h("textarea", { class: "sr-only", "aria-hidden": "true", tabindex: "-1" });
  ta.value = text; document.body.append(ta); ta.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch { /* ignore */ }
  ta.remove(); return ok;
}

/** A loose page becomes a real page now: photos re-encoded (no location data), raw copies deleted. Returns the new page. */
export async function fileItem(item, { kind, cast = null }) {
  const id = M.newId(), rows = [], now = new Date().toISOString();
  let lost = 0;
  for (const raw of item.images || []) {
    try { const r = await processFile(raw); rows.push({ id: M.newId(), entryId: id, blob: r.blob, thumb: r.thumb, w: r.w, h: r.h, caption: "", createdAt: now }); } catch { lost++; }
  }
  const body = [bodyOf(item), cast ? linkTo(cast.name) : ""].filter(Boolean).join("\n");
  const raw = { id, kind: kind || M.guessKind(titleOf(item)), title: titleOf(item) || t("inbox.photoTitle"), date: M.today(), size: "minor", body, castIds: cast ? [cast.id] : [], photoIds: rows.map((r) => r.id) };
  await db.putPhotos(rows);
  let row;
  try { row = await saveEntry(raw); } catch (err) { await db.delPhotos(rows.map((r) => r.id)).catch(() => {}); throw err; }
  await db.del("inbox", item.id);
  if (lost) toast(t("photo.unreadable"));
  return row;
}

/** "Quick note": keep a thought in Loose pages without deciding what it is. `after` runs once it is kept. */
export function quickNote(after) {
  const ta = h("textarea", { rows: 4, maxlength: INBOX.text, id: "jot-text", placeholder: t("inbox.jotPh") });
  const err = h("p", { class: "error", role: "alert", hidden: true }, t("inbox.jotEmpty"));
  sheet((close) => {
    const form = h("form", { class: "stack", novalidate: true }, h("h2", { class: "serif" }, t("inbox.jotTitle")), field(t("inbox.jotLabel"), ta).el, err,
      h("div", { class: "actions" }, h("button", { type: "button", class: "btn ghost", onclick: close }, t("common.cancel")), h("button", { type: "submit", class: "btn primary", id: "jot-save" }, t("inbox.jotSave"))));
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (!ta.value.trim()) { err.hidden = false; ta.focus(); return; }
      try {
        if ((await db.count("inbox")) >= INBOX.max) { toast(t("inbox.full", { max: INBOX.max })); return; }
        await db.put("inbox", { text: ta.value, src: "note" });
        close(); toast(t("inbox.kept")); if (after) after();
      } catch (e) { toast(M.storageErrorMessage(e)); }
    });
    setTimeout(() => ta.focus(), 50);
    return form;
  }, { label: t("inbox.jotTitle") });
}

export default async function inbox({ query }) {
  const root = h("div", { class: "stack" });
  const q = (k) => query && query.get(k);
  root.append(h("header", { class: "page-head" }, h("h1", {}, t("inbox.title")), h("p", { class: "plain" }, t("inbox.plain"))));
  const msg = q("full") ? t("inbox.full", { max: INBOX.max }) : q("err") ? t("inbox.shareErr") : q("empty") ? t("inbox.shareEmpty") : "";
  if (msg) root.append(h("p", { class: "card flat loose-msg", role: "status" }, msg));
  const host = h("div", { class: "stack" });
  const redraw = () => draw().catch((e) => toast(M.storageErrorMessage(e)));

  const fileSheet = (item, mode) => {
    let kind = M.guessKind(titleOf(item) || "x"), cast = null;
    sheet((close) => {
      const list = store.cast.filter((c) => !c.archived);
      const body = mode === "kind" ? kindPicker({ value: kind, onChange: (k) => { kind = k; } })
        : list.length ? h("fieldset", { class: "fieldset" }, h("legend", {}, t("inbox.charTitle")), h("div", { class: "chips" }, list.map((c) => h("label", { class: "chip" }, h("input", { type: "radio", name: "loose-cast", value: c.id, onchange: () => { cast = c; ok.disabled = false; } }), h("span", {}, `${M.CAST_TYPES.find((x) => x.id === c.type).emoji} ${c.name}`)))))
          : h("p", { class: "muted" }, t("inbox.charNone"), " ", h("a", { href: "#/cast/new" }, t("inbox.charAdd")));
      const ok = h("button", { type: "button", class: "btn primary", id: "loose-file-ok", disabled: mode === "cast", onclick: async () => {
        ok.disabled = true;
        try { const row = await fileItem(item, { kind: mode === "cast" ? null : kind, cast }); close(); toast(t("inbox.filed"), { action: { label: t("inbox.open"), fn: () => { location.hash = `#/e/${row.id}`; } } }); redraw(); }
        catch (e) { ok.disabled = false; toast(M.storageErrorMessage(e)); }
      } }, t("inbox.fileOk"));
      return h("div", { class: "stack" }, h("h2", { class: "serif" }, mode === "kind" ? t("inbox.fileTitle") : t("inbox.charTitle")), body,
        h("div", { class: "actions" }, h("button", { type: "button", class: "btn ghost", onclick: close }, t("common.cancel")), ok));
    }, { label: mode === "kind" ? t("inbox.fileTitle") : t("inbox.charTitle") });
  };
  const discard = async (item) => {
    try {
      await db.del("inbox", item.id); // the raw photos go with the row
      toast(t("inbox.discarded"), { action: { label: t("inbox.undo"), fn: async () => { try { await db.put("inbox", item); toast(t("inbox.restored")); redraw(); } catch (e) { toast(M.storageErrorMessage(e)); } } } });
      redraw();
    } catch (e) { toast(M.storageErrorMessage(e)); }
  };

  function card(item, n, total) {
    const el = h("article", { class: "card loose", "aria-label": t("inbox.itemLabel", { n, total }), "data-id": item.id });
    el.append(h("p", { class: "eyebrow" }, t(item.src === "share" ? "inbox.shared" : "inbox.jotted", { date: fmtDate(M.today(item.receivedAt)) })));
    if (item.title) el.append(h("p", { class: "ptitle", dir: "auto" }, item.title));
    if (item.text) el.append(h("p", { class: "prose loose-text", dir: "auto" }, item.text));
    if (item.url) el.append(h("div", { class: "loose-link" }, h("code", { class: "loose-url", dir: "ltr" }, item.url),
      h("button", { type: "button", class: "btn sm", "aria-label": t("inbox.copy"), onclick: async () => toast(t((await copy(item.url)) ? "inbox.copied" : "inbox.copyFail")) }, t("inbox.copy"))));
    const imgs = item.images || [];
    if (imgs.length) el.append(h("ul", { class: "loose-photos" }, imgs.map((b, i) => h("li", {}, h("img", { src: urlFor(b) || null, alt: t("inbox.imgAlt", { n: i + 1 }), decoding: "async", draggable: "false" })))));
    const nt = item.notes || {};
    for (const [on, key, vars] of [[nt.big, "inbox.big", { n: nt.big, mb: Math.round(INBOX.image / 1048576) }], [nt.extra, "inbox.extra", { n: nt.extra, max: INBOX.images }], [nt.cut, "inbox.cut", {}]]) if (on) el.append(h("p", { class: "hint loose-note" }, t(key, vars)));
    el.append(h("a", { class: "btn primary block", href: `#/new?inbox=${encodeURIComponent(item.id)}` }, t("inbox.turn")),
      h("div", { class: "actions wrap loose-actions" }, // one main action, the rest small (1.8 "Less, clearer")
        h("button", { type: "button", class: "btn sm", onclick: () => fileSheet(item, "kind") }, t("inbox.fileAs")),
        h("button", { type: "button", class: "btn sm", onclick: () => fileSheet(item, "cast") }, t("inbox.linkChar")),
        h("button", { type: "button", class: "btn sm danger ghost", onclick: () => discard(item) }, t("inbox.discard"))));
    swipe(el, item);
    return el;
  }
  // Swipe toward the reading direction files it, the other way discards. Same actions as the buttons. With reduced motion the card stays put.
  function swipe(el, item) {
    let x0 = 0, y0 = 0, dx = 0, on = false, locked = false;
    const reset = () => { on = locked = false; dx = 0; el.style.transform = ""; el.classList.remove("swiping"); };
    el.addEventListener("pointerdown", (e) => { if ((e.button && e.button !== 0) || e.target.closest("button, a, input, textarea, code")) return; x0 = e.clientX; y0 = e.clientY; dx = 0; on = true; });
    el.addEventListener("pointermove", (e) => {
      if (!on) return;
      dx = e.clientX - x0;
      if (!locked && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(e.clientY - y0) * 1.5) { locked = true; try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ } el.classList.add("swiping"); }
      if (locked && !reduced()) el.style.transform = `translateX(${Math.max(-140, Math.min(140, dx))}px)`;
    });
    el.addEventListener("pointerup", () => { const go = locked && Math.abs(dx) >= SWIPE, fwd = (isRtl() ? -dx : dx) > 0; reset(); if (go) { if (fwd) fileSheet(item, "kind"); else discard(item); } });
    el.addEventListener("pointercancel", reset);
  }

  async function draw() {
    const items = await db.inboxItems();
    const note = h("button", { type: "button", class: "btn", id: "jot-open", onclick: () => quickNote(redraw) }, t("inbox.jot"));
    if (!items.length) { host.replaceChildren(h("div", { class: "empty card" }, h("h2", {}, t("inbox.empty")), h("p", { class: "muted" }, t("inbox.hint")), note)); return; }
    host.replaceChildren(h("p", { class: "narrator", id: "loose-count", role: "status" }, t("inbox.waiting", { n: items.length })), h("p", { class: "hint" }, t("inbox.swipeHint")), ...items.map((it, i) => card(it, i + 1, items.length)), note, h("p", { class: "hint" }, t("inbox.hint")));
  }
  await draw();
  root.append(host);
  return root;
}
