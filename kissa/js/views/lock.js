// Lock Kissa: controller (state, auto-lock, privacy cover), the lock screen, and the Privacy card for Backstage.
// While locked, app.js renders only lockScreen(): no view runs, and the in-memory book is emptied. The passphrase-like secrets
// (PIN) are never stored, only a PBKDF2 hash + salt. Settings: lockPin, lockKey (JSON strings), lockAfter, lockFails, lockUntil.
import * as db from "../db.js";
import * as M from "../model.js";
import * as L from "../lock.js";
import { toB64 } from "../seal.js";
import { h, sheet, field } from "../ui.js";
import { t } from "../i18n.js";
import { coverSvg } from "./today.js";
import { store, load, toast, confirmSheet, setLight } from "../core.js";

const S = { pin: null, key: null, after: 5, locked: false, hiddenAt: null, cover: null, watching: false };
export const isLocked = () => S.locked;
export const lockOn = () => !!(S.pin || S.key);
const json = (v) => { try { const o = JSON.parse(v); return o && typeof o === "object" ? o : null; } catch { return null; } };

async function readCfg() {
  S.pin = json(await db.getSetting("lockPin", null));
  S.key = json(await db.getSetting("lockKey", null));
  const a = await db.getSetting("lockAfter", 5);
  S.after = L.AFTER_MINUTES.includes(a) ? a : 5;
}
/** Read the lock settings; the book starts locked when a lock is on. Call before loading any pages. */
export async function initLock() { await readCfg(); S.locked = lockOn(); return S.locked; }

const emit = (name) => window.dispatchEvent(new CustomEvent(name));
/** Lock now: close sheets and toasts, empty the book from memory, and tell the shell to show the lock screen. */
export function lockNow() {
  if (!lockOn() || S.locked) return;
  S.locked = true;
  for (const d of document.querySelectorAll("dialog")) { try { d.close(); } catch { /* ignore */ } d.remove(); }
  for (const el of document.querySelectorAll(".toast")) el.remove();
  store.entries = []; store.cast = [];
  emit("kissa-lock");
}
async function unlock() {
  await load(); S.locked = false; S.hiddenAt = null; setLight(); emit("kissa-unlock");
}

const coverEl = () => coverSvg({ seed: "locked", palette: ["#efe6d2", "#b9b4ff", "#34317c"], density: 0.35, motifs: [], title: "Kissa", subtitle: "" });
function showCover() {
  if (!lockOn() || S.cover) return;
  S.cover = h("div", { class: "privacy-cover", "aria-hidden": "true" }, coverEl());
  document.body.append(S.cover);
}
function hideCover() { if (S.cover) { S.cover.remove(); S.cover = null; } }
/** Auto-lock and the app-switcher cover. Idempotent. */
export function watchLock() {
  if (S.watching) return; S.watching = true;
  const away = () => { if (S.hiddenAt === null) S.hiddenAt = Date.now(); showCover(); };
  const back = () => {
    hideCover();
    if (lockOn() && !S.locked && S.hiddenAt !== null && L.shouldLock(S.hiddenAt, Date.now(), S.after)) lockNow();
    S.hiddenAt = null;
  };
  document.addEventListener("visibilitychange", () => (document.visibilityState === "hidden" ? away() : back()));
  window.addEventListener("pagehide", away);
  window.addEventListener("pageshow", back);
}

