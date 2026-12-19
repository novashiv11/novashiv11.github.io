// Adds demo mode to the built RoadTheory IE site (biketheory-ie/). Run after every RoadTheory rebuild:
//   node demo-kit/inject-roadtheory.mjs
// 1. refreshes the question ids in demo-kit/roadtheory/demo-seed.js from the built question bank,
// 2. copies demo.js, demo-seed.js and demo-tour.js into biketheory-ie/,
// 3. adds the three <script> tags to every page's <head> (once),
// 4. adds a Content-Security-Policy + no-referrer meta to every page (rebuilt each run: inline scripts are allowed by
//    sha256 hash only, and nothing may be fetched, posted or loaded from any origin but 'self'),
// 5. renames the service-worker cache so phones update.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const KIT = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(KIT), SITE = path.join(ROOT, "biketheory-ie");
const chunks = path.join(SITE, "_next/static/chunks");

// 1. question bank → QIDS (motorbike, "id:answerIndex" by topic)
const by = {};
for (const f of fs.readdirSync(chunks).filter((f) => f.endsWith(".js"))) {
  const s = fs.readFileSync(path.join(chunks, f), "utf8");
  for (const m of s.matchAll(/\{"id":"([a-z0-9-]+)","topic":"([a-z-]+)","for":\[([^\]]*)\][\s\S]*?"answer_index":(\d)/g))
    if (JSON.parse(`[${m[3]}]`).includes("motorbike")) (by[m[2]] = by[m[2]] || []).push(`${m[1]}:${m[4]}`);
}
if (!Object.keys(by).length) throw new Error("No questions found in the build: has the bundle format changed?");
const seedFile = path.join(KIT, "roadtheory/demo-seed.js");
const qids = "var QIDS = " + JSON.stringify(Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.join(" ")]))).replace(/","/g, '",\n  "') + ";";
fs.writeFileSync(seedFile, fs.readFileSync(seedFile, "utf8").replace(/var QIDS = \{[\s\S]*?\};/, () => qids));

// 2. files
fs.copyFileSync(path.join(KIT, "demo.js"), path.join(SITE, "demo.js"));
fs.copyFileSync(seedFile, path.join(SITE, "demo-seed.js"));
fs.copyFileSync(path.join(KIT, "roadtheory/demo-tour.js"), path.join(SITE, "demo-tour.js"));
fs.copyFileSync(path.join(KIT, "roadtheory/phone.css"), path.join(SITE, "phone.css")); // phone usability: 44px targets, sticky Start practice
fs.copyFileSync(path.join(KIT, "roadtheory/phone.js"), path.join(SITE, "phone.js"));

// 3. script tags, right after <meta charSet>, so storage is redirected before the app's own scripts run
const TAGS = '<script src="/biketheory-ie/demo.js"></script><script src="/biketheory-ie/demo-seed.js"></script><script src="/biketheory-ie/demo-tour.js" defer=""></script>';
// 4. CSP: everything from 'self'; inline scripts only by hash (Next.js RSC payload differs per page, so hash per page).
// style-src keeps 'unsafe-inline' (React/demo tour set inline styles); CSS cannot reach any other origin (img/font/connect = self).
const CSP_RE = /<meta http-equiv="Content-Security-Policy"[^>]*>|<meta name="referrer"[^>]*>/g;
const csp = (html) => {
  const hashes = new Set();
  for (const m of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
    const attrs = m[1] || "";
    if (/\ssrc=/.test(attrs) || /type="application\/(ld\+)?json"/.test(attrs) || !m[2]) continue;
    hashes.add(`'sha256-${crypto.createHash("sha256").update(m[2], "utf8").digest("base64")}'`);
  }
  return `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' ${[...hashes].join(" ")}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'"/><meta name="referrer" content="no-referrer"/>`;
};
const PHONE = '<link rel="stylesheet" href="/biketheory-ie/phone.css"/><script src="/biketheory-ie/phone.js" defer=""></script>';
const CHARSET = '<meta charSet="utf-8"/>';
let pages = 0, csps = 0;
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
  const p = path.join(d, e.name);
  if (e.isDirectory()) { if (e.name !== "_next") walk(p); continue; }
  if (!e.name.endsWith(".html")) continue;
  const html0 = fs.readFileSync(p, "utf8");
  let html = html0.replace(CSP_RE, "");
  const at = html.indexOf(CHARSET);
  if (at < 0) throw new Error(`No <meta charSet> in ${p}`);
  const cut = at + CHARSET.length;
  if (!html.includes("/biketheory-ie/demo.js")) { html = html.slice(0, cut) + TAGS + html.slice(cut); pages++; }
  if (!html.includes("/biketheory-ie/phone.css")) html = html.slice(0, cut) + PHONE + html.slice(cut);
  html = html.slice(0, cut) + csp(html) + html.slice(cut); // CSP first, so it covers every script after it
  if (html !== html0) { fs.writeFileSync(p, html); csps++; }
} };
walk(SITE);

// 5. service worker cache name (the build picks a new one each time; this marks the demo version)
const sw = path.join(SITE, "sw.js"), swText = fs.readFileSync(sw, "utf8");
// The cache name carries a hash of the demo files, so installed copies refresh when the demo changes.
const tag = "demo-" + crypto.createHash("sha1").update(["demo.js", "demo-seed.js", "demo-tour.js", "phone.css", "phone.js"].map((f) => fs.readFileSync(path.join(SITE, f), "utf8")).join("")).update("csp1").digest("hex").slice(0, 8);
fs.writeFileSync(sw, swText.replace(/const CACHE = "(.*?)(-demo(-[0-9a-f]{8})?)?";/, `const CACHE = "$1-${tag}";`));
console.log(`RoadTheory demo: ${Object.values(by).flat().length} questions, script tags added to ${pages} pages, CSP updated on ${csps} pages.`);
