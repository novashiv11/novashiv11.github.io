// Kissa Test Lab: shared helpers for upgrade/migrate/soak/monkey/visual/a11y/textscan/hooks.
// No npm deps. Playwright comes from the environment. Servers are in-process node http servers on an ephemeral port.
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
export const { chromium } = require("playwright");
export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, "../..");
export const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png" };

// ---------------------------------------------------------------- args, rng, small utils
export const argv = process.argv.slice(2);
export const flag = (name) => argv.includes(`--${name}`);
export const opt = (name, dflt) => { const i = argv.indexOf(`--${name}`); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : dflt; };
export const optNum = (name, dflt) => { const v = Number(opt(name, dflt)); return Number.isFinite(v) ? v : dflt; };

/** Seeded RNG (mulberry32). */
export function rng(seed) {
  let a = (Number(seed) || 1) >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  next.int = (n) => Math.floor(next() * n);
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.chance = (p) => next() < p;
  return next;
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const tmpdir = (tag) => fs.mkdtempSync(path.join(os.tmpdir(), `kissa-${tag}-`));
export const fmtMs = (ms) => (ms < 1000 ? `${Math.round(ms)}ms` : ms < 60000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.floor(ms / 60000)}m${String(Math.round((ms % 60000) / 1000)).padStart(2, "0")}s`);

/** A tiny pass/fail recorder used by every lab script. */
export function reporter(name) {
  const r = { name, pass: 0, fail: 0, failures: [], t0: Date.now() };
  r.ok = (n) => { r.pass++; console.log(`✓ ${n}`); };
  r.bad = (n, why) => { r.fail++; r.failures.push(n); console.log(`✗ ${n}: ${String(why)}`); };
  r.check = async (n, fn) => { try { await fn(); r.ok(n); } catch (e) { r.bad(n, e && e.message || e); } };
  r.done = () => {
    console.log(`\n${name}: ${r.pass} passed, ${r.fail} failed (${fmtMs(Date.now() - r.t0)})${r.fail ? `\nFailed: ${r.failures.join("; ")}` : ""}`);
    return r.fail ? 1 : 0;
  };
  return r;
}
export const assert = (c, msg) => { if (!c) throw new Error(msg || "assertion failed"); };

// ---------------------------------------------------------------- server
/** Static server for a tree that has a kissa/ folder. `setRoot` swaps the tree under the same origin (for upgrade tests). */
export async function serve(root = ROOT) {
  let cur = root;
  const log = [];
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const f = path.join(cur, p);
    log.push(p);
    if (!f.startsWith(cur) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end("nf"); return; }
    res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r, j) => { server.once("error", j); server.listen(0, "127.0.0.1", r); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  return { origin, app: `${origin}/kissa/`, log, setRoot: (d) => { cur = d; }, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }) };
}

// ---------------------------------------------------------------- browser pages with a mocked clock
/** Init script: fixed day (overridable at runtime through localStorage.__labDay), optional frozen time, seeded Math.random. */
export function clockScript({ day = "2026-06-15", freeze = false, seed = 1 } = {}) {
  return `(() => {
    const D = Date; let d = ${JSON.stringify(day)};
    try { d = localStorage.getItem("__labDay") || d; } catch {}
    const base = new D(d + "T12:00:00").getTime(), t0 = D.now(), frozen = ${freeze ? "true" : "false"};
    const now = () => base + (frozen ? 0 : D.now() - t0);
    class MD extends D { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } }
    globalThis.Date = MD;
    let s = (${seed} >>> 0) || 1;
    Math.random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    window.addEventListener("unhandledrejection", (e) => console.error("UNHANDLED REJECTION: " + (e.reason && e.reason.message || e.reason)));
  })();`;
}

/** A context + page with issue collection: page errors, console errors, unhandled rejections, external requests. */
export async function openPage(browser, appOrigin, { viewport = { width: 392, height: 800 }, colorScheme = "light", day, freeze, seed = 1, sw = "block", mobile = false, locale = "en-IE", reducedMotion = "no-preference" } = {}) {
  const context = await browser.newContext({ viewport, colorScheme, reducedMotion, serviceWorkers: sw, timezoneId: "Europe/Dublin", locale, acceptDownloads: true, ...(mobile ? { hasTouch: true, isMobile: true } : {}) });
  context.setDefaultTimeout(8000);
  if (day) await context.addInitScript(clockScript({ day, freeze, seed }));
  const page = await context.newPage();
  const issues = [];
  page.issues = issues;
  page.on("console", (m) => { if (m.type() === "error") issues.push(`console error: ${m.text()}`); });
  page.on("pageerror", (e) => issues.push(`page error: ${e.message}`));
  page.on("request", (r) => { const u = r.url(); if (!/^(data|blob|about):/.test(u) && new URL(u).origin !== appOrigin) issues.push(`external request: ${u}`); });
  return { context, page, issues };
}

/** Load the app and dismiss the first-run tour. */
export async function boot(page, app, hash = "") {
  await page.goto(app + hash);
  await page.locator("#main").waitFor();
  await page.waitForTimeout(150);
  const sk = page.locator(".tour .skip");
  if (await sk.count()) { await sk.click(); await page.waitForTimeout(100); }
}
/** Level-up cards are modal: turn the page if one is showing. */
export async function settle(page) {
  const lv = page.locator(".levelup .btn, dialog .btn.primary:has-text('Turn the page')");
  if (await lv.count()) { try { await lv.first().click({ timeout: 1500 }); } catch { /* gone already */ } }
}
export async function quick(page, text) {
  await settle(page);
  await page.locator("#qc").fill(text);
  await page.locator("#qc").press("Enter");
  await page.waitForFunction(() => document.querySelector("#qc") && document.querySelector("#qc").value === "");
  await page.waitForTimeout(120);
  await settle(page);
}
export const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(120); };

// ---------------------------------------------------------------- checks used by several scripts
export const LEAK_RE = /\bnull\b|\bundefined\b|\bNaN\b|\[object [A-Za-z]+\]|\{[a-z]+\}|\{\{|\}\}/;
export async function leaks(page) {
  return page.evaluate((src) => { const re = new RegExp(src); return document.body.innerText.split("\n").filter((l) => re.test(l)).map((l) => l.trim().slice(0, 90)); }, LEAK_RE.source);
}
export async function sideways(page) {
  return page.evaluate(() => {
    const side = document.documentElement.scrollWidth - window.innerWidth;
    if (side <= 1) return "";
    const who = [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && getComputedStyle(e).position !== "fixed").slice(0, 3).map((e) => `${e.tagName.toLowerCase()}.${e.className}`).join(", ");
    return `sideways scroll ${side}px: ${who}`;
  });
}
/** Dialog/sheet/level-up open right now? Returns a short label or "". */
export async function overlayOpen(page) {
  return page.evaluate(() => { const d = document.querySelector("dialog[open]"); if (d) return `dialog:${d.className}:${(d.getAttribute("aria-label") || "").slice(0, 30)}`; const l = document.querySelector(".levelup"); return l ? "levelup" : ""; });
}

// ---------------------------------------------------------------- fake data
export const HOSTILE = [
  "A".repeat(140),
  "😀🎉🥲👨‍👩‍👧‍👦🏳️‍🌈".repeat(12),
  "Meet علي at the café في المساء 7pm שלום",
  "<script>window.__pwned=1</script><img src=x onerror=window.__pwned=1>",
  "zero​width​joiner‍‌test⁠﻿",
  "Supercalifragilisticexpialidocious".repeat(8),
  "&lt;b&gt;bold&amp;&quot;'`${1+1}",
  "‮evil rtl override‬ end",
  "   spaces   and\ttabs   ",
  "x".repeat(300),
  "नमस्ते दुनिया - बहुत लंबा शीर्षक जो कभी खत्म नहीं होता और आगे बढ़ता रहता है",
];
const NAMES = ["Sam", "Ada", "Mo", "Jun", "Rae", "Kit", "Ola", "Bea"];
const PETS = ["Pip", "Biscuit"];
const INTERESTS = ["Chess", "Baking", "Climbing"];
const TITLES = {
  event: ["Walked home the long way", "Dinner with a friend", "Rainy market morning", "Fixed the shelf"],
  win: ["Finally nailed the recipe", "Finished the big project", "Ran the full loop"],
  setback: ["Missed the train again", "A rough day at work", "Lost the keys"],
  oops: ["Spilled tea on the keyboard", "Sent the message to the wrong chat"],
  fight: ["Argued about the bins", "Tense chat about plans"],
  change: ["Moved the desk to the window", "Started a new routine"],
  thought: ["Wondering what I want next year", "Is slow really better?"],
  question: ["Why do cats knock things over?", "How do bridges not fall down?", "Why is the sky green before a storm?"],
  curiosity: ["Read about octopus memory", "Learned how sourdough starters live"],
  pattern: ["I keep skipping breakfast", "Sunday evenings feel heavy"],
  meta: ["Thinking about how I log things"],
  decision: ["Should I take the new job or stay?", "Wait or go on the trip?", "Buy the bike or fix the old one?"],
  note: ["Remember the spare key code is on the fridge"],
};
const KIND_IDS = Object.keys(TITLES);

