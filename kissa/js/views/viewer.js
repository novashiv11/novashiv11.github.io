// Full-screen photo viewer: swipe, arrow keys (mirrored in right-to-left languages), Escape, a close button, the caption below.
// Each picture's alt text is "<page title>, photo N". Loaded only when a photo is tapped.
import * as db from "../db.js";
import { h } from "../ui.js";
import { t, isRtl } from "../i18n.js";
import { photoUrl } from "../photoview.js";

export async function openViewer({ ids, start = 0, title = "" }) {
  const rows = (await Promise.all(ids.map((id) => db.getPhoto(id).catch(() => null)))).filter(Boolean);
  if (!rows.length) return null;
  const rtl = isRtl(), prev = document.activeElement;
  let i = Math.min(Math.max(0, start), rows.length - 1), gen = 0;
  const img = h("img", { class: "pv-img", alt: "", draggable: "false" });
  const cap = h("p", { class: "pv-cap", "aria-live": "polite" }), count = h("p", { class: "pv-count", dir: "ltr", "aria-hidden": "true" });
  const dlg = h("dialog", { class: "photo-viewer", "aria-label": t("photo.viewer") });
  const close = () => { if (dlg.open) dlg.close(); };
  const go = (n) => { if (n < 0 || n >= rows.length || n === i) return; i = n; show(); };
  const btn = (cls, label, fn, glyph) => h("button", { type: "button", class: `pv-btn ${cls}`, "aria-label": label, onclick: fn }, h("span", { "aria-hidden": "true" }, glyph));
  async function show() {
    const my = ++gen, row = rows[i];
    img.alt = t("photo.alt", { title, n: i + 1 });
    cap.textContent = row.caption || ""; cap.hidden = !row.caption;
    count.textContent = `${i + 1} / ${rows.length}`;
    nextB.hidden = i >= rows.length - 1; prevB.hidden = i <= 0;
    const u = await photoUrl(row.id, "blob");
    if (my === gen && u) img.src = u;
  }
  const prevB = btn("pv-prev", t("photo.prev"), () => go(i - 1), "‹");
  const nextB = btn("pv-next", t("photo.next"), () => go(i + 1), "›");
  const closeB = btn("pv-close", t("common.close"), close, "×");
  let x0 = null;
  dlg.addEventListener("pointerdown", (e) => { x0 = e.clientX; });
  dlg.addEventListener("pointerup", (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 48) go(dx < 0 !== rtl ? i + 1 : i - 1); });
  dlg.addEventListener("keydown", (e) => {
    const fwd = rtl ? "ArrowLeft" : "ArrowRight", back = rtl ? "ArrowRight" : "ArrowLeft";
    if (e.key === fwd) { e.preventDefault(); go(i + 1); } else if (e.key === back) { e.preventDefault(); go(i - 1); }
  });
  const away = () => close();
  window.addEventListener("hashchange", away); window.addEventListener("popstate", away);
  dlg.addEventListener("close", () => { window.removeEventListener("hashchange", away); window.removeEventListener("popstate", away); dlg.remove(); if (prev && prev.focus && document.contains(prev)) prev.focus(); });
  dlg.append(closeB, h("div", { class: "pv-stage" }, prevB, img, nextB), h("div", { class: "pv-foot" }, cap, count));
  document.body.append(dlg);
  dlg.showModal();
  show();
  closeB.focus();
  return { dlg, close };
}
