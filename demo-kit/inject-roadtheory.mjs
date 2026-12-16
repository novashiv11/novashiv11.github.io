// Adds demo mode to the built RoadTheory IE site (biketheory-ie/). Run after every RoadTheory rebuild:
//   node demo-kit/inject-roadtheory.mjs
// 1. refreshes the question ids in demo-kit/roadtheory/demo-seed.js from the built question bank,
// 2. copies demo.js, demo-seed.js and demo-tour.js into biketheory-ie/,
// 3. adds the three <script> tags to every page's <head> (once), 4. renames the service-worker cache so phones update.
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

// 3. script tags, right after <meta charSet>, so storage is redirected before the app's own scripts run
const TAGS = '<script src="/biketheory-ie/demo.js"></script><script src="/biketheory-ie/demo-seed.js"></script><script src="/biketheory-ie/demo-tour.js" defer=""></script>';
let pages = 0;
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
  const p = path.join(d, e.name);
  if (e.isDirectory()) { if (e.name !== "_next") walk(p); continue; }
  if (!e.name.endsWith(".html")) continue;
  const html = fs.readFileSync(p, "utf8");
  if (html.includes("/biketheory-ie/demo.js")) continue;
  const at = html.indexOf('<meta charSet="utf-8"/>');
  if (at < 0) throw new Error(`No <meta charSet> in ${p}`);
  const cut = at + '<meta charSet="utf-8"/>'.length;
  fs.writeFileSync(p, html.slice(0, cut) + TAGS + html.slice(cut)); pages++;
} };
walk(SITE);

// 4. service worker cache name (the build picks a new one each time; this marks the demo version)
const sw = path.join(SITE, "sw.js"), swText = fs.readFileSync(sw, "utf8");
// The cache name carries a hash of the demo files, so installed copies refresh when the demo changes.
const tag = "demo-" + crypto.createHash("sha1").update(["demo.js", "demo-seed.js", "demo-tour.js"].map((f) => fs.readFileSync(path.join(SITE, f), "utf8")).join("")).digest("hex").slice(0, 8);
fs.writeFileSync(sw, swText.replace(/const CACHE = "(.*?)(-demo(-[0-9a-f]{8})?)?";/, `const CACHE = "$1-${tag}";`));
console.log(`RoadTheory demo: ${Object.values(by).flat().length} questions, script tags added to ${pages} pages.`);