/** A deterministic fake book (backup object) of `pages` entries ending on `endDay` (YYYY-MM-DD). Rich: forks with roads, reviews, answers, lessons. */
export function makeBook({ pages = 40, endDay = "2026-06-15", seed = 7, hostile = false, links = false, keep = false, people = false } = {}) {
  const r = rng(seed);
  const day = (back) => { const d = new Date(`${endDay}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - back); return d.toISOString().slice(0, 10); };
  const cast = [];
  NAMES.slice(0, 5).forEach((n, i) => cast.push({ id: `c-p${i}`, name: n, type: "person", relation: i % 2 ? "friend" : "sibling", note: i === 0 ? "Always late, always fun." : "", archived: false, createdAt: `${day(300)}T09:00:00.000Z` }));
  PETS.slice(0, 1).forEach((n, i) => cast.push({ id: `c-pet${i}`, name: n, type: "pet", relation: "our cat", createdAt: `${day(300)}T09:00:00.000Z` }));
  INTERESTS.forEach((n, i) => cast.push({ id: `c-i${i}`, name: n, type: "interest", createdAt: `${day(300)}T09:00:00.000Z` }));
  if (people) { // 2.4: dates and things to remember (a birthday on endDay, so Today shows the line); uses no random numbers
    const [, m, d] = endDay.split("-").map(Number);
    cast[0].days = [{ kind: "birthday", label: "", m, d, y: 1990 }, { kind: "anniversary", label: "", m: 2, d: 29, y: null }, { kind: "day", label: "Moved to the coast", m: 9, d: 3, y: 2019 }];
    cast[0].remember = ["Likes oat milk", "Kids: Mira and Leo", "Gift idea: a kite"]; cast[1].remember = ["Allergic to nuts"];
  }
  const entries = [];
  for (let i = 0; i < pages; i++) {
    const kind = i % 9 === 0 ? "decision" : i % 7 === 0 ? "question" : r.pick(KIND_IDS);
    const back = Math.floor((i / Math.max(pages, 1)) * 360) + r.int(3);
    const date = day(back);
    const base = r.pick(TITLES[kind]);
    const title = hostile && i % 5 === 0 ? r.pick(HOSTILE).slice(0, 140) : `${base}${i > 12 ? ` ${i}` : ""}`.slice(0, 140);
    const e = { id: `e-${String(i).padStart(4, "0")}`, kind, title, date, size: r.chance(0.2) ? "major" : "minor", feel: r.chance(0.7) ? r.int(5) - 2 : null, area: r.chance(0.5) ? r.pick(["people", "work", "home", "health", "money", "love", "family"]) : null, castIds: r.chance(0.5) ? [r.pick(cast).id] : [], body: r.chance(0.5) ? "It was one of those days. The details are mostly fake, the feelings are not." : "", tags: r.chance(0.3) ? ["daily", r.pick(["work", "home"])] : [], createdAt: `${date}T10:00:00.000Z` };
    if (kind === "decision") {
      e.pros = ["More money", "A fresh start"]; e.cons = ["Longer commute"];
      e.decision = { options: "Go or stay", chose: r.chance(0.6) ? "Go" : "", why: "Gut feeling", expect: "A bit scary, mostly good", reviewBy: day(back - 20 > 0 ? back - 20 : 0) };
      if (r.chance(0.5)) e.paths = { offered: [{ id: "r1", text: "Take the new job", type: "own", traits: { courage: 2 } }, { id: "r2", text: "Stay put", type: "own", traits: { resilience: 1 } }, { id: "r3", text: "Ask for a trial month", type: "own" }], chosenId: r.chance(0.6) ? "r1" : null, at: r.chance(0.6) ? `${date}T11:00:00.000Z` : null };
      if (e.paths && !e.paths.chosenId) e.paths.at = null;
      if (r.chance(0.4)) e.review = { at: `${date}T12:00:00.000Z`, result: r.pick(["better", "as-expected", "mixed", "worse"]), what: "It went about how I thought.", lesson: "Trust the slow yes.", again: r.pick(["yes", "no", "maybe"]) };
    }
    if (kind === "fight") e.fight = { about: "The bins, mostly", myPart: "I was short", resolved: r.chance(0.5), howResolved: "Said sorry" };
    if (kind === "question" && r.chance(0.5)) e.answer = { text: "Because it feels good, apparently.", at: `${date}T12:00:00.000Z` };
    if (["oops", "setback"].includes(kind) && r.chance(0.6)) { e.reframe = "Funny in hindsight."; e.review = { at: `${date}T12:00:00.000Z`, result: "mixed", what: "Learned something", lesson: "Check twice, send once.", again: "no" }; e.recall = { box: r.int(4), due: day(r.int(30) - 10), n: r.int(3) }; }
    entries.push(e);
  }
  if (links) { // [[links]] and #threads in the text (no random numbers used, so the same book without links is unchanged)
    entries.forEach((e, i) => {
      if (i === 0) e.body = `Talked to [[${cast[0].name}]] about the plan. #work #idea`;
      else if (i % 6 === 2) e.body = `${e.body ? e.body + " " : ""}See [[${entries[0].title}]] and [[${cast[i % 3].name}]]. #work${i % 4 === 2 ? " #idea" : ""}`;
      else if (i === 5) e.body = "A link to [[<script>]] and [[Nobody Yet]].";
    });
  }
  if (keep) return keepBook({ app: "kissa", schema: 4, exportedAt: `${endDay}T12:00:00.000Z`, entries, cast, settings: [{ key: "seenIntro", value: true }] }, endDay);
  return { app: "kissa", schema: 1, exportedAt: `${endDay}T12:00:00.000Z`, entries, cast, settings: [{ key: "seenIntro", value: true }] };
}

