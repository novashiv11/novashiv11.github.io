// Kissa: showing stored photos. Thumbnails load lazily (only when they scroll into view) and only while the book is unlocked.
import * as db from "./db.js";
import { urlOfPhoto } from "./photos.js";
import { h } from "./ui.js";

const url = (id, which) => urlOfPhoto((x) => db.getPhoto(x), id, which);
export const photoUrl = url;

let io = null;
const watch = (img, id) => {
  const go = () => url(id, "thumb").then((u) => { if (u && img.isConnected) img.src = u; }).catch(() => {});
  if (typeof IntersectionObserver === "undefined") { go(); return; }
  io = io || new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { io.unobserve(e.target); e.target._go(); } }, { rootMargin: "200px" });
  img._go = go; io.observe(img);
};

/** A thumbnail <img> for a stored photo (empty alt: the surrounding link or text names it). */
export function thumbImg(id, { cls = "photo-thumb", alt = "" } = {}) {
  const img = h("img", { class: cls, alt, decoding: "async", draggable: "false" });
  watch(img, id);
  return img;
}
