// Tiny i18n (no DOM, so pure modules and node tests can import it).
// t(key, vars): {var} placeholders; plurals via Intl.PluralRules using key.<category> (zero/one/two/few/many/other) when vars.n is a number.
// Any key a locale leaves out falls back to English. Locale modules are loaded lazily with loadLocale(); see js/lang.js for the DOM side.
import en from "../i18n/en.js";

/** The picker: id, file, native name (never translated). "auto" is resolved from navigator.languages. */
export const LANGS = [
  { id: "en", name: "English" },
  { id: "hi", name: "हिन्दी" },
  { id: "hinglish", name: "Hinglish" },
  { id: "es", name: "Español" },
  { id: "ar", name: "العربية" },
];
export const LANG_IDS = LANGS.map((l) => l.id);

let strings = en;
let current = "en";
let gender = "neutral"; // "neutral" | "he" | "she": a key may have key.he / key.she variants
export function setGender(g) { gender = g === "he" || g === "she" ? g : "neutral"; }
export const genderId = () => gender;
const ruleCache = new Map();
const rulesFor = (tag) => {
  if (!ruleCache.has(tag)) { try { ruleCache.set(tag, new Intl.PluralRules(tag)); } catch { ruleCache.set(tag, new Intl.PluralRules("en")); } }
  return ruleCache.get(tag);
};
const metaOf = (dict) => ({ ...en.meta, ...((dict && dict.meta) || {}) });

/** Make `dict` the active strings (English fills any gap). `id` is the picker id. */
export function setLocale(dict, id = "en") { strings = dict || en; current = id; }
export const localeId = () => current;
/** {name, dir, lang, plural, date} of the active locale. */
export const meta = () => metaOf(strings);
export const isRtl = () => meta().dir === "rtl";
/** BCP-47 tag used for dates and month names. */
export const dateLocale = () => meta().date;

/** Pick the supported locale id for a list of browser language tags (navigator.languages). */
export function detect(tags = []) {
  for (const raw of tags) {
    const tag = String(raw || "").toLowerCase();
    if (/^hi-latn/.test(tag)) return "hinglish";
    const base = tag.split("-")[0];
    if (base === "hi") return "hi";
    if (base === "es") return "es";
    if (base === "ar") return "ar";
    if (base === "en") return "en";
  }
  return "en";
}

/** Load a locale module (dynamic import; falls back to English on any failure). Returns the id actually in force. */
export async function loadLocale(id) {
  if (!LANG_IDS.includes(id) || id === "en") { setLocale(en, "en"); return "en"; }
  try {
    const mod = await import(`../i18n/${id}.js`);
    setLocale(mod.default, id);
    return id;
  } catch { setLocale(en, "en"); return "en"; }
}

function find(dict, key, n) {
  if (gender !== "neutral") { const v = dict[`${key}.${gender}`]; if (typeof v === "string") return v; }
  if (typeof n === "number") {
    const r = rulesFor(metaOf(dict).plural);
    const s = dict[`${key}.${r.select(n)}`] ?? dict[`${key}.other`];
    if (s !== undefined) return s;
  }
  return dict[key];
}

/** The raw value (string, array or object) for a key, English as fallback; undefined if neither has it. */
export function raw(key, n) {
  const own = find(strings, key, n);
  return own !== undefined ? own : strings === en ? undefined : find(en, key, n);
}

export function t(key, vars = {}) {
  const s = raw(key, vars.n);
  if (typeof s !== "string") return key;
  const rtl = isRtl(); // user text (titles, names) is isolated so Latin words never scramble the Arabic around them
  return tidy(s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? (rtl && typeof vars[k] === "string" ? isolate(vars[k]) : String(vars[k])) : m)));
}
/** Punctuation polish: no full stop after a closing quote that already ends in ? or !, and a thin space before the Hindi danda after a quote. */
export function tidy(s) { return s.replace(/([?!\u061F]\u2069?)([”»])[.\u0964]/g, "$1$2").replace(/([”»]\u2069?)\u0964/g, "$1\u2009\u0964"); }
/** Wrap text in first-strong isolate marks (invisible). */
export const isolate = (s) => `\u2068${s}\u2069`;
/** A list value such as a cast type's relation suggestions ([] when missing). */
export function tl(key) {
  const v = raw(key);
  return Array.isArray(v) ? v : [];
}
/** The active locale's narrator template table (English fills the gaps inside narrator.js). */
export function narratorTable() {
  const base = strings.narrator, over = base && gender !== "neutral" ? base[gender] : null;
  return over ? mergeTable(base, over) : base;
}
function mergeTable(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = v && typeof v === "object" && !Array.isArray(v) && a[k] && typeof a[k] === "object" ? mergeTable(a[k], v) : v;
  return out;
}
/** The active locale's writing prompts (English when the locale has none). */
export const promptList = () => (Array.isArray(strings.prompts) && strings.prompts.length ? strings.prompts : en.prompts);
