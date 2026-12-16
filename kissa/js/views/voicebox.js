// Voice notes on a page: recorded on this phone with MediaRecorder, kept as a Blob in IndexedDB, played with the browser's own <audio controls>.
// No transcription, no network. The microphone is asked for only when Record is tapped, and is released the moment recording stops:
// on Stop, at 5 minutes, when the page is hidden, when the screen changes, the language changes or the book locks.
import * as M from "../model.js";
import * as db from "../db.js";
import { h } from "../ui.js";
import { t } from "../i18n.js";
import { urlFor } from "../photos.js";
import { VOICE, pickMime, fmtLen, audioType } from "../capture.js";
import { toast, confirmSheet, fmtShort } from "../core.js";

let active = null; // the one recording in progress: { stop(why) }
const away = (why) => () => { if (active) active.stop(why); };
for (const ev of ["hashchange", "kissa-lang", "kissa-lock", "pagehide"]) window.addEventListener(ev, away("away"));
document.addEventListener("visibilitychange", () => { if (document.hidden && active) active.stop("away"); });

/** True when this browser can record audio (otherwise the Record button is not shown at all). */
export const canRecord = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && pickMime() !== null);

export async function voiceBlock(entry) {
  const can = canRecord();
  let rows = await db.voiceOf(entry.id);
  if (!can && !rows.length) return null;
  const head = h("h2", { class: "section-title" }, t("voice.title")), box = h("section", { class: "voice-block stack", "aria-label": t("voice.title") });
  const list = h("ul", { class: "voice-list" }), live = h("div", { class: "voice-live", hidden: true }), status = h("p", { class: "hint", role: "status" });
  const rec = h("button", { type: "button", class: "btn", id: "voice-rec", onclick: () => start() }, t("voice.record"));
  const draw = () => {
    head.hidden = !rows.length; box.classList.toggle("card", !!rows.length); box.classList.toggle("flat", !!rows.length); // an empty page only shows the Record button
    list.replaceChildren(...rows.map((r, i) => h("li", { class: "voice-item" },
      h("p", { class: "small muted" }, t("voice.n", { n: i + 1 }), ` · ${fmtLen(r.ms)} · ${fmtShort(M.today(r.createdAt))}`),
      h("audio", { controls: true, preload: "metadata", src: urlFor(r.blob) || null, "aria-label": t("voice.audioLabel", { n: i + 1, len: fmtLen(r.ms) }) }),
      h("button", { type: "button", class: "btn sm danger ghost voice-del", "aria-label": t("voice.delete", { n: i + 1 }), onclick: async () => {
        if (!(await confirmSheet({ title: t("voice.delQ"), text: t("voice.delText"), ok: t("voice.delOk"), danger: true }))) return;
        try { await db.del("voice", r.id); rows = rows.filter((x) => x.id !== r.id); draw(); status.textContent = t("voice.deleted"); } catch (e) { toast(M.storageErrorMessage(e)); }
      } }, t("voice.delOk")))));
    rec.disabled = rows.length >= VOICE.perPage || !!active;
    status.textContent = rows.length >= VOICE.perPage ? t("voice.full", { max: VOICE.perPage }) : status.textContent;
  };

  async function start() {
    if (active) return;
    rec.disabled = true; status.textContent = "";
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } // the permission question appears here, and only here
    catch (e) { status.textContent = t(e && e.name === "NotFoundError" ? "voice.noMic" : e && /NotAllowed|Security/.test(e.name) ? "voice.denied" : "voice.failed"); rec.disabled = false; return; }
    const release = () => stream.getTracks().forEach((x) => x.stop());
    if (!rec.isConnected || active) { release(); return; } // the screen changed while the question was open
    let mr; const chunks = [], mime = pickMime();
    try { mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); } catch { release(); status.textContent = t("voice.failed"); rec.disabled = false; return; }
    const t0 = Date.now(), timer = h("p", { class: "voice-timer", role: "timer" });
    let why = "stop", tick = 0;
    const show = () => { timer.textContent = t("voice.timer", { len: fmtLen(Date.now() - t0), max: fmtLen(VOICE.ms) }); };
    const stop = (w) => { why = w || why; clearInterval(tick); if (mr.state !== "inactive") { try { mr.stop(); } catch { release(); } } };
    active = { stop };
    mr.ondataavailable = (ev) => { if (ev.data && ev.data.size) chunks.push(ev.data); };
    mr.onerror = () => { why = "error"; stop(); };
    mr.onstop = async () => {
      release(); clearInterval(tick); active = null;
      const ms = Math.min(Date.now() - t0, VOICE.ms), type = audioType(mr.mimeType || mime), blob = new Blob(chunks, { type });
      live.hidden = true; live.replaceChildren(); rec.hidden = false;
      try {
        if (why === "error" || !blob.size) { status.textContent = t("voice.failed"); }
        else if (ms < VOICE.minMs) { status.textContent = t("voice.short"); }
        else if (blob.size > VOICE.bytes) { status.textContent = t("voice.big"); }
        else {
          const row = { id: M.newId(), entryId: entry.id, blob, mime: type, ms, createdAt: new Date().toISOString() };
          await db.put("voice", row); db.persist().catch(() => {});
          const msg = t(why === "cap" ? "voice.cap" : why === "away" ? "voice.stoppedAway" : "voice.saved", { max: fmtLen(VOICE.ms) });
          if (list.isConnected) { rows = [...rows, row]; status.textContent = msg; } else toast(msg);
        }
      } catch (e) { status.textContent = M.storageErrorMessage(e); }
      if (list.isConnected) draw();
    };
    mr.start(1000);
    rec.hidden = true; show();
    live.replaceChildren(h("p", { class: "voice-dot-line" }, h("span", { class: "voice-dot", "aria-hidden": "true" }), h("strong", {}, t("voice.recording"))), timer,
      h("button", { type: "button", class: "btn primary", id: "voice-stop", onclick: () => stop("stop") }, t("voice.stop")));
    live.hidden = false; status.textContent = t("voice.started");
    tick = setInterval(() => { show(); if (Date.now() - t0 >= VOICE.ms) stop("cap"); }, 250);
    live.querySelector("#voice-stop").focus();
  }
  draw();
  box.append(head, list, live, can ? h("div", { class: "row" }, rec) : null, can ? h("p", { class: "hint" }, t("voice.privacy")) : null, status);
  return box;
}