/** 2.2: confidence and "turned out" on forks, a Second thoughts page and four rules (one due on endDay). Uses no random numbers. */
function keepBook(book, endDay) {
  const { entries } = book;
  const forks = entries.filter((e) => e.kind === "decision");
  forks.forEach((e, i) => { e.decision = { ...(e.decision || {}), confidence: [50, 60, 70, 80, 90, 100][i % 6] }; if (e.review) e.review.turned = ["yes", "partly", "no"][i % 3]; });
  const lesson = entries.find((e) => e.review?.lesson);
  entries.push({ id: "e-belief", kind: "belief", title: "Early nights are not wasted", date: endDay, size: "minor", feel: 1, castIds: [], tags: [], body: "", belief: { before: "Late nights are when I get things done.", after: "I do better work after sleep.", ruleId: "r-old" }, createdAt: `${endDay}T09:00:00.000Z` });
  const live = (id, text, due, sources, n = 1) => ({ id, text, sources, status: "active", recall: { box: Math.min(n, 5), due, n }, createdAt: `${endDay}T08:00:00.000Z`, updatedAt: `${endDay}T08:00:00.000Z` });
  book.rules = [
    live("r-due", "Check twice, send once.", endDay, lesson ? [{ id: lesson.id, field: "lesson" }] : []),
    live("r-hand", "Say sorry first, explain later.", "2026-12-30", []),
    live("r-two", "Trust the slow yes.", "2026-12-31", forks[0] ? [{ id: forks[0].id, field: "lesson" }] : [], 2),
    { id: "r-old", text: "Late nights are when I get things done.", sources: [], status: "retired", retiredAt: endDay, changedBy: "e-belief", createdAt: `${endDay}T07:00:00.000Z`, updatedAt: `${endDay}T09:00:00.000Z` },
  ];
  // 2.3: loose pages (one with a photo and a long link, one hostile) and two voice notes (fake audio bytes) on the first page
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const webm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from("fake audio for tests")]).toString("base64");
  book.inbox = [
    { id: "lp-a", text: "Ask about the spare key", url: `https://example.com/${"long-path/".repeat(12)}end`, src: "share", receivedAt: `${endDay}T08:00:00.000Z`, images: [{ data: png }] },
    { id: "lp-b", title: "<img src=x onerror=window.__pwned=1> שלום علي", text: "<script>window.__pwned=1</script> " + "w".repeat(60), src: "note", receivedAt: `${endDay}T08:30:00.000Z`, notes: { big: 1, extra: 1, cut: true }, images: [] },
    { id: "lp-c", text: "A quick note", src: "note", receivedAt: `${endDay}T09:00:00.000Z`, images: [] },
  ];
  book.voice = [{ id: "vn-a", entryId: entries[0].id, ms: 83000, mime: "audio/webm", createdAt: `${endDay}T07:00:00.000Z`, data: webm }, { id: "vn-b", entryId: entries[0].id, ms: 12000, mime: "audio/webm", createdAt: `${endDay}T07:05:00.000Z`, data: webm }];
  return book;
}

