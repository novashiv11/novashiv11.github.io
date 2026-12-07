// Tiny i18n: t(key, vars). {var} placeholders; plurals via Intl.PluralRules using key.one / key.other when vars.n is given.
import en from "../i18n/en.js";

let strings = en;
let rules = new Intl.PluralRules("en");

export function setLocale(dict, lang = "en") { strings = dict; rules = new Intl.PluralRules(lang); }

export function t(key, vars = {}) {
  let s;
  if (typeof vars.n === "number") s = strings[`${key}.${rules.select(vars.n)}`] ?? strings[`${key}.other`];
  if (s === undefined) s = strings[key];
  if (s === undefined) return key;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}
