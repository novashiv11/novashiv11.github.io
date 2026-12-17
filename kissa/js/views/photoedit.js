// The "Photos" part of the page form: add up to 4 photos (re-encoded on this phone, location data removed), caption them, remove them.
// Nothing is stored until the page is saved: commit() writes the new photos, finish() removes the ones taken off, rollback() undoes a failed save.
import * as M from "../model.js";
import * as db from "../db.js";
import { h } from "../ui.js";
import { t } from "../i18n.js";
import { processFile, urlFor } from "../photos.js";
import { MAX_PER_PAGE, MAX_CAPTION } from "../photoutil.js";

const ERR = { "too-big": "photo.tooBig", "not-image": "photo.notImage", unreadable: "photo.unreadable" };

/** `files`: raw pictures to take in right away (from a loose page): they are re-encoded here, like any picked photo. */
export async function photoEditor({ ids = [], files = [], onChange }) {
  const items = []; // {id, row, url, caption, isNew}
  for (const id of ids) {
    const row = await db.getPhoto(id).catch(() => null);
    if (row) items.push({ id, row, url: urlFor(row.thumb), caption: row.caption || "", isNew: false });
  }
  const removed = [], added = [];
  const status = h("p", { class: "hint", role: "status", id: "photo-status" });
  const list = h("ul", { class: "photo-edit" });
  const input = h("input", { type: "file", accept: "image/*", multiple: true, class: "sr-only", id: "photo-file", tabindex: "-1", "aria-label": t("photo.add"), onchange: async (ev) => {
    const files = [...ev.target.files]; ev.target.value = "";
    await addFiles(files);
  } });
  const addBtn = h("button", { type: "button", class: "btn", id: "photo-add", onclick: () => input.click() });
  const draw = () => {
    list.replaceChildren(...items.map((it, i) => h("li", { class: "photo-item" },
      it.url ? h("img", { class: "photo-thumb", src: it.url, alt: t("photo.n", { n: i + 1 }) }) : h("span", { class: "photo-thumb" }),
      h("div", { class: "grow stack" },
        h("label", { class: "small muted", for: `photo-cap-${it.id}` }, t("photo.captionFor", { n: i + 1 })),
        h("input", { type: "text", id: `photo-cap-${it.id}`, class: "photo-cap", maxlength: MAX_CAPTION, value: it.caption, autocomplete: "off", placeholder: t("photo.captionPh"), oninput: (e) => { it.caption = e.target.value; onChange && onChange(); } })),
      h("button", { type: "button", class: "icon-btn photo-remove", "aria-label": t("photo.remove", { n: i + 1 }), onclick: () => { const [gone] = items.splice(i, 1); if (!gone.isNew) removed.push(gone.id); else added.splice(added.indexOf(gone), 1); onChange && onChange(); draw(); } }, "×"))));
    addBtn.textContent = items.length ? t("photo.addMore", { n: items.length, max: MAX_PER_PAGE }) : t("photo.add");
    addBtn.disabled = items.length >= MAX_PER_PAGE;
  };
  async function addFiles(files) {
    if (!files.length) return;
    status.textContent = "";
    const room = MAX_PER_PAGE - items.length, over = files.length > room;
    let made = 0, problem = "";
    for (const f of files.slice(0, Math.max(0, room))) {
      addBtn.disabled = true; addBtn.textContent = t("photo.preparing");
      try {
        const r = await processFile(f);
        const it = { id: M.newId(), row: { blob: r.blob, thumb: r.thumb, w: r.w, h: r.h }, url: urlFor(r.thumb), caption: "", isNew: true };
        items.push(it); added.push(it); made++;
      } catch (e) { problem = t(ERR[e && e.message] || "photo.unreadable"); }
    }
    if (made) { db.persist().catch(() => {}); onChange && onChange(); }
    status.textContent = [made ? t("photo.done") : "", problem, over ? t("photo.max", { max: MAX_PER_PAGE }) : ""].filter(Boolean).join(" ");
    draw();
  }
  draw();
  const ready = files.length ? addFiles(files) : Promise.resolve();
  const el = h("fieldset", { class: "fieldset photos" }, h("legend", {}, t("photo.title")),
    list, h("div", { class: "row" }, addBtn, input), h("p", { class: "hint" }, t("photo.privacy")), status);
  return {
    el, count: () => items.length,
    /** Write new photos and caption changes; returns the page's photoIds in order. */
    async commit(entryId) {
      await ready;
      const now = new Date().toISOString(), rows = [];
      for (const it of items) {
        if (it.isNew) rows.push({ id: it.id, entryId, blob: it.row.blob, thumb: it.row.thumb, w: it.row.w, h: it.row.h, caption: it.caption.trim(), createdAt: now });
        else if ((it.row.caption || "") !== it.caption.trim()) rows.push({ ...it.row, caption: it.caption.trim() });
      }
      if (rows.length) await db.putPhotos(rows);
      return items.map((i) => i.id);
    },
    /** After the page saved: the photos taken off are deleted. */
    async finish() { await db.delPhotos(removed); },
    /** The page failed to save: the photos written for it are deleted again. */
    async rollback() { await db.delPhotos(added.map((i) => i.id)); },
  };
}