/** Load a book into the page's IndexedDB through the app's own importer, then reload so the store sees it. */
export async function loadBook(page, book, { reload = true } = {}) {
  await page.evaluate(async (b) => { const db = await import("/kissa/js/db.js"); await db.importBackup(b, { mode: "replace" }); }, book);
  if (reload) { await page.reload(); await page.locator("#main").waitFor(); await page.waitForTimeout(200); }
}
export const setSetting = (page, k, v) => page.evaluate(async ([k, v]) => { const db = await import("/kissa/js/db.js"); await db.setSetting(k, v); }, [k, v]);

export const ROUTES = ["#/", "#/story", "#/cast", "#/you", "#/more", "#/new", "#/new?kind=decision", "#/new?kind=fight", "#/cast/new", "#/search", "#/search?q=work", "#/threads", "#/t/work", "#/t/nothing", "#/ask/work", "#/ask/qqzz", "#/rules", "#/calibration", "#/new?kind=belief", "#/inbox", "#/inbox?full=1", "#/inbox?err=1", "#/map"];
/** Links to inner pages (entries, cast, edit/review/answer/paths, year) found by crawling Story/Cast. */
export async function innerRoutes(page, app) {
  const out = [];
  await page.goto(app + "#/story"); await page.waitForTimeout(300);
  const e = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="#/e/"]')].map((a) => a.getAttribute("href")))].slice(0, 6));
  for (const h of e) out.push(h, `${h}/edit`, `${h}/review`, `${h}/answer`, `${h}/paths`);
  await page.goto(app + "#/cast"); await page.waitForTimeout(300);
  const c = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="#/cast/"]')].map((a) => a.getAttribute("href")))].filter((h) => !/\/new$/.test(h)).slice(0, 3));
  for (const h of c) out.push(h, `${h}/edit`);
  return out;
}

export async function launch() { return chromium.launch(); }