// ---------- phone unlock (WebAuthn) ----------
const rpIdOk = () => !/^[\d.]+$|:/.test(location.hostname);
export async function phoneAvailable() {
  try { return rpIdOk() && !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; }
}
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function registerPhone() {
  const cred = await navigator.credentials.create({ publicKey: {
    rp: { name: "Kissa", id: location.hostname }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "kissa", displayName: "Kissa" },
    challenge: crypto.getRandomValues(new Uint8Array(32)), pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" }, attestation: "none", timeout: 60000 } });
  const r = cred && cred.response, spki = r && r.getPublicKey && r.getPublicKey(), alg = r && r.getPublicKeyAlgorithm && r.getPublicKeyAlgorithm();
  if (!spki || (alg !== -7 && alg !== -257)) throw new Error("no-key");
  return { id: L.toB64u(new Uint8Array(cred.rawId)), alg, spki: toB64(new Uint8Array(spki)) };
}
async function unlockWithPhone() {
  const challenge = L.newChallenge();
  const cred = await navigator.credentials.get({ publicKey: { challenge: bytes(challenge), rpId: location.hostname, userVerification: "required", timeout: 60000,
    allowCredentials: [{ type: "public-key", id: bytes(S.key.id) }] } });
  const r = cred.response, b = (buf) => L.toB64u(new Uint8Array(buf));
  await L.verifyAssertion({ key: S.key, challenge, origin: location.origin, rpId: location.hostname,
    assertion: { authenticatorData: b(r.authenticatorData), clientDataJSON: b(r.clientDataJSON), signature: b(r.signature) } });
}

// ---------- erase (forgot the PIN, no phone unlock) ----------
function closeBookSheet() {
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
        close(); location.hash = "#/"; location.reload();
      } catch (err) { toast(M.storageErrorMessage(err)); }
    });
    return h("div", { class: "stack" }, h("h2", { class: "serif" }, t("more.closeQ")), h("p", { class: "muted" }, t("lock.forgotText")), field(t("more.closeType"), inp).el,
      h("div", { class: "actions" }, h("button", { type: "button", class: "btn ghost", onclick: close }, t("common.cancel")), ok));
  }, { label: t("more.closeQ") });
}

// ---------- the lock screen ----------
export function lockScreen() {
  const root = h("section", { class: "lock-screen", "aria-labelledby": "lock-h" });
  const msg = h("p", { class: "error lock-msg", role: "alert" });
  root.append(h("div", { class: "lock-cover" }, coverEl()), h("h1", { id: "lock-h" }, t("lock.title")), h("p", { class: "narrator" }, t("lock.sub")));
  let timer = null;
  if (S.key) {
    const btn = h("button", { type: "button", class: "btn primary block", id: "lock-phone", onclick: async () => {
      btn.disabled = true; msg.textContent = "";
      try { await unlockWithPhone(); await unlock(); } catch { msg.textContent = t("lock.phoneFail"); btn.disabled = false; }
    } }, t("lock.phone"));
    root.append(btn);
  }
  if (S.pin) {
    const inp = h("input", { type: "password", id: "lock-pin", inputmode: "numeric", pattern: "[0-9]*", maxlength: 8, autocomplete: "off", autocapitalize: "off", spellcheck: "false" });
    const go = h("button", { type: "submit", class: S.key ? "btn block" : "btn primary block" }, t("lock.go"));
    const form = h("form", { class: "stack lock-form", novalidate: true }, field(t("lock.pin"), inp).el, go);
    let busy = false;
    const gate = async () => {
      const until = Number(await db.getSetting("lockUntil", 0)) || 0, left = Math.ceil((until - Date.now()) / 1000);
      if (left > 0) {
        inp.disabled = go.disabled = true; msg.textContent = t("lock.wait", { s: left });
        clearTimeout(timer); timer = setTimeout(gate, 1000);
      } else { inp.disabled = go.disabled = false; if (msg.dataset.wait) { msg.textContent = ""; delete msg.dataset.wait; } }
      if (left > 0) msg.dataset.wait = "1";
    };
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault(); if (busy || inp.disabled) return; busy = true;
      try {
        const pin = inp.value; inp.value = "";
        if (await L.pinCheck(pin, S.pin)) { await db.setSetting("lockFails", 0); await db.setSetting("lockUntil", 0); await unlock(); return; }
        const fails = (Number(await db.getSetting("lockFails", 0)) || 0) + 1, wait = L.waitSeconds(fails);
        await db.setSetting("lockFails", fails);
        if (wait) await db.setSetting("lockUntil", Date.now() + wait * 1000);
        msg.textContent = t("lock.wrong"); await gate(); if (!wait) inp.focus();
      } catch { msg.textContent = t("lock.wrong"); }
      busy = false;
    });
    root.append(form, msg); gate();
  } else root.append(msg);
  if (!S.key) root.append(h("p", { class: "muted small" }, t("lock.forgot"), " ", h("button", { type: "button", class: "linklike", onclick: closeBookSheet }, t("lock.forgotBtn"))));
  setTimeout(() => { const f = root.querySelector("#lock-pin") || root.querySelector("#lock-phone"); if (f && f.isConnected) f.focus({ preventScroll: true }); }, 50);
  return root;
}

