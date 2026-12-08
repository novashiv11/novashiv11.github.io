// Language: the DOM side of i18n. Resolves the saved preference (auto | en | hi | hinglish | es | ar), lazy-loads the locale
// module, sets <html lang> and dir, and tells the app to redraw. Stored with db.setSetting("lang").
import * as db from "./db.js";
import { LANG_IDS, loadLocale, detect, meta } from "./i18n.js";

export const PREFS = ["auto", ...LANG_IDS];

function apply() {
  const m = meta(), root = document.documentElement;
  root.lang = m.lang;
  root.dir = m.dir;
}

/** The saved preference ("auto" by default). */
export async function savedPref() {
  try { const v = await db.getSetting("lang", "auto"); return PREFS.includes(v) ? v : "auto"; } catch { return "auto"; }
}

/** Load and apply a preference without saving it. Returns the locale id in force. */
export async function useLang(pref) {
  const id = pref === "auto" || !LANG_IDS.includes(pref) ? detect(navigator.languages || [navigator.language]) : pref;
  const got = await loadLocale(id);
  apply();
  return got;
}

/** Boot: apply the saved preference. */
export async function initLang() { return useLang(await savedPref()); }

/** Switch language from the picker: apply, save, then ask the app to redraw. */
export async function setLang(pref) {
  await useLang(pref);
  await db.setSetting("lang", pref);
  window.dispatchEvent(new CustomEvent("kissa-lang"));
}
