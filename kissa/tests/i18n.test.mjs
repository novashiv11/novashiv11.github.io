// Every locale: every English key, the same {placeholders}, no empty strings, plural forms for its own PluralRules categories.
import test from "node:test";
import assert from "node:assert/strict";
import en from "../i18n/en.js";
import * as I from "../js/i18n.js";

const LOCALES = ["hi", "hinglish", "es", "ar"];
const dicts = {};
for (const id of LOCALES) dicts[id] = (await import(`../i18n/${id}.js`)).default;

const ph = (s) => [...new Set([...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort().join(",");
/** Flatten a value into [path, string] leaves (arrays and objects walk down; arrays keep index out of the path). */
function leaves(v, path = "", out = []) {
  if (typeof v === "string") out.push([path, v]);
  else if (Array.isArray(v)) v.forEach((x) => leaves(typeof x === "object" && !Array.isArray(x) ? x.text : x, path, out));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) leaves(x, path ? `${path}.${k}` : k, out);
  return out;
}
const base = (k) => k.replace(/\.(zero|one|two|few|many|other)$/, "");
const isVariant = (k) => /\.(he|she)$/.test(k) && k.slice(0, k.lastIndexOf(".")) in en; // optional gender variants of an English key
const isPluralKey = (k) => /\.(one|other)$/.test(k) && !!en[`${base(k)}.other`];
const plurals = new Set(Object.keys(en).filter(isPluralKey).map(base));

test("English: placeholders are in every plural form's group", () => {
  assert.ok(plurals.size >= 8);
  for (const b of plurals) assert.ok(en[`${b}.other`], b);
});

for (const id of LOCALES) {
  const d = dicts[id];
  const rules = new Intl.PluralRules(d.meta.plural);
  const cats = rules.resolvedOptions().pluralCategories;

  test(`${id}: meta`, () => {
    assert.ok(d.meta && d.meta.name && d.meta.lang && d.meta.plural && d.meta.date);
    assert.equal(d.meta.dir, id === "ar" ? "rtl" : "ltr");
    assert.doesNotThrow(() => new Intl.DateTimeFormat(d.meta.date));
  });

  test(`${id}: has every English key (plural keys per category)`, () => {
    const missing = [];
    for (const k of Object.keys(en)) {
      if (isPluralKey(k)) { const b = base(k); for (const c of cats) if (!(`${b}.${c}` in d)) missing.push(`${b}.${c}`); }
      else if (!(k in d)) missing.push(k);
    }
    assert.deepEqual([...new Set(missing)], []);
  });

  test(`${id}: no extra keys`, () => {
    const extra = Object.keys(d).filter((k) => !(k in en) && !isVariant(k) && !(isPluralKey(`${base(k)}.one`) && plurals.has(base(k))));
    assert.deepEqual(extra, []);
  });

  test(`${id}: same {placeholders}`, () => {
    const bad = [];
    for (const [k, v] of Object.entries(d)) {
      if (typeof v !== "string") continue;
      if (isVariant(k)) { const o = en[k.slice(0, k.lastIndexOf("."))]; if (typeof o === "string" && ph(v) !== ph(o)) bad.push(`${k}: ${ph(v)} != ${ph(o)}`); continue; }
      const b = base(k);
      if (plurals.has(b)) {
        const union = new Set(Object.keys(en).filter((x) => base(x) === b).flatMap((x) => ph(en[x]).split(",").filter(Boolean)));
        for (const p of ph(v).split(",").filter(Boolean)) if (!union.has(p)) bad.push(`${k}: {${p}}`);
        if (k.endsWith(".other") && ph(v) !== ph(en[k])) bad.push(`${k}: ${ph(v)} != ${ph(en[k])}`);
      } else if (ph(v) !== ph(en[k])) bad.push(`${k}: ${ph(v)} != ${ph(en[k])}`);
    }
    assert.deepEqual(bad, []);
  });

  test(`${id}: no empty strings`, () => {
    const empty = leaves(d).filter(([, s]) => !s.trim()).map(([p]) => p);
    assert.deepEqual(empty, []);
  });

  test(`${id}: lists keep their shape (relations, prompts)`, () => {
    for (const k of Object.keys(en)) if (Array.isArray(en[k]) && en[k].length) assert.ok(Array.isArray(d[k]) && d[k].length, k);
    assert.equal(d.prompts.length, en.prompts.length);
    d.prompts.forEach((p, i) => { assert.equal(p.kind, en.prompts[i].kind); assert.ok(p.text.trim()); });
  });

  test(`${id}: narrator tables have the same paths and placeholders`, () => {
    const bad = [];
    const walk = (e, l, path) => {
      if (typeof e === "string" || Array.isArray(e)) {
        const want = new Set((Array.isArray(e) ? e : [e]).flatMap((s) => ph(s).split(",").filter(Boolean)));
        const got = Array.isArray(l) ? l : [l];
        if (Array.isArray(e) !== Array.isArray(l) || !got.length) { bad.push(`${path}: shape`); return; }
        for (const s of got) {
          if (typeof s !== "string" || !s.trim()) bad.push(`${path}: empty`);
          else if (ph(s) !== [...want].sort().join(",")) bad.push(`${path}: ${ph(s)} != ${[...want].sort().join(",")} in "${s}"`);
        }
      } else for (const k of Object.keys(e)) { if (!l || !(k in l)) bad.push(`${path}.${k}: missing`); else walk(e[k], l[k], `${path}.${k}`); }
    };
    walk(en.narrator, d.narrator, "narrator");
    for (const g of ["he", "she"]) if (d.narrator[g]) { // optional overlays: same shape as a part of the table, same placeholders
      const over = (o, e, path) => { if (typeof o === "object" && !Array.isArray(o)) for (const k of Object.keys(o)) { if (!(k in e)) bad.push(`${path}.${k}: not in English`); else over(o[k], e[k], `${path}.${k}`); } else walk(e, o, path); };
      over(d.narrator[g], en.narrator, `narrator.${g}`);
    }
    assert.deepEqual(bad, []);
  });

  test(`${id}: t() works, falls back to English, plurals resolve`, () => {
    I.setLocale(d, id);
    try {
      assert.notEqual(I.t("today.title"), "today.title");
      assert.equal(I.t("no.such.key"), "no.such.key");
      for (const n of [0, 1, 2, 3, 5, 11, 100]) { const s = I.t("story.count", { n }); assert.ok(s.includes(String(n)) || id === "ar", `${n}: ${s}`); assert.ok(!/\{/.test(s)); }
      I.setLocale({ meta: d.meta }, id); // nothing in it: all English
      assert.equal(I.t("today.title"), en["today.title"]);
    } finally { I.setLocale(en, "en"); }
  });
}

test("detect() maps browser languages", () => {
  assert.equal(I.detect(["hi-IN", "en"]), "hi");
  assert.equal(I.detect(["hi-Latn"]), "hinglish");
  assert.equal(I.detect(["es-MX"]), "es");
  assert.equal(I.detect(["ar-EG"]), "ar");
  assert.equal(I.detect(["fr", "es"]), "es");
  assert.equal(I.detect(["de"]), "en");
  assert.equal(I.detect([]), "en");
});

test("RTL only for Arabic; Hinglish plural rules use Hindi", () => {
  assert.equal(dicts.ar.meta.dir, "rtl");
  assert.equal(dicts.hinglish.meta.plural, "hi");
  assert.equal(en.meta.dir, "ltr");
});

test("gender: neutral by default, he/she pick key.he / key.she, otherwise the plain key", () => {
  const d = { ...dicts.es };
  I.setLocale(d, "es");
  try {
    I.setGender("neutral");
    const plain = I.t("road.scene", { title: "X" });
    assert.ok(!/héroe|heroína/.test(plain), plain);
    I.setGender("he"); assert.match(I.t("road.scene", { title: "X" }), /héroe/);
    I.setGender("she"); assert.match(I.t("road.scene", { title: "X" }), /heroína/);
    assert.equal(I.t("today.title"), dicts.es["today.title"], "keys without variants stay plain");
    assert.match(I.narratorTable().narrate.kind.win[0], /heroína/);
    I.setGender("neutral");
    assert.ok(!/héroe|heroína/.test(I.narratorTable().narrate.kind.win[0]));
  } finally { I.setGender("neutral"); I.setLocale(en, "en"); }
});

test("neutral defaults carry no gendered hero words in hi, hinglish, es, ar", () => {
  const bad = [];
  const words = { hi: /हीरो|नायक|नायिका/, hinglish: /hero|heroine/i, es: /héroe|heroína/, ar: /بطلنا|بطلتنا/ };
  for (const id of LOCALES) {
    const n = JSON.parse(JSON.stringify(dicts[id].narrator)); delete n.he; delete n.she;
    for (const [p, v] of leaves(n)) if (words[id].test(v)) bad.push(`${id} ${p}: ${v}`);
    for (const k of ["road.scene", "road.sceneNext"]) if (words[id].test(dicts[id][k])) bad.push(`${id} ${k}`);
  }
  assert.deepEqual(bad, []);
});

test("no locale file defines the same key twice (the later one would silently win)", async () => {
  const fs = await import("node:fs");
  for (const id of ["en", ...LOCALES]) {
    const keys = [...fs.readFileSync(new URL(`../i18n/${id}.js`, import.meta.url), "utf8").matchAll(/^ "([^"]+)":/gm)].map((m) => m[1]);
    assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), [], id);
  }
});