// ---------- Backstage: Privacy ----------
export async function privacyCard({ backup }) {
  await readCfg();
  const phoneOk = await phoneAvailable();
  const card = h("section", { class: "card stack", id: "privacy" });
  const draw = async () => {
    await readCfg();
    const on = lockOn();
    if (on) watchLock();
    const row = (text, ...btns) => h("div", { class: "stack priv-row" }, h("p", {}, text), ...btns);
    card.replaceChildren(h("h2", { class: "section-title" }, t("privacy.title")), h("p", { class: "muted" }, t("privacy.honest")),
      h("p", { class: "priv-status", role: "status" }, on ? t("privacy.on") : t("privacy.off")),
      on ? null : h("button", { type: "button", class: "btn ghost sm", onclick: backup }, t("privacy.backupFirst")),
      phoneOk ? (S.key ? row(t("privacy.phoneOn"), h("button", { type: "button", class: "btn ghost sm", onclick: () => remove("lockKey") }, t("privacy.phoneOff")))
        : row(t("privacy.phoneHelp"), h("button", { type: "button", class: "btn", id: "priv-phone", onclick: addPhone }, t("privacy.phone")))) : null,
      S.pin ? row(t("privacy.pinOn"), h("button", { type: "button", class: "btn ghost sm", onclick: pinSheet }, t("privacy.pinChange")), h("button", { type: "button", class: "btn ghost sm", onclick: () => remove("lockPin") }, t("privacy.pinOff")))
        : row(t("privacy.pinHelp"), h("button", { type: "button", class: "btn", id: "priv-pin", onclick: pinSheet }, t("privacy.pinSet"))),
      on ? field(t("privacy.after"), h("select", { id: "lock-after", onchange: async (e) => { try { await db.setSetting("lockAfter", Number(e.target.value)); S.after = Number(e.target.value); } catch (err) { toast(M.storageErrorMessage(err)); } } },
        L.AFTER_MINUTES.map((m) => h("option", { value: m, selected: m === S.after }, t(`privacy.after${m}`))))).el : null,
      on ? h("button", { type: "button", class: "btn", id: "lock-now", onclick: lockNow }, t("privacy.lockNow")) : null);
  };
  async function remove(key) {
    const only = (key === "lockKey" ? !S.pin : !S.key);
    if (only && !(await confirmSheet({ title: t("privacy.offQ"), text: t("privacy.offText"), ok: t("privacy.offOk"), danger: true }))) return;
    try { await db.setSetting(key, null); await draw(); } catch (err) { toast(M.storageErrorMessage(err)); }
  }
  async function addPhone() {
    try { const k = await registerPhone(); await db.setSetting("lockKey", JSON.stringify(k)); S.key = k; toast(t("privacy.done")); await draw(); }
    catch { toast(t("privacy.phoneFail")); }
  }
  function pinSheet() {
    sheet((close) => {
      const p1 = h("input", { type: "password", id: "pin1", inputmode: "numeric", pattern: "[0-9]*", maxlength: 8, autocomplete: "new-password", spellcheck: "false" });
      const p2 = h("input", { type: "password", id: "pin2", inputmode: "numeric", pattern: "[0-9]*", maxlength: 8, autocomplete: "new-password", spellcheck: "false" });
      const err = h("p", { class: "error", role: "alert" });
      const save = h("button", { type: "submit", class: "btn primary" }, t("privacy.pinSave"));
      const form = h("form", { class: "stack", novalidate: true }, h("h2", { class: "serif" }, t("privacy.pinTitle")), h("p", { class: "muted small" }, t("privacy.pinText")),
        field(t("privacy.pinNew"), p1).el, field(t("privacy.pinAgain"), p2).el, err, h("p", { class: "seal-warn", role: "note" }, t("privacy.pinWarn")),
        h("div", { class: "actions" }, h("button", { type: "button", class: "btn ghost", onclick: close }, t("common.cancel")), save));
      form.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        if (!L.validPin(p1.value)) { err.textContent = t("privacy.pinBad"); p1.focus(); return; }
        if (p1.value !== p2.value) { err.textContent = t("privacy.pinMismatch"); p2.focus(); return; }
        save.disabled = true;
        try {
          const rec = await L.pinHash(p1.value);
          p1.value = p2.value = "";
          await db.setSetting("lockPin", JSON.stringify(rec)); await db.setSetting("lockFails", 0); await db.setSetting("lockUntil", 0);
          close(); toast(t("privacy.done")); await draw();
        } catch (e) { save.disabled = false; toast(M.storageErrorMessage(e)); }
      });
      setTimeout(() => p1.focus(), 50);
      return form;
    }, { label: t("privacy.pinTitle") });
  }
  await draw();
  return card;
}
