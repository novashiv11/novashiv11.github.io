import * as M from "../model.js";
import * as db from "../db.js";
import { CHANGELOG, VERSION } from "../changelog.js";
import { h, sheet, field } from "../ui.js";
import * as Seal from "../seal.js";
import { privacyCard } from "./lock.js";
import { t, LANGS, localeId } from "../i18n.js";
import { setLang, savedPref, setGender, savedGender } from "../lang.js";
import { term, TERMS } from "../term.js";
import { showTour } from "../tour.js";
import { leadOf } from "../people.js";
import { store, load, toast, confirmSheet, fmtDate, setLight, applyTheme } from "../core.js";

export { applyTheme };
const mb = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

export default async function more() {
  const d = M.today();
  const root = h("div", { class: "stack" }, h("header", { class: "page-head" }, h("h1", {}, t("more.title")), h("p", { class: "plain" }, t("head.more"))));
  // Four collapsible groups; Privacy starts open, and each group remembers whether you left it open.
  const openSet = new Set(String(await db.getSetting("moreOpen", "privacy")).split(",").filter(Boolean));
  const G = {}, GROUPS = {};
  for (const id of ["look", "privacy", "backup", "about"]) {
    G[id] = h("div", { class: "group-body stack" });
    const det = h("details", { class: "group", id: `g-${id}`, open: openSet.has(id) }, h("summary", {}, h("span", {}, t(`more.g.${id}`)), h("span", { class: "chev dir-icon", "aria-hidden": "true" }, "›")), G[id]);
    det.addEventListener("toggle", () => { if (det.open) openSet.add(id); else openSet.delete(id); db.setSetting("moreOpen", [...openSet].join(",")).catch(() => {}); });
    GROUPS[id] = det; root.append(det);
  }
  // language (first, so anyone can find it in any language)
  const pref = await savedPref();
  G.look.append(h("fieldset", { class: "seg lang" }, h("legend", {}, t("lang.title")), h("div", { class: "opts" }, [["auto", t("lang.auto")], ...LANGS.map((l) => [l.id, l.name])].map(([v, name]) =>
    h("label", {}, h("input", { type: "radio", name: "lang", value: v, checked: pref === v, onchange: async () => { try { await setLang(v); } catch (err) { toast(M.storageErrorMessage(err)); } } }), h("span", { lang: v === "auto" ? null : v === "hinglish" ? "hi-Latn" : v }, name)))),
    h("p", { class: "hint" }, t("lang.help"))));
  // how the narrator calls the reader
  const gender = await savedGender();
  G.look.append(h("fieldset", { class: "seg gender" }, h("legend", {}, t("more.genderTitle")), h("div", { class: "opts" }, [["neutral", t("more.genderNeutral")], ["he", t("more.genderHe")], ["she", t("more.genderShe")]].map(([v, name]) =>
    h("label", {}, h("input", { type: "radio", name: "gender", value: v, checked: gender === v, onchange: async () => { try { await setGender(v); } catch (err) { toast(M.storageErrorMessage(err)); } } }), h("span", {}, name)))),
    h("p", { class: "hint" }, t("more.genderHelp"))));
  // bind / restore
  const last = await db.getSetting("lastBackup", null);
  const lastLine = h("p", { class: "muted small" }, lastText(last));
  function lastText(v) { return v ? `${t("more.last", { date: fmtDate(M.today(v)) })}${M.today(v) === d ? ` · ${t("more.today")}` : ""}` : t("more.notBound"); }
  const run = async (obj, mode) => {
    try { const r = await db.importBackup(obj, { mode }); await load(); toast(t("more.restored", { e: r.entries, c: r.cast }) + (r.photos ? ` ${t("more.restoredPhotos", { n: r.photos })}` : "") + (r.voice ? ` ${t("more.restoredVoice", { n: r.voice })}` : "") + (r.inbox ? ` ${t("more.restoredInbox", { n: r.inbox })}` : "") + (r.skipped ? ` ${t("more.skipped", { n: r.skipped })}` : "")); setLight(); } catch (err) { toast(M.storageErrorMessage(err, t("more.wrongFile"))); }
  };
  const proceed = (obj, size = 0) => {
    if (!obj || obj.app !== "kissa") { toast(t("more.wrongFile")); return; }
    if (!["photos", "voice", "inbox"].some((k) => Array.isArray(obj[k]) && obj[k].length) && size > M.BACKUP_LIMITS.bytes * 1.4) { toast(t("more.tooBig")); return; }
    const rows = (Array.isArray(obj.entries) ? obj.entries.length : 0) + (Array.isArray(obj.cast) ? obj.cast.length : 0);
    if (rows > M.BACKUP_LIMITS.rows) { toast(t("more.tooBig")); return; }
    sheet((close) => h("div", { class: "stack" }, h("h2", { class: "serif" }, t("more.how")),
      h("button", { type: "button", class: "btn primary block", onclick: () => { close(); run(obj, "merge"); } }, t("more.merge")),
      h("button", { type: "button", class: "btn danger block", onclick: async () => { close(); if (await confirmSheet({ title: t("more.replaceQ"), text: t("more.replaceText"), ok: t("more.replaceOk"), danger: true })) run(obj, "replace"); } }, t("more.replace")),
      h("button", { type: "button", class: "btn ghost block", onclick: close }, t("common.cancel"))), { label: t("more.how") });
  };
  // A sealed file asks for its passphrase; a wrong one changes nothing.
  const askPass = (text, size) => sheet((close) => {
    const pass = h("input", { type: "password", autocomplete: "off", autocapitalize: "off", spellcheck: "false", id: "open-pass" });
    const err = h("p", { class: "error", role: "alert", id: "open-err" });
    const go = h("button", { type: "submit", class: "btn primary" }, t("more.open.go"));
    const form = h("form", { class: "stack", novalidate: true }, h("h2", { class: "serif" }, t("more.open.title")), h("p", { class: "muted" }, t("more.open.text")),
      field(t("more.seal.pass"), pass).el, err, h("div", { class: "actions" }, h("button", { type: "button", class: "btn ghost", onclick: close }, t("common.cancel")), go));
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault(); if (go.disabled || !pass.value) return;
      go.disabled = true; err.textContent = "";
      try {
        const obj = await Seal.open(text, pass.value, { maxBytes: M.BACKUP_LIMITS.photoBytes });
        pass.value = ""; close(); proceed(obj, size);
      } catch (e) {
        pass.value = "";
        if (e.message === "bad-pass" || e.message === "need-pass") { err.textContent = t("more.open.wrong"); go.disabled = false; pass.focus(); }
        else { close(); toast(e.message === "too-big" ? t("more.tooBig") : t("more.wrongFile")); }
      }
    });
    setTimeout(() => pass.focus(), 50);
    return form;
  }, { label: t("more.open.title") });
  const file = h("input", { type: "file", accept: "application/json,.json,.kissa", class: "sr-only", id: "restore-file", tabindex: "-1", "aria-label": t("more.restore"), onchange: async (ev) => {
    const f = ev.target.files[0]; ev.target.value = ""; if (!f) return;
    if (f.size > M.BACKUP_LIMITS.photoBytes * 1.4) { toast(t("more.tooBig")); return; }
    let text, obj; try { text = await f.text(); obj = JSON.parse(text); } catch { toast(t("more.wrongFile")); return; }
    if (Seal.isSealed(obj)) askPass(text, f.size); else proceed(obj, f.size);
  } });
  const download = (blob, name) => {
    const url = URL.createObjectURL(blob);
    const a = h("a", { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const stamp = async () => { const iso = new Date().toISOString(); await db.setSetting("lastBackup", iso); lastLine.textContent = lastText(iso); };
  // Bind a copy: sealed by default (a plain JSON copy is readable by anyone who finds it).
  const bindSheet = () => sheet((close) => {
    const canSeal = !!(globalThis.crypto && globalThis.crypto.subtle);
    let on = canSeal;
    const p1 = h("input", { type: "password", autocomplete: "new-password", autocapitalize: "off", spellcheck: "false", id: "seal-pass" });
    const p2 = h("input", { type: "password", autocomplete: "new-password", autocapitalize: "off", spellcheck: "false", id: "seal-pass2" });
    const meter = h("p", { class: "hint seal-meter", role: "status", "data-level": "0" }, t("more.seal.s0"));
    const mism = h("p", { class: "error", role: "alert", hidden: true }, t("more.seal.mismatch"));
    const sure = h("input", { type: "checkbox", id: "seal-sure" });
    const toggle = h("input", { type: "checkbox", id: "seal-on", checked: on, disabled: !canSeal });
    const passF = field(t("more.seal.pass"), p1).el; passF.append(meter);
    const sealBox = h("div", { class: "stack" }, passF, field(t("more.seal.pass2"), p2).el, mism,
      h("div", { class: "field check" }, sure, h("label", { for: "seal-sure" }, t("more.seal.understand"))));
    let withPhotos = true;
    const photoBox = h("fieldset", { class: "seg photo-choice", hidden: true }, h("legend", {}, t("photo.backupTitle")));
    db.backupEstimate().then((est) => {
      if (!est.media) return; // photos, voice notes or the photos of loose pages
      const opt = (v, label, sizeText) => h("label", {}, h("input", { type: "radio", name: "bk-photos", value: v, checked: (v === "with") === withPhotos, onchange: () => { withPhotos = v === "with"; } }), h("span", {}, `${label} · ${sizeText}`));
      photoBox.append(h("div", { class: "opts" }, opt("with", t("photo.backupWith", { n: est.media }), t("photo.about", { size: mb(est.withPhotos) })), opt("without", t("photo.backupWithout"), t("photo.about", { size: mb(est.plain) }))));
      photoBox.hidden = false;
    }).catch(() => {});
    const warn = h("p", { class: "seal-warn", role: "note", hidden: on }, canSeal ? t("more.seal.plainWarn") : `${t("more.seal.noCrypto")} ${t("more.seal.plainWarn")}`);
    const go = h("button", { type: "button", class: "btn primary" });
    const refresh = () => {
      const lv = Seal.strength(p1.value);
      meter.textContent = t(`more.seal.s${lv}`); meter.dataset.level = String(lv);
      const differ = !!p2.value && p1.value !== p2.value; mism.hidden = !differ;
      sealBox.hidden = !on; warn.hidden = on;
      go.textContent = on ? t("more.seal.go") : t("more.seal.goPlain");
      go.disabled = on && !(lv > 0 && p1.value === p2.value && sure.checked);
    };
    toggle.addEventListener("change", () => { on = toggle.checked; refresh(); });
    for (const el of [p1, p2, sure]) el.addEventListener("input", refresh);
    go.addEventListener("click", async () => {
      go.disabled = true;
      try {
        const data = await db.exportBackup({ photos: withPhotos });
        if (on) {
          go.textContent = t("more.seal.sealing");
          const text = await Seal.seal(data, p1.value);
          download(new Blob([text], { type: "application/octet-stream" }), `kissa-${d}.kissa`);
        } else download(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }), `kissa-backup-${d}.json`);
        p1.value = ""; p2.value = "";
        await stamp(); close(); toast(on ? t("more.sealed") : t("more.bound"));
      } catch (err) { go.disabled = false; refresh(); toast(M.storageErrorMessage(err)); }
    });
    refresh();
    setTimeout(() => (canSeal ? p1 : go).focus(), 50);
    return h("div", { class: "stack" }, h("h2", { class: "serif" }, t("more.seal.title")),
      h("div", { class: "field check" }, toggle, h("label", { for: "seal-on" }, t("more.seal.on"))), h("p", { class: "muted small" }, t("more.seal.help")),
      photoBox, sealBox, warn, h("div", { class: "actions" }, h("button", { type: "button", class: "btn ghost", onclick: close }, t("common.cancel")), go));
  }, { label: t("more.seal.title") });
  G.backup.append(h("section", { class: "card stack" }, h("h2", { class: "section-title" }, t("more.book")), h("p", { class: "muted" }, t("more.bookHelp")),
    h("button", { type: "button", class: "btn primary", onclick: bindSheet }, t("more.bind")),
    h("button", { type: "button", class: "btn", onclick: () => file.click() }, t("more.restore")), file, lastLine));
  // print a volume as a book
  const years = [...new Set([M.today().slice(0, 4), ...store.entries.filter((e) => !e.status || e.status === "happened").map((e) => e.date.slice(0, 4))])].sort().reverse();
  const yearSel = h("select", { id: "print-year" }, years.map((y) => h("option", { value: y }, y)));
  G.backup.append(h("section", { class: "card stack" }, h("h2", { class: "section-title" }, t("more.print")), h("p", { class: "muted" }, t("more.printHelp")),
    field(t("more.printYear"), yearSel).el, h("button", { type: "button", class: "btn", onclick: () => { location.hash = `#/print/${yearSel.value}`; } }, t("more.printGo"))));
  G.privacy.append(await privacyCard({ backup: bindSheet }));
  // theme
  const theme = await db.getSetting("theme", "system");
  G.look.append(h("fieldset", { class: "seg" }, h("legend", {}, t("more.theme")), h("div", { class: "opts" }, M.THEMES.map((v) =>
    h("label", {}, h("input", { type: "radio", name: "theme", value: v, checked: theme === v, onchange: async () => { applyTheme(v); try { await db.setSetting("theme", v); } catch (err) { toast(M.storageErrorMessage(err)); } } }), h("span", {}, t(`more.theme.${v}`))))),
    h("p", { class: "hint" }, t("more.themeHelp"))));
  // dates of the people in your book, shown gently on Today (0 = on the day only)
  const lead = leadOf(await db.getSetting("peopleLead", 0));
  const leadSel = h("select", { id: "people-lead", onchange: async (e) => { try { await db.setSetting("peopleLead", Number(e.target.value)); } catch (err) { toast(M.storageErrorMessage(err)); } } },
    [0, 1, 2, 3, 4, 5, 6, 7].map((n) => h("option", { value: n, selected: n === lead }, n === 0 ? t("people.set.0") : t("people.set.n", { n }))));
  G.look.append(h("div", { class: "stack" }, field(t("people.set.label"), leadSel, { hint: t("people.set.help") }).el));
  // storage
  const stor = h("section", { class: "card stack" }, h("h2", { class: "section-title" }, t("more.storage")));
  const drawStor = async () => {
    await db.gcPhotos().catch(() => 0);
    const ps = await db.photoStats().catch(() => ({ count: 0, bytes: 0 })), vs = await db.voiceStats().catch(() => ({ count: 0, bytes: 0 }));
    const persisted = await db.isPersisted(), est = await db.estimate(), note = h("p", { class: "muted small", role: "status" });
    stor.replaceChildren(h("h2", { class: "section-title" }, t("more.storage")), h("p", {}, persisted ? t("more.kept") : t("more.maybeCleared")),
      persisted ? null : h("button", { type: "button", class: "btn", onclick: async () => { const ok = await db.persist(); if (ok) drawStor(); else note.textContent = t("more.persistNo"); } }, t("more.keep")),
      est && est.quota ? h("p", { class: "muted small" }, t("more.usage", { used: mb(est.usage), quota: mb(est.quota) })) : null,
      h("p", { class: "muted small", id: "photo-stats" }, t("photo.stats", { n: ps.count, size: mb(ps.bytes) })),
      h("p", { class: "muted small", id: "voice-stats" }, t("voice.stats", { n: vs.count, size: mb(vs.bytes) })), note);
  };
  await drawStor();
  G.backup.append(stor);
  // revisions
  const rev = h("section", { class: "card stack", id: "revisions", tabindex: "-1" });
  let all = false;
  const drawRev = () => rev.replaceChildren(h("h2", { class: "section-title" }, t("more.revisions")),
    localeId() === "en" ? null : h("p", { class: "muted small" }, t("more.revisionsNote")),
    ...(all ? CHANGELOG : CHANGELOG.slice(0, 3)).map((c) => { const own = c.tr && c.tr[localeId()], x = own || c; return h("div", {}, h("h3", {}, t("more.revision", { v: c.v, date: fmtDate(c.date) }), " · ", h("span", { dir: "auto" }, x.title)), x.lines.map((l) => (own ? h("p", { class: "narrator", dir: "auto" }, l) : h("p", { class: "narrator", lang: "en", dir: "ltr" }, l)))); }),
    !all && CHANGELOG.length > 3 ? h("button", { type: "button", class: "btn ghost sm", onclick: () => { all = true; drawRev(); } }, t("more.showAll")) : null);
  drawRev();
  G.about.append(rev);
  G.about.append(h("section", { class: "card stack glossary" }, h("h2", { class: "section-title" }, t("term.glossary")), h("p", { class: "muted small" }, t("term.glossaryHelp")),
    h("ul", { class: "terms" }, TERMS.map((id) => h("li", {}, term(id)))),
    h("p", { class: "muted small" }, t("tour.replayHelp")), h("button", { type: "button", class: "btn", onclick: showTour }, t("tour.replay"))));
  G.privacy.append(h("section", { class: "card stack" }, h("h2", { class: "section-title" }, t("more.privacy")), h("p", {}, t("more.privacy1")), h("p", {}, t("more.privacy2"))));
  G.about.append(h("section", { class: "card stack" }, h("h2", { class: "section-title" }, t("more.about")), Array.from({ length: 12 }, (_, i) => h("p", { class: i === 11 ? "narrator" : "" }, t(`about.${i + 1}`))), h("p", { class: "muted small" }, t("about.credit"), " ", h("button", { type: "button", class: "linklike", onclick: () => { GROUPS.about.open = true; all = true; drawRev(); rev.scrollIntoView({ block: "start" }); rev.focus({ preventScroll: true }); } }, t("more.howMade"))),
    h("p", { class: "muted small" }, t("more.version", { v: VERSION }))));
  // close the book
  G.privacy.append(h("section", { class: "card stack" }, h("h2", { class: "section-title" }, t("more.close")), h("p", { class: "muted" }, t("more.closeHelp")),
    h("button", { type: "button", class: "btn danger ghost", onclick: () => {
      const inp = h("input", { type: "text", autocomplete: "off", autocapitalize: "off" });
      const ok = h("button", { type: "button", class: "btn danger", disabled: true }, t("more.closeOk"));
      inp.addEventListener("input", () => { ok.disabled = inp.value !== "CLOSE"; });
      sheet((close) => {
        ok.addEventListener("click", async () => {
          try {
            await db.clearAll();
            try { if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch { /* ignore */ }
            if (self.caches) for (const k of await caches.keys()) await caches.delete(k);
            try { localStorage.clear(); } catch { /* ignore */ }
            await load(); applyTheme("system"); setLight(); close(); toast(t("more.closed")); location.hash = "#/";
          } catch (err) { toast(M.storageErrorMessage(err)); }
        });
        return h("div", { class: "stack" }, h("h2", { class: "serif" }, t("more.closeQ")), h("p", { class: "muted" }, t("more.closeText")), h("p", { class: "muted" }, t("photo.closeNote")), field(t("more.closeType"), inp).el,
          h("div", { class: "actions" }, h("button", { type: "button", class: "btn ghost", onclick: close }, t("common.cancel")), ok));
      }, { label: t("more.closeQ") });
    } }, t("more.close"))));
  return root;
}
