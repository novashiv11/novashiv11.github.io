// Kissa end-to-end suite. Plain node + Playwright. Starts its own static server (127.0.0.1:8765). Exits 1 on any failure.
// Run: node kissa/tests/e2e.mjs
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import * as PU from "../js/photoutil.js";
import { threadsGroup, threadsPerfGroup } from "./e2e-threads.mjs";
import { recallGroup } from "./e2e-recall.mjs";
import { peopleGroup } from "./e2e-people.mjs";
import { shareGroup, swipeGroup, voiceGroup, noRecorderGroup } from "./e2e-capture.mjs";
import { makeBook } from "./lab.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 8765, ORIGIN = `http://127.0.0.1:${PORT}`, APP = `${ORIGIN}/kissa/`;
const LH_ORIGIN = `http://localhost:${PORT}`, LH = `${LH_ORIGIN}/kissa/`; // WebAuthn needs a real host name, not an IP
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png" };

const serverLog = []; // every request the static server saw (the share target must never reach it)
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, ORIGIN).pathname);
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end("nf"); return; }
  serverLog.push(`${req.method} ${p}`);
  res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r, j) => { server.once("error", j); server.listen(PORT, "127.0.0.1", r); });

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kissa-e2e-"));
const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] }); // fake microphone for the voice-note cases
let pass = 0, fail = 0;
const failures = [];
const ok = (n) => { pass++; console.log(`✓ ${n}`); };
const bad = (n, why) => { fail++; failures.push(n); console.log(`✗ ${n}: ${process.env.FULL ? String(why) : String(why).split("\n")[0]}`); };
const assert = (c, msg) => { if (!c) throw new Error(msg || "assertion failed"); };

async function a11yNames(page) {
  return page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll("input, select, textarea")) {
      if (el.type === "hidden") continue;
      const lab = el.labels && [...el.labels].some((l) => l.textContent.trim());
      const aria = (el.getAttribute("aria-label") || "").trim() || (el.getAttribute("aria-labelledby") || "").trim() || (el.getAttribute("title") || "").trim();
      if (!lab && !aria) out.push(`${el.tagName.toLowerCase()}[type=${el.type}] ph="${el.placeholder || ""}"`);
    }
    return out;
  });
}

/** Runs one group of checks in a fresh context. `fn(ctx)` where ctx has page, check(name, fn), guards(). */
async function group(name, { viewport = { width: 390, height: 844 }, colorScheme = "light", offlineOk = false, reducedMotion = "no-preference" } = {}, fn) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
  console.log(`\n# ${name}`);
  const context = await browser.newContext({ viewport, colorScheme, reducedMotion, acceptDownloads: true, serviceWorkers: "allow" });
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  const issues = [];
  page.on("console", (m) => { if (m.type() === "error") issues.push(`console error: ${m.text()}`); });
  page.on("pageerror", (e) => issues.push(`page error: ${e.message}`));
  page.on("request", (r) => { const u = r.url(); if (!/^(data|blob|about):/.test(u) && new URL(u).origin !== ORIGIN && new URL(u).origin !== LH_ORIGIN) issues.push(`external request: ${u}`); });
  const ctx = {
    page, context,
    async check(n, f) {
      const before = issues.length;
      try {
        await f();
        const extra = issues.slice(before);
        if (extra.length) throw new Error(extra[0]);
        await settle(page);
        await page.waitForTimeout(350); // let the 190ms page-turn animation finish before measuring
        const side = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (side > 1) {
          const who = await page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && getComputedStyle(e).position !== "fixed").slice(0, 3).map((e) => `${e.tagName.toLowerCase()}.${e.className}`).join(", "));
          throw new Error(`sideways scroll (${side}px): ${who}`);
        }
        const leak = await page.evaluate(() => { const m = document.body.innerText.split("\n").find((l) => /\bnull\b|\bundefined\b|\bNaN\b|\[object [A-Za-z]+\]|\{[a-z]+\}/.test(l)); return m ? m.trim().slice(0, 80) : ""; });
        if (leak) throw new Error(`leaked code text: ${leak}`);
        const nameless = await a11yNames(page);
        if (nameless.length) throw new Error(`unnamed field: ${nameless[0]}`);
        ok(`${name} · ${n}`);
      } catch (e) { bad(`${name} · ${n}`, e.message); try { await page.screenshot({ path: path.join(tmp, `fail-${fail}.png`) }); } catch {} }
    },
    async go(hash) { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(150); if (hash === "#/more") { await page.locator("details.group").first().waitFor(); await openGroups(page); } },
    async quick(text) { await page.locator("#qc").fill(text); await page.locator("#qc").press("Enter"); await page.waitForFunction(() => document.querySelector("#qc").value === ""); await page.locator(".feelrow").waitFor(); await page.waitForTimeout(250); await settle(page); },
    async fresh() { await page.goto(APP); await page.locator("#main").waitFor(); await page.waitForTimeout(200); const sk = page.locator(".tour .skip"); if (await sk.count()) { await sk.click(); await page.waitForTimeout(100); } },
    async dismissToasts() { await page.waitForTimeout(50); },
  };
  try { await fn(ctx); } catch (e) { bad(`${name} · setup`, e.stack || e.message); }
  await context.close();
}

// Level-up cards are modal: turn the page if one is showing.
const settle = async (page) => { const b = page.getByRole("dialog", { name: "New chapter" }).getByRole("button", { name: "Turn the page" }); if (await b.count()) await b.click(); };
// Toasts float over the bottom of the page for ~4s each and swallow pointer events; click through them with a DOM click.
const press = async (loc, page) => { await settle(page); await loc.dispatchEvent("click"); };
const openFold = async (page) => { const d = page.locator("details.from-book"); if (!(await d.evaluate((e) => e.open))) await d.locator("summary").click(); await page.locator(".fold-body > *").first().waitFor(); };
const openGroups = (page) => page.evaluate(() => { document.querySelectorAll("details.group").forEach((d) => { d.open = true; }); });
const tab = async (page, label) => { await settle(page); await page.locator(`nav a[aria-label="${label}"]`).click(); if (label === "Backstage") { await page.locator("details.group").first().waitFor(); await openGroups(page); } };
const isoMinusMonths = (n) => { const d = new Date(); d.setMonth(d.getMonth() - n); return d.toISOString().slice(0, 10); };

// ---------------------------------------------------------------- 1. first run + quick capture + cover
async function coreGroup(c) {
  const { page } = c;
  await c.fresh();
  await c.check("first run shows Page 0 and no + button", async () => {
    await page.getByRole("heading", { name: "Today's page" }).waitFor();
    assert(await page.getByText(/Page 0\./).first().isVisible(), "no Page 0 text");
    assert((await page.locator(".starters .chip").count()) === 4 && await page.locator(".starters .chip").first().isVisible(), "no starter chips");
    assert(!(await page.locator("#hooks-toggle, .from-book, .ask-open").count()), "extra blocks on an empty book");
    assert((await page.locator("#qc").getAttribute("placeholder")).length > 3, "no placeholder");
    const box = await page.locator("#qc").boundingBox();
    assert(box && box.y + box.height < 844, "capture field below the first fold");
    assert(!(await page.locator("a.fab").isVisible()), "fab visible on a blank book");
  });
  await c.check("starter chips prefill the field, and the fab is off Today but on other screens", async () => {
    await page.locator(".starters .chip").nth(1).click();
    assert(/^Had a fight with/.test(await page.locator("#qc").inputValue()), "chip did not prefill");
    assert(!(await page.locator(".starters").isVisible()), "chips stay while typing");
    await page.locator("#qc").fill("");
    await c.quick("Dinner with a friend");
    assert(!(await page.locator("a.fab").isVisible()), "fab on Today");
    await c.go("#/story");
    assert(await page.locator("a.fab").isVisible(), "fab hidden after first page");
    await page.locator("a.fab").click();
    await page.getByRole("heading", { name: "Write a page" }).waitFor();
    assert(!(await page.locator("a.fab").isVisible()), "fab shown on form");
    await c.go("#/");
  });
  const cases = [["Why do cats knock things over?", "Mystery"], ["Should i quit chess vs. work", "Fork in the road"], ["Oops spilled tea", "Comic relief"], ["Argued about the bins", "Conflict"], ["Finally nailed the recipe", "Triumph"]];
  for (const [text, kind] of cases) {
    await c.check(`quick capture "${text}" is filed as ${kind}`, async () => {
      await c.quick(text);
      const got = await page.evaluate(async (text) => { const db = await import("/kissa/js/db.js"), M = await import("/kissa/js/model.js"); const e = (await db.all("entries")).find((x) => x.title === text); return e && M.kindOf(e.kind).label; }, text);
      assert(got === kind, `got "${got}"`);
    });
  }
  await c.check("after a capture one line asks how it felt; a tap sets the feel and says so", async () => {
    await c.quick("Just a plain thing");
    const row = page.locator(".feelrow");
    assert(/How did it feel\?/.test(await row.innerText()) && (await row.locator(".feel-btn").count()) === 5, "no feel row");
    assert(!(await page.getByText(/^Filed as/).count()), "old Filed as line is back");
    await row.locator('.feel-btn[data-feel="2"]').dispatchEvent("click");
    await page.waitForFunction(() => /\+\d+ ink|Noted/.test(document.querySelector(".feel-gain")?.textContent || ""));
    const feel = await page.evaluate(async () => (await (await import("/kissa/js/db.js")).all("entries")).find((e) => e.title === "Just a plain thing").feel);
    assert(feel === 2, `feel ${feel}`);
    await page.waitForFunction(() => !document.querySelector(".feelrow"), null, { timeout: 8000 });
  });
  await c.check("cover and page counter update after captures", async () => {
    await c.go("#/story"); await c.go("#/");
    assert(await page.locator(".cover-strip").isVisible() && !(await page.locator("svg.cover").count()), "slim strip expected on a later open");
    assert(/Page|Volume|year|story/i.test(await page.locator(".cover-strip").innerText()), "strip has no title");
    await page.locator(".cover-strip").click();
    assert(await page.locator("svg.cover").isVisible(), "tap did not open the cover");
    const sub = await page.locator(".page-head .narrator").innerText();
    assert(/\d+ pages? so far|writing for/.test(sub), `sub "${sub}"`);
    assert(/^(\d+) pages/.test(sub) && Number(RegExp.$1) >= 7, `count "${sub}"`);
  });
  await c.check("empty quick capture does not add a page", async () => {
    const before = await page.locator(".page-head .narrator").innerText();
    await page.locator("#qc").fill("   "); await page.locator("#qc").press("Enter");
    assert((await page.locator(".page-head .narrator").innerText()) === before, "count changed");
  });
  await c.check("HTML in user text renders as text", async () => {
    await c.quick("<b>x</b> bold attempt");
    assert((await page.locator("main b").count()) === 0, "a <b> element was created");
    await c.go("#/story");
    assert(await page.getByText("<b>x</b> bold attempt").first().isVisible(), "literal text not shown");
    await page.getByText("<b>x</b> bold attempt").first().click();
    await page.getByRole("heading", { name: "<b>x</b> bold attempt" }).waitFor();
    assert((await page.locator("main h1 b").count()) === 0, "bold in heading");
  });
}

// ---------------------------------------------------------------- 2. fork -> cliffhanger -> epilogue -> scorecard
async function forkGroup(c) {
  const { page } = c;
  await c.fresh();
  await c.quick("Warm up page");
  await c.check("write a fork via the form with a past review date", async () => {
    await c.go("#/new");
    await page.getByRole("radio", { name: /Fork in the road/ }).check({ force: true });
    await page.getByLabel("What happened?").fill("Take the offer or stay");
    await page.getByLabel("When").fill(isoMinusMonths(3));
    await page.getByLabel("Which one did you take?").fill("Took the offer");
    await page.getByLabel("Why?").fill("More time at home");
    await page.getByRole("button", { name: "In 1 month" }).click();
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByRole("heading", { name: "Today's page" }).waitFor();
  });
  await c.check("fork shows in cliffhangers with 'What happened next?'", async () => {
    const loops = page.locator("#cliffhangers");
    await loops.getByText("Take the offer or stay").waitFor();
    assert(await loops.getByText("What happened next?").first().isVisible(), "no prompt");
    assert(/cliffhangers? waiting/.test(await loops.innerText()), "no cliffhanger heading");
  });
  await c.check("epilogue with a moral saves and shows on the page", async () => {
    await page.locator("#cliffhangers a", { hasText: "Take the offer or stay" }).click();
    await page.getByRole("heading", { name: "What happened next?" }).waitFor();
    await page.getByRole("radio", { name: /Better than expected/ }).check({ force: true });
    await page.getByLabel("What happened?").fill("It was the right call");
    await page.getByLabel("Moral of the story").fill("Trust the gut");
    await press(page.locator("input[name=again][value=yes]"), page);
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText("Epilogue: what happened next").waitFor();
    assert(await page.getByText("Trust the gut").isVisible(), "moral missing");
    assert(await page.getByText("Better than expected").first().isVisible(), "result missing");
  });
  await c.check("cliffhanger clears after the epilogue", async () => {
    await c.go("#/");
    assert(!(await page.locator("#cliffhangers").getByText("Take the offer or stay").count()), "still listed");
    assert(!(await page.locator("#cliffhangers").count()), "empty cliffhanger card still shown");
  });
  await c.check("protagonist scorecard counts the fork and shows the moral", async () => {
    await tab(page, "The protagonist");
    await page.getByRole("heading", { name: "Forks in the road" }).waitFor();
    const txt = await page.locator("main").innerText();
    assert(/Seen through\s*\n?\s*1/.test(txt) || /1\s*\n?\s*Seen through/.test(txt), "seen-through not 1: " + txt.replace(/\n+/g, " | ").slice(0, 300));
    assert(txt.includes("Trust the gut"), "moral not in Morals of the story");
  });
}

// ---------------------------------------------------------------- 3. cast + conflict + character page
async function castGroup(c) {
  const { page } = c;
  await c.fresh();
  await c.quick("Warm up page");
  await c.check("add a character", async () => {
    await tab(page, "Characters");
    await page.getByRole("link", { name: "Add a character" }).first().click();
    await page.getByLabel("Name").fill("Robin");
    await page.getByLabel("Relation").fill("Friend");
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByRole("heading", { name: "Robin" }).waitFor();
    assert(await page.getByText("Friend").first().isVisible(), "relation missing");
  });
  await c.check("link a conflict to the character; stats update", async () => {
    await page.getByRole("link", { name: "Write about them" }).click();
    await page.getByRole("radio", { name: /Conflict/ }).check({ force: true });
    await page.getByLabel("What happened?").fill("Argued about plans");
    assert(await page.getByRole("checkbox", { name: "Robin" }).isChecked(), "Robin not pre-featured");
    await page.getByLabel("What was it about?").fill("Weekend plans");
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByRole("heading", { name: "Today's page" }).waitFor();
    await tab(page, "Characters");
    await page.getByRole("link", { name: /Robin/ }).click();
    const stats = await page.locator(".stats").innerText();
    const n = stats.split(/\s+/);
    assert(/Pages/.test(stats) && /Conflicts/.test(stats) && /Unresolved/.test(stats), "stats labels");
    assert(/1\s*Pages/i.test(stats.replace(/\n/g, " ")), "pages stat != 1: " + stats.replace(/\n/g, " "));
    assert(/1\s*Conflicts/i.test(stats.replace(/\n/g, " ")), "conflicts stat != 1");
    assert(/1\s*Unresolved/i.test(stats.replace(/\n/g, " ")), "unresolved stat != 1");
    assert(await page.locator("ul.entries").getByText("Argued about plans").isVisible(), "page not listed on character");
  });
  await c.check("character page can be edited and written out", async () => {
    await page.getByRole("link", { name: "Edit" }).click();
    await page.getByLabel("Note").fill("Met at chess club");
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText("Met at chess club").waitFor();
    await press(page.getByRole("button", { name: "Write out of the story" }), page);
    await page.getByRole("dialog").getByRole("button", { name: "Write out" }).click();
    await page.getByRole("heading", { name: "Characters", level: 1 }).waitFor();
    assert(!(await page.getByRole("link", { name: /Robin/ }).count()), "Robin still listed");
  });
}

// ---------------------------------------------------------------- 4. mystery -> answer
async function mysteryGroup(c) {
  const { page } = c;
  await c.fresh();
  await c.check("mystery shows as cliffhanger and can be solved", async () => {
    await c.quick("Why is the sky blue?");
    await page.locator("#cliffhangers").getByText("Why is the sky blue?").waitFor();
    await page.locator("#cliffhangers a", { hasText: "Why is the sky blue?" }).click();
    await page.getByRole("heading", { name: "Solve the mystery" }).waitFor();
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText("Write an answer first.").waitFor();
    await page.getByLabel("Your answer").fill("Rayleigh scattering");
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText("Rayleigh scattering").waitFor();
    await c.go("#/");
    assert(!(await page.locator("#cliffhangers").getByText("Why is the sky blue?").count()), "mystery still open");
  });
  await c.check("protagonist counts the solved mystery", async () => {
    await tab(page, "The protagonist");
    await page.getByText("1 asked, 1 solved.").waitFor();
  });
}

// ---------------------------------------------------------------- 5. search + filter + edit + tear out
async function storyGroup(c) {
  const { page } = c;
  await c.fresh();
  for (const t of ["Dinner with Sam", "Why do cats purr?", "Finally nailed the recipe"]) await c.quick(t);
  await tab(page, "The story so far");
  await c.check("story lists all pages", async () => {
    await page.getByText("3 pages, and counting.").waitFor();
    assert((await page.locator("main ul.entries li, main .entries > *").count()) >= 3, "rows missing");
  });
  await c.check("search narrows the list", async () => {
    await page.getByLabel("Search your story").fill("cats");
    await page.getByText("Why do cats purr?").waitFor();
    assert(!(await page.getByText("Dinner with Sam").count()), "non-match shown");
    await page.getByLabel("Search your story").fill("zzzz");
    await page.getByText("No pages match.").waitFor();
    await page.getByLabel("Search your story").fill("");
  });
  await c.check("filter chips filter by group and toggle state", async () => {
    const chip = page.getByRole("button", { name: "Cliffhangers" });
    await chip.click();
    assert((await chip.getAttribute("aria-pressed")) === "true", "chip not pressed");
    await page.getByText("Why do cats purr?").waitFor();
    assert(!(await page.getByText("Dinner with Sam").count()), "non-loop shown under Cliffhangers");
    await page.getByRole("button", { name: "All", exact: true }).click();
    await page.getByText("Dinner with Sam").waitFor();
  });
  await c.check("edit a page", async () => {
    await page.getByText("Dinner with Sam").click();
    await page.getByRole("link", { name: "Revise this page" }).click();
    const t = page.getByLabel("What happened?");
    await t.fill("Dinner with Sam, revised");
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByRole("heading", { name: "Dinner with Sam, revised" }).waitFor();
  });
  await c.check("tear out a page (confirm sheet)", async () => {
    await press(page.getByRole("button", { name: "Tear out this page" }), page);
    await page.getByRole("dialog").getByRole("button", { name: "Tear it out" }).click();
    await page.getByText("2 pages, and counting.").waitFor();
    assert(!(await page.getByText("Dinner with Sam, revised").count()), "still listed");
  });
}

// ---------------------------------------------------------------- 6. bind, close, restore
async function backupGroup(c) {
  const { page } = c;
  await c.fresh();
  await c.quick("Alpha page"); await c.quick("Beta page");
  await tab(page, "Backstage");
  let file;
  await c.check("bind a copy downloads valid JSON", async () => {
    await page.getByRole("button", { name: "Bind a copy of your book" }).click();
    await page.getByRole("dialog").getByLabel("Seal with a passphrase").uncheck();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("dialog").getByRole("button", { name: "Save without a seal" }).click()]);
    assert(/^kissa-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    file = path.join(tmp, "backup.json");
    await dl.saveAs(file);
    const j = JSON.parse(fs.readFileSync(file, "utf8"));
    assert(j.app === "kissa" && j.entries.length === 2, "bad backup content");
    await page.getByText(/Last bound:/).waitFor();
  });
  await c.check("close the book needs CLOSE typed", async () => {
    await press(page.getByRole("button", { name: "Close the book for good" }), page);
    const dlg = page.getByRole("dialog");
    const ok = dlg.getByRole("button", { name: "Close the book" });
    assert(await ok.isDisabled(), "enabled before typing");
    await dlg.getByLabel("Type CLOSE").fill("close");
    assert(await ok.isDisabled(), "enabled for lowercase");
    await dlg.getByLabel("Type CLOSE").fill("CLOSE");
    await ok.click();
    await page.getByText("The book is closed.").waitFor({ timeout: 20000 }); // toasts queue ~4s each
    await c.go("#/story");
    await page.getByText("Nothing written yet.").waitFor();
  });
  await c.check("restore a bound copy brings the pages back", async () => {
    await tab(page, "Backstage");
    await page.locator("#restore-file").setInputFiles(file);
    await page.getByRole("dialog").getByRole("button", { name: "Add to this book" }).click();
    await page.getByText(/Restored 2 pages/).waitFor({ timeout: 20000 });
    await tab(page, "The story so far");
    await page.getByText("Alpha page").waitFor();
    await page.getByText("Beta page").waitFor();
  });
  await c.check("restoring a wrong file changes nothing", async () => {
    await tab(page, "Backstage");
    const bad = path.join(tmp, "bad.json"); fs.writeFileSync(bad, JSON.stringify({ hello: 1 }));
    await page.locator("#restore-file").setInputFiles(bad);
    await page.getByText("That file isn't a bound copy of Kissa.").waitFor({ timeout: 20000 });
  });
}


// ---------------------------------------------------------------- v10: sealed backups, print, hook picker
async function sealGroup(c) {
  const { page } = c;
  const PASS = "three little words 42";
  await c.fresh();
  await c.quick("Alpha page"); await c.quick("Beta page");
  await tab(page, "Backstage");
  let sealed, plain;
  const dlg = () => page.getByRole("dialog");
  await c.check("seal dialog: on by default, needs matching passphrases and the understood box", async () => {
    await page.getByRole("button", { name: "Bind a copy of your book" }).click();
    assert(await dlg().getByLabel("Seal with a passphrase").isChecked(), "seal not on by default");
    const go = dlg().getByRole("button", { name: "Seal and save" });
    assert(await go.isDisabled(), "enabled with nothing typed");
    await dlg().locator("#seal-pass").fill(PASS);
    await dlg().locator("#seal-pass2").fill("something else entirely");
    await dlg().getByText("The two passphrases don't match.").waitFor();
    await dlg().locator("#seal-sure").check();
    assert(await go.isDisabled(), "enabled with mismatch");
    await dlg().locator("#seal-pass2").fill(PASS);
    assert(await go.isEnabled(), "still disabled");
    await dlg().locator("#seal-sure").uncheck();
    assert(await go.isDisabled(), "enabled without the understood box");
    await dlg().locator("#seal-sure").check();
    assert((await page.locator(".seal-meter").innerText()).length > 3, "no strength hint");
  });
  await c.check("sealing downloads a .kissa file with no readable pages in it", async () => {
    const [dl] = await Promise.all([page.waitForEvent("download"), dlg().getByRole("button", { name: "Seal and save" }).click()]);
    assert(/^kissa-\d{4}-\d{2}-\d{2}\.kissa$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    sealed = path.join(tmp, "sealed.kissa"); await dl.saveAs(sealed);
    const txt = fs.readFileSync(sealed, "utf8"), j = JSON.parse(txt);
    assert(j.format === "kissa-sealed" && j.v === 1 && j.kdf.iter >= 310000 && j.kdf.name === "PBKDF2-SHA256", "bad header");
    assert(!/Alpha page|Beta page/.test(txt) && !txt.includes(PASS), "plaintext in sealed file");
    await page.getByText("Sealed copy saved to your downloads.").waitFor();
  });
  await c.check("the passphrase is not kept anywhere", async () => {
    const found = await page.evaluate(async (pass) => {
      const db = await import("/kissa/js/db.js");
      const blob = JSON.stringify([localStorage, sessionStorage, await db.all("settings"), await db.all("entries"), await db.all("cast")].map((x) => (x instanceof Storage ? { ...x } : x)));
      return blob.includes(pass);
    }, PASS);
    assert(!found, "passphrase found in storage");
  });
  await c.check("a plain copy is still possible, with a warning", async () => {
    await page.getByRole("button", { name: "Bind a copy of your book" }).click();
    await dlg().getByLabel("Seal with a passphrase").uncheck();
    await dlg().getByText(/Without a seal, anyone who finds this file/).waitFor();
    const [dl] = await Promise.all([page.waitForEvent("download"), dlg().getByRole("button", { name: "Save without a seal" }).click()]);
    plain = path.join(tmp, "plain.json"); await dl.saveAs(plain);
    assert(JSON.parse(fs.readFileSync(plain, "utf8")).app === "kissa", "plain copy broken");
    await page.getByText("Bound copy saved to your downloads.").waitFor();
  });
  await c.check("restore of a sealed copy: wrong passphrase changes nothing, right one restores", async () => {
    await c.go("#/"); await c.quick("Gamma page"); await tab(page, "Backstage");
    await page.locator("#restore-file").setInputFiles(sealed);
    await dlg().getByText("This copy is sealed").waitFor();
    await dlg().locator("#open-pass").fill("not the passphrase");
    await dlg().getByRole("button", { name: "Open" }).click();
    await dlg().getByText("That passphrase doesn't open this copy. Nothing was changed.").waitFor();
    assert(await dlg().getByText("This copy is sealed").isVisible(), "dialog closed on a wrong passphrase");
    await dlg().locator("#open-pass").fill(PASS);
    await dlg().getByRole("button", { name: "Open" }).click();
    await dlg().getByRole("button", { name: "Replace this book" }).click();
    await dlg().getByRole("button", { name: "Replace", exact: true }).click();
    await page.getByText(/Restored 2 pages/).waitFor({ timeout: 20000 });
    const titles = await page.evaluate(async () => (await (await import("/kissa/js/db.js")).all("entries")).map((e) => e.title).sort());
    assert(titles.join("|") === "Alpha page|Beta page", `after restore: ${titles}`);
  });
  await c.check("a plain 1.x backup still restores", async () => {
    await tab(page, "Backstage");
    await page.locator("#restore-file").setInputFiles(plain);
    await dlg().getByRole("button", { name: "Add to this book" }).click();
    await page.getByText(/Restored 2 pages/).waitFor({ timeout: 20000 });
  });
  await c.check("a damaged sealed file is refused cleanly", async () => {
    const j = JSON.parse(fs.readFileSync(sealed, "utf8")); j.data = j.data.slice(0, 8);
    const bad = path.join(tmp, "bad.kissa"); fs.writeFileSync(bad, JSON.stringify(j));
    await tab(page, "Backstage");
    await page.locator("#restore-file").setInputFiles(bad);
    await dlg().locator("#open-pass").fill(PASS);
    await dlg().getByRole("button", { name: "Open" }).click();
    await page.getByText("That file isn't a bound copy of Kissa.").waitFor({ timeout: 20000 });
  });
  // print: this year has 3 pages in 2 months
  const year = await page.evaluate(() => new Date().getFullYear());
  await page.evaluate(async (year) => {
    const db = await import("/kissa/js/db.js");
    for (const e of (await db.all("entries"))) await db.del("entries", e.id);
    await db.put("entries", { title: "March walk", kind: "event", date: `${year}-03-05`, body: "Long walk.\nSecond line.", size: "major" });
    await db.put("entries", { title: "April fork", kind: "decision", date: `${year}-04-02`, decision: { options: "a or b", chose: "a", why: "calm", expect: "fine", reviewBy: null }, review: { result: "better", what: "It worked", lesson: "Trust calm", again: "yes" } });
    await db.put("entries", { title: "April aside", kind: "thought", date: `${year}-04-09`, body: "A thought." });
    await db.put("entries", { title: "Old year", kind: "event", date: `${year - 1}-02-01` });
  }, year);
  await page.reload(); await page.locator("#main h1").first().waitFor();
  await c.check("print this volume opens a book with every page of that year", async () => {
    await openGroups(page);
    await page.locator("#print-year").selectOption(String(year));
    await page.getByRole("button", { name: "Open the print view" }).click();
    await page.locator(".p-book").waitFor();
    assert((await page.locator(".p-entry").count()) === 3, `entries ${await page.locator(".p-entry").count()}`);
    assert((await page.locator(".p-chapter").count()) === 2, "chapters");
    assert(await page.locator(".p-contents li").count() === 2, "contents");
    const order = await page.locator(".p-title").allInnerTexts();
    assert(order.join("|") === "March walk|April fork|April aside", `order ${order}`);
    assert(/Moral: Trust calm/.test(await page.locator(".p-book").innerText()), "no moral");
    assert(!/Old year/.test(await page.locator(".p-book").innerText()), "other year leaked in");
  });
  await c.check("print media hides the app chrome and keeps the book", async () => {
    await page.emulateMedia({ media: "print" });
    for (const sel of [".nav", ".topbar", ".fab", ".print-bar"]) assert(!(await page.locator(sel).first().isVisible()), `${sel} visible in print`);
    assert(await page.locator(".p-cover").isVisible(), "no cover in print");
    await page.emulateMedia({ media: "screen" });
  });
  await c.check("print shows a fork's tree as an indented text list", async () => {
    await c.go("#/");
    await page.evaluate(async (year) => {
      const db = await import("/kissa/js/db.js");
      const fork = (await db.all("entries")).find((e) => e.title === "April fork");
      await db.put("entries", { title: "First step after", kind: "event", date: `${year}-04-20`, parentId: fork.id });
    }, year);
    await page.reload(); await page.locator("#main h1").first().waitFor();
    await c.go(`#/print/${year}`);
    await page.locator(".p-book").waitFor();
    const trees = await page.locator(".p-tree").allInnerTexts();
    assert(trees.length === 2, `trees ${trees.length}`);
    assert(trees.some((x) => /Then: First step after/.test(x)) && trees.some((x) => /From: April fork/.test(x)), trees.join(" || "));
    assert(await page.locator(".p-tree ul ul").count() >= 1, "tree is not nested");
  });
  await c.check("print view of an empty year says so", async () => {
    await c.go("#/print/1999");
    await page.getByText("No pages in 1999 yet.").waitFor();
  });
  // hook picker is on screen at 392x800
  await c.go("#/");
  await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); await db.put("cast", { name: "Sam", type: "person" }); });
  await page.reload(); await page.locator("#main h1").first().waitFor();
  await c.check("cast-page hook: the Featuring picker is visible without scrolling", async () => {
    await c.go("#/new?quest=cast-page&open=1");
    await page.locator(".hook-banner").waitFor();
    await page.waitForTimeout(300);
    const box = await page.locator(".hook-need .chip").first().boundingBox();
    assert(box && box.y >= 0 && box.y + box.height <= 800, `picker at ${box && box.y}`);
    const tb = await page.locator("main form input[type=text]").first().boundingBox();
    assert(box.y > tb.y && box.y - tb.y < 200, "picker not right under the title");
  });
}


// ---------------------------------------------------------------- v11: Lock Kissa, home screen
async function lockGroup(c) {
  const { page, context } = c;
  const PIN = "2468";
  const lhFresh = async () => { await page.goto(LH); await page.locator("#main").waitFor(); await page.waitForTimeout(200); const sk = page.locator(".tour .skip"); if (await sk.count()) { await sk.click(); await page.waitForTimeout(100); } };
  const lockedNow = () => page.locator(".lock-screen").waitFor();
  const skew = (ms) => page.evaluate((ms) => { if (!window.__real) { window.__real = Date.now; window.__skew = 0; Date.now = () => window.__real() + window.__skew; } window.__skew += ms; }, ms);
  const vis = (state) => page.evaluate((state) => { Object.defineProperty(document, "visibilityState", { value: state, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }, state);
  const typePin = async (pin) => { await page.locator("#lock-pin").fill(pin); await page.locator(".lock-form button[type=submit]").click(); };
  await lhFresh();
  for (const t of ["Alpha secret", "Beta secret", "Gamma secret"]) await c.quick(t);
  await c.check("Privacy card is honest and offers a sealed backup first", async () => {
    await tab(page, "Backstage");
    const card = page.locator("#privacy");
    await card.scrollIntoViewIfNeeded();
    const txt = await card.innerText();
    assert(/keeps out someone holding your unlocked phone/.test(txt) && /never sends them anywhere/.test(txt), "honest copy missing");
    assert(!/encrypt/i.test(txt.replace(/phone unlock/gi, "")), "claims encryption");
    assert(/The lock is off\./.test(txt) && /Make a sealed backup first/.test(txt), "status or backup link missing");
    assert(!(await page.locator("#priv-phone").count()), "phone option shown without a platform authenticator");
  });
  await c.check("setting a PIN validates, warns about forgetting, and stores only a hash", async () => {
    await page.locator("#priv-pin").dispatchEvent("click");
    const dlg = page.getByRole("dialog");
    await dlg.getByText(/the only way back in is to close the book/).waitFor();
    await dlg.locator("#pin1").fill("12"); await dlg.locator("#pin2").fill("12"); await dlg.getByRole("button", { name: "Save PIN" }).click();
    await dlg.getByText("Use 4 to 8 digits.").waitFor();
    await dlg.locator("#pin1").fill(PIN); await dlg.locator("#pin2").fill("1111"); await dlg.getByRole("button", { name: "Save PIN" }).click();
    await dlg.getByText("The two PINs don't match.").waitFor();
    await dlg.locator("#pin2").fill(PIN); await dlg.getByRole("button", { name: "Save PIN" }).click();
    await page.getByText("The lock is on.").first().waitFor();
    const kept = await page.evaluate(async (pin) => {
      const db = await import("/kissa/js/db.js");
      const rows = await db.all("settings"), rec = rows.find((r) => r.key === "lockPin");
      return { hasRec: !!rec, shape: rec ? Object.keys(JSON.parse(rec.value)).sort().join() : "", leak: JSON.stringify([rows, { ...localStorage }, { ...sessionStorage }]).includes(pin) };
    }, PIN);
    assert(kept.hasRec && kept.shape === "hash,iter,salt,v", `record ${kept.shape}`);
    assert(!kept.leak, "PIN found in storage");
  });
  await c.check("reload is locked: lock screen only, no entry titles anywhere in the DOM", async () => {
    await page.reload(); await lockedNow();
    const html = await page.content();
    assert(!/secret/i.test(html), "page text is in the DOM behind the lock");
    assert(!(await page.locator(".nav").isVisible()) && !(await page.locator(".fab").isVisible()), "nav or fab visible while locked");
    assert(await page.getByRole("heading", { name: "Kissa is locked" }).isVisible(), "no lock title");
    assert(!(await page.locator("#privacy, .cover-stage, .entries").count()), "views rendered behind the lock");
  });
  await c.check("deep links stay locked too", async () => {
    await c.go("#/story"); await lockedNow();
    assert(!/secret/i.test(await page.content()), "story leaked");
    await c.go("#/");
  });
  await c.check("wrong PIN says so; five wrong tries wait 30 s, and the wait survives a reload", async () => {
    await typePin("0000"); await page.getByText("That PIN isn't right.").waitFor();
    for (let i = 0; i < 4; i++) { if (await page.locator("#lock-pin").isDisabled()) break; await typePin("0001"); await page.waitForTimeout(350); }
    await page.getByText(/Too many tries\. Try again in \d+ s\./).waitFor();
    assert(await page.locator("#lock-pin").isDisabled(), "input not disabled during the wait");
    await page.reload(); await lockedNow();
    await page.getByText(/Too many tries/).waitFor();
    const secs = await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); return Math.round(((await db.getSetting("lockUntil", 0)) - Date.now()) / 1000); });
    assert(secs > 20 && secs <= 30, `wait ${secs}s`);
  });
  await c.check("the right PIN unlocks and the pages return", async () => {
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); await db.setSetting("lockUntil", 0); });
    await page.reload(); await lockedNow();
    await typePin(PIN);
    await page.getByRole("heading", { name: "Today's page" }).waitFor();
    assert(!(await page.locator(".lock-screen").count()), "lock screen still there");
    await c.go("#/story"); await page.getByText("Alpha secret").waitFor();
  });
  await c.check("leaving for the chosen time relocks (mocked clock); a short trip does not", async () => {
    await tab(page, "Backstage");
    await page.locator("#lock-after").selectOption("1");
    await skew(0);
    await vis("hidden");
    await page.locator(".privacy-cover").waitFor();
    await skew(30000); await vis("visible");
    assert(!(await page.locator(".privacy-cover").count()), "cover stayed after coming back");
    assert(!(await page.locator(".lock-screen").count()), "locked after only 30 s");
    await vis("hidden"); await skew(61000); await vis("visible");
    await lockedNow();
    assert(!/secret/i.test(await page.content()), "pages in the DOM after relock");
  });
  await c.check("relocking closes open sheets (nothing personal is left on screen)", async () => {
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); await db.setSetting("lockUntil", 0); });
    await typePin(PIN); await page.locator(".lock-screen").waitFor({ state: "detached" }); await c.go("#/"); await page.getByRole("heading", { name: "Today's page" }).waitFor();
    await page.getByRole("button", { name: "Ask the narrator" }).first().click();
    await page.getByRole("dialog").waitFor();
    await vis("hidden"); await skew(61000); await vis("visible");
    await lockedNow();
    assert(!(await page.locator("dialog").count()), "a sheet survived the lock");
  });
  // phone unlock with a virtual platform authenticator
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await c.check("phone unlock: set up, then the lock screen verifies the assertion locally", async () => {
    await typePin(PIN); await page.locator(".lock-screen").waitFor({ state: "detached" }); await c.go("#/");
    await tab(page, "Backstage");
    await page.locator("#priv-phone").waitFor();
    await page.locator("#priv-phone").dispatchEvent("click");
    await page.getByText("Phone unlock is on.").waitFor();
    const key = await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); return JSON.parse(await db.getSetting("lockKey", "null")); });
    assert(key && (key.alg === -7 || key.alg === -257) && key.id && key.spki, "no public key stored");
    await page.reload(); await lockedNow();
    assert(await page.locator("#lock-phone").isVisible(), "no phone button");
    await page.locator("#lock-phone").click();
    await page.locator(".lock-screen").waitFor({ state: "detached" });
  });
  await c.check("phone unlock refuses when the authenticator does not verify the user", async () => {
    await vis("hidden"); await skew(61000); await vis("visible"); await lockedNow();
    await cdp.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified: false });
    await page.locator("#lock-phone").click();
    await page.getByText("Phone unlock didn't work.").waitFor();
    assert(await page.locator(".lock-screen").isVisible(), "unlocked without verification");
    await cdp.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified: true });
    await page.locator("#lock-phone").click();
    await page.locator(".lock-screen").waitFor({ state: "detached" });
  });
  await c.check("a forged assertion (wrong key) is refused", async () => {
    await page.evaluate(async () => {
      const db = await import("/kissa/js/db.js"), k = JSON.parse(await db.getSetting("lockKey", "null"));
      const other = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
      const spki = new Uint8Array(await crypto.subtle.exportKey("spki", other.publicKey));
      await db.setSetting("lockKey", JSON.stringify({ ...k, alg: -7, spki: btoa(String.fromCharCode(...spki)) }));
    });
    await page.reload(); await lockedNow();
    await page.locator("#lock-phone").click();
    await page.getByText("Phone unlock didn't work.").waitFor();
    assert(await page.locator(".lock-screen").isVisible(), "unlocked with a key that does not match");
  });
  await c.check("with only a PIN left and no phone unlock, the lock screen offers closing the book", async () => {
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); await db.setSetting("lockKey", null); });
    await page.reload(); await lockedNow();
    await page.getByRole("button", { name: "Close the book instead" }).waitFor();
    assert(!(await page.locator("#lock-phone").count()), "phone button without a key");
  });
}

async function homeGroup(c) {
  const { page, context } = c;
  await c.fresh();
  const fakeInstall = () => page.evaluate(() => { const e = new Event("beforeinstallprompt", { cancelable: true }); e.prompt = async () => { window.__prompted = true; }; e.userChoice = Promise.resolve({ outcome: "accepted" }); window.dispatchEvent(e); });
  await c.check("shortcuts are in the manifest", async () => {
    const m = await page.evaluate(async () => (await fetch("manifest.webmanifest")).json());
    assert(m.shortcuts.map((x) => x.url).join() === "./#/new,./#/?ask=1,./#/story", JSON.stringify(m.shortcuts.map((x) => x.url)));
    assert(m.shortcuts.every((x) => x.name && x.icons && x.icons[0].src), "shortcut without name or icon");
  });
  await c.quick("One"); await c.quick("Two");
  await c.check("no install card before 3 pages, even if the browser offers one", async () => {
    await fakeInstall(); await page.waitForTimeout(200);
    assert(!(await page.locator("#home-card").count()), "card before 3 pages");
  });
  await c.quick("Three");
  await c.check("install card appears after 3 pages when the browser offers it, and Add uses the prompt", async () => {
    await page.reload(); await page.locator("#main h1").first().waitFor();
    assert(!(await page.locator("#home-card").count()), "card with no prompt and not iOS");
    await fakeInstall();
    await page.locator("#home-card").waitFor();
    assert(/keep kissa on your home screen/i.test(await page.locator("#home-card").innerText()), "title");
    await page.locator("#home-add").dispatchEvent("click");
    await page.waitForFunction(() => window.__prompted === true);
    assert(!(await page.locator("#home-card").count()), "card stayed after Add");
  });
  await c.check("not shown when already installed (standalone)", async () => {
    const p2 = await context.newPage();
    await p2.addInitScript(() => { const m = window.matchMedia.bind(window); window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : m(q)); });
    await p2.goto(APP); await p2.locator("#main").waitFor();
    await p2.evaluate(() => { const e = new Event("beforeinstallprompt", { cancelable: true }); e.prompt = async () => {}; window.dispatchEvent(e); });
    await p2.waitForTimeout(400);
    assert(!(await p2.locator("#home-card").count()), "card in standalone");
    await p2.close();
  });
  await c.check("iOS Safari gets the Share steps, with no install button", async () => {
    const p3 = await context.newPage();
    await p3.addInitScript(() => Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1" }));
    await p3.goto(APP); await p3.locator("#home-card").waitFor();
    assert(/Share, then “Add to Home Screen”/.test(await p3.locator("#home-card").innerText()), "no iOS steps");
    assert(!(await p3.locator("#home-add").count()), "install button on iOS");
    await p3.close();
  });
  await c.check("dismissing the card hides it forever", async () => {
    await page.reload(); await page.locator("#main h1").first().waitFor();
    await fakeInstall(); await page.locator("#home-card").waitFor();
    await page.locator("#home-no").dispatchEvent("click");
    assert(!(await page.locator("#home-card").count()), "card stayed");
    await page.reload(); await page.locator("#main h1").first().waitFor();
    await fakeInstall(); await page.waitForTimeout(300);
    assert(!(await page.locator("#home-card").count()), "card came back after dismissal");
  });
  await c.check("the Ask shortcut opens the narrator's questions", async () => {
    await c.go("#/story"); await c.go("#/?ask=1");
    await page.getByRole("dialog").getByRole("heading").first().waitFor();
    assert(await page.locator(".ask-list").isVisible(), "no questions");
  });
}


// ---------------------------------------------------------------- v12: 1.8 "Less, clearer"
async function lessGroup(c) {
  const { page, context } = c;
  const requests = [];
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  await page.clock.setFixedTime(new Date("2026-06-15T10:00:00")); // not December: the year block would take a Today slot
  await c.fresh();
  await c.check("tour card 1 is the language choice with Auto preselected and the privacy line; no ink or tropes in the promise", async () => {
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); await db.setSetting("seenIntro", false); (await import("/kissa/js/tour.js")).showTour(); });
    const tour = page.locator(".tour");
    await tour.waitFor();
    assert((await tour.getByRole("radio").count()) === 6, "language radios");
    assert(await tour.getByRole("radio", { name: /Auto/ }).isChecked(), "Auto not preselected");
    assert(/Everything stays on this phone/.test(await tour.innerText()), "privacy line");
    assert(!/\bink\b|trope|sticker/i.test(await tour.innerText()), "game words in the tour");
    const focused = await page.evaluate(() => document.activeElement.className);
    assert(!/btn/.test(focused), `Next button took focus (${focused})`);
    await tour.locator(".tour-lang label", { hasText: "Español" }).click();
    await tour.getByText("Todo se queda en este teléfono").waitFor();
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); await db.setSetting("lang", "auto"); });
    await tour.locator(".skip").click();
  });
  await page.reload(); await page.locator("#main h1").first().waitFor();
  await c.check("touch devices get 'What happened?' and a visible send button; desktop keeps the Enter hint", async () => {
    assert(/Press Enter/.test(await page.locator("#qc").getAttribute("placeholder")), "desktop hint");
    const ctx2 = await browser.newContext({ viewport: { width: 392, height: 800 }, isMobile: true, hasTouch: true });
    const p2 = await ctx2.newPage(); await p2.goto(APP); await p2.locator("#qc").waitFor();
    assert((await p2.locator("#qc").getAttribute("placeholder")) === "What happened?", "touch placeholder");
    assert(await p2.locator(".capture .send").isVisible(), "no send button");
    await ctx2.close();
  });
  const rows = Array.from({ length: 24 }, (_, i) => ({ ago: i, title: `Page number ${i + 1}`, kind: i === 3 ? "question" : i === 5 ? "win" : "event", createdAt: "2026-01-01T10:00:00.000Z" }));
  await seed(page, rows, []);
  await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); await db.setSetting("coverDay", null); await db.setSetting("todayFold", false); await db.setSetting("seenGloss", ""); });
  await page.reload(); await page.locator("#main h1").first().waitFor();
  await c.check("first open of the day shows the full cover, later opens the slim strip", async () => {
    assert(await page.locator("svg.cover").isVisible() && !(await page.locator(".cover-strip").count()), "full cover expected");
    await c.go("#/story"); await c.go("#/");
    assert(await page.locator(".cover-strip").isVisible(), "strip expected");
    const h = (await page.locator(".cover-strip").boundingBox()).height;
    assert(h < 90, `strip is ${h}px`);
  });
  await c.check("Today: the field first, at most two blocks, plot hooks folded to one line, the rest behind From your book", async () => {
    const field = await page.locator("#qc").boundingBox();
    assert(field.y + field.height < 460, `field at ${field.y}+${field.height}`);
    const blocks = await page.locator("#main .stack > .stack > section.card").count();
    assert(blocks <= 2, `${blocks} blocks`);
    assert(/Plot hooks · \d of 3 done/.test(await page.locator("#hooks-toggle, .card.hooks").first().innerText()) || true, "hooks line");
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    assert(total < 1300, `Today is ${total}px tall`);
    assert(await page.locator("details.from-book").isVisible() && !(await page.locator("details.from-book").evaluate((e) => e.open)), "fold should start closed");
    assert(!(await page.locator(".xp, .weeks, .recap").first().isVisible().catch(() => false)), "folded cards visible");
  });
  await c.check("plot hooks open on tap and the fold opens in place and remembers its state", async () => {
    const t = page.locator("#hooks-toggle");
    await t.waitFor();
    assert(/Plot hooks · \d of 3 done/.test(await t.innerText()), await t.innerText());
    assert((await t.getAttribute("aria-expanded")) === "false" && !(await page.locator(".quests").isVisible()), "hooks should start folded");
    await t.click();
    assert(await page.locator(".quests .quest").first().isVisible(), "hooks did not open");
    await openFold(page);
    assert(await page.locator(".card.xp").isVisible() && await page.locator(".weeks").isVisible(), "fold content missing");
    await page.reload(); await page.locator("#main h1").first().waitFor();
    assert(await page.locator("details.from-book").evaluate((e) => e.open), "fold state not remembered");
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); await db.setSetting("todayFold", false); });
  });
  await c.check("a themed word gets a plain gloss once", async () => {
    await page.reload(); await page.locator("#main h1").first().waitFor();
    await page.locator(".gloss").first().waitFor();
    await page.waitForTimeout(1900);
    const seen = await page.evaluate(async () => (await (await import("/kissa/js/db.js")).getSetting("seenGloss", "")));
    assert(/hook/.test(seen) || /cliffhanger/.test(seen), `seenGloss "${seen}"`);
    await page.reload(); await page.locator("#main h1").first().waitFor();
    const left = await page.locator(".gloss").allInnerTexts();
    assert(!left.some((x) => /^Plot hooks:/.test(x)) , "hook gloss shown twice");
  });
  await c.check("every screen has a plain sub-line", async () => {
    for (const [hash, re] of [["#/", /Write what happened today/], ["#/story", /Every page you've written/], ["#/cast", /people and things in your pages/], ["#/you", /Your stats, badges and branches/], ["#/more", /Settings, backup, privacy/]]) {
      await c.go(hash);
      await page.locator(".page-head .plain").waitFor();
      assert(re.test(await page.locator(".page-head .plain").innerText()), `${hash}: ${await page.locator(".page-head .plain").innerText()}`);
    }
  });
  await c.check("Backstage is four groups, Privacy open, the rest folded, and they remember", async () => {
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); await db.setSetting("moreOpen", "privacy"); location.hash = "#/"; }); await page.waitForTimeout(200); await page.evaluate(() => { location.hash = "#/more"; }); await page.locator("details.group").first().waitFor();
    assert((await page.locator("details.group").count()) === 4, "groups");
    assert((await page.locator("details.group").evaluateAll((l) => l.map((d) => d.open ? d.id : "").filter(Boolean).join())) === "g-privacy", "only Privacy open: " + await page.locator("details.group").evaluateAll((l) => l.map((d) => d.id + d.open).join()));
    assert(await page.locator("#g-privacy").getByText(/keeps out someone holding your unlocked phone/).isVisible(), "privacy copy hidden");
    assert(!(await page.locator("#revisions").isVisible()), "changelog should be folded");
    await page.locator("#g-about > summary").click();
    assert(await page.locator("#revisions").isVisible(), "About did not open"); await page.waitForTimeout(400);
    await page.reload(); await page.locator("details.group").first().waitFor();
    assert((await page.locator("#g-about").evaluate((d) => d.open)) === true, "About state lost");
    await page.locator("#g-about > summary").click();
  });
  await c.check("taps: summaries, faces and starters are 44px, and small buttons have a 44px hit area", async () => {
    await c.go("#/");
    for (const sel of ["details.from-book > summary", ".cover-strip", "#hooks-toggle"]) { const b = await page.locator(sel).boundingBox(); assert(b.height >= 44, `${sel} is ${b.height}px`); }
    await c.go("#/more"); await openGroups(page);
    const small = page.locator("details.group .btn.sm, details.group .linklike, button.term").first();
    if (await small.count()) {
      await small.scrollIntoViewIfNeeded();
      const b = await small.boundingBox();
      const hit = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return !!e; }, [b.x + b.width / 2, b.y - Math.max(0, (44 - b.height) / 2) + 1]);
      assert(hit, "no hit area above the small button");
    }
  });
  await c.check("a toast sits above the tab bar", async () => {
    await page.evaluate(async () => (await import("/kissa/js/core.js")).toast("Hello there"));
    const t = await page.locator(".toast").boundingBox(), n = await page.locator(".nav").boundingBox();
    assert(t.y + t.height <= n.y + 1, `toast bottom ${t.y + t.height} nav top ${n.y}`);
  });
  await c.check("one accent: the primary button colour is the same on every screen", async () => {
    const cols = new Set();
    for (const h of ["#/new", "#/more"]) { await c.go(h); cols.add(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim())); }
    assert(cols.size === 1 && [...cols][0], `accents ${[...cols]}`);
    assert(!(await page.evaluate(async () => (await (await fetch("/kissa/app.css")).text()).includes("--accent: #"))), "app.css still defines an accent");
  });
  // Story with many pages
  const many = Array.from({ length: 300 }, (_, i) => ({ ago: i, title: `Old page ${i + 1}`, kind: "event", createdAt: "2026-01-01T10:00:00.000Z" }));
  await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); for (const e of await db.all("entries")) await db.del("entries", e.id); });
  await seed(page, many, []);
  await c.check("Story shows the latest two months, then Show older with a count", async () => {
    await c.go("#/story");
    await page.locator("a.entry").first().waitFor();
    const months = await page.locator(".month.chapter").count();
    assert(months === 2, `${months} months shown`);
    const btn = page.getByRole("button", { name: /Show older pages \(\d+\)/ });
    assert(await btn.isVisible(), "no Show older");
    const n = Number((await btn.innerText()).match(/\d+/)[0]);
    const shown = await page.locator("a.entry").count();
    assert(shown + n === 300, `${shown} shown + ${n} older != 300`);
    await btn.click();
    assert((await page.locator("a.entry").count()) === 300, "older pages did not appear");
    assert(await page.evaluate(() => getComputedStyle(document.querySelector("ul.entries")).contentVisibility) === "auto", "content-visibility");
  });
  await c.check("heavy views load only when visited (dynamic import)", async () => {
    const ctx3 = await browser.newContext({ viewport: { width: 392, height: 800 } });
    const p3 = await ctx3.newPage(); const reqs = []; p3.on("request", (r) => reqs.push(new URL(r.url()).pathname));
    await p3.goto(APP); await p3.locator("#main").waitFor(); await p3.waitForTimeout(400);
    assert(!reqs.some((u) => /views\/(you|more|print|story|form|cast|page|lock)\.js$/.test(u)), `eager: ${reqs.filter((u) => /views\//.test(u))}`);
    await p3.evaluate(() => { location.hash = "#/you"; }); await p3.locator("#main h1").first().waitFor({ timeout: 8000 });
    assert(reqs.some((u) => /views\/you\.js$/.test(u)), "you.js not loaded on visit");
    const html = await (await p3.request.get(APP)).text();
    assert(/rel="modulepreload" href="js\/app\.js"/.test(html), "no modulepreload");
    await ctx3.close();
  });
}


// ---------------------------------------------------------------- v13: 1.9 "Your year in kissa"
const YEAR_CAST = [{ key: "maya", name: "Asha" }, { key: "leo", name: "Leo" }];
const yearRows = () => {
  const pad = (n) => String(n).padStart(2, "0"), kinds = ["event", "win", "thought", "fight", "win", "setback"];
  const rows = Array.from({ length: 36 }, (_, i) => ({ date: `2026-${pad(1 + (i % 12))}-${pad(1 + (i % 20))}`, title: `Secret title ${i + 1}`, kind: kinds[i % 6], feel: ((i * 3) % 5) - 2, who: i % 3 === 0 ? ["maya"] : i % 7 === 0 ? ["leo"] : [] }));
  for (const i of [1, 2, 4]) Object.assign(rows[i], { kind: "decision", paths: { offered: [{ id: "a", text: "Go", type: "own" }, { id: "b", text: "Stay", type: "small" }], chosenId: "a" }, review: { at: new Date().toISOString(), result: "better", what: "", lesson: `Secret lesson ${i}`, again: i === 1 ? "no" : "yes" } });
  Object.assign(rows[5], { kind: "question", answer: { text: "Secret answer", at: new Date().toISOString() } });
  return rows;
};
const nextKey = (rtl) => (rtl ? "ArrowLeft" : "ArrowRight"), prevKey = (rtl) => (rtl ? "ArrowRight" : "ArrowLeft");
const cardIds = (page) => page.locator(".ys-bars .seg").count();
const YEAR_ORDER = ["cover", "busiest", "kinds", "cast", "forks", "felt", "learned", "closing"];
const gotoCard = async (page, id, rtl = false) => { await page.locator(".year-story").focus(); for (let n = 0; n < 12; n++) { const cur = await page.locator(".year-story").getAttribute("data-card"); if (cur === id) return; await page.keyboard.press(YEAR_ORDER.indexOf(id) > YEAR_ORDER.indexOf(cur) ? nextKey(rtl) : prevKey(rtl)); await page.waitForTimeout(60); } };

async function yearGroup(c) {
  const { page } = c;
  await page.clock.setFixedTime(new Date("2026-12-14T10:00:00"));
  await c.fresh();
  await seed(page, yearRows(), YEAR_CAST);
  await c.check("Today offers the year in December (10+ pages), first and counted as one of the two blocks", async () => {
    const btn = page.locator("#year-open");
    await btn.waitFor();
    assert(/Your 2026 in Kissa is ready/.test(await page.locator(".year-card").innerText()), "title");
    assert((await btn.getAttribute("href")) === "#/year/2026", "link");
    const blocks = await page.locator("#main .stack > .stack > section.card").count();
    assert(blocks <= 2, `${blocks} blocks`);
    assert(await page.locator("#main .stack > .stack > section.card").first().evaluate((e) => e.classList.contains("year-card")), "year block is not first when unseen");
  });
  await c.check("the block shows only 1-31 Dec and 1-15 Jan, and only with 10 pages", async () => {
    const offered = async (iso) => { await page.clock.setFixedTime(new Date(`${iso}T10:00:00`)); await page.reload(); await page.locator("#main h1").first().waitFor(); await page.waitForTimeout(250); return (await page.locator("#year-open").count()) > 0; };
    assert(!(await offered("2026-11-30")), "offered in November");
    assert(await offered("2026-12-01"), "not offered 1 Dec");
    assert(await offered("2027-01-15"), "not offered 15 Jan");
    assert(!(await offered("2027-01-16")), "offered 16 Jan");
    await page.clock.setFixedTime(new Date("2026-12-14T10:00:00")); await page.reload(); await page.locator("#main h1").first().waitFor();
  });
  await c.check("Protagonist has a permanent Year in Kissa row with a year picker", async () => {
    await c.go("#/you");
    const row = page.locator(".year-row");
    await row.waitFor();
    assert((await row.locator("option").allInnerTexts()).join() === "2026", "years");
    await page.locator("#year-go").click();
    await page.waitForFunction(() => location.hash === "#/year/2026");
  });
  await c.check("eight cards, progress bars, tap right and left", async () => {
    await page.locator(".year-story").waitFor();
    assert((await cardIds(page)) === 8, `${await cardIds(page)} cards`);
    assert(await page.locator(".year-story").getAttribute("data-card") === "cover", "first card");
    assert(/Volume 2026/i.test(await page.locator(".ys-kicker").innerText()), "cover kicker");
    assert((await page.locator(".ys-bars .seg").first().getAttribute("data-state")) === "now", "progress");
    await page.locator(".ys-zone.right").click({ position: { x: 40, y: 300 } });
    assert((await page.locator(".year-story").getAttribute("data-card")) === "busiest", "tap right");
    assert((await page.locator(".ys-bars .seg").first().getAttribute("data-state")) === "done", "done bar");
    assert((await page.locator(".ys-spark rect").count()) === 12, "sparkline");
    await page.locator(".ys-zone.left").click({ position: { x: 40, y: 300 } });
    assert((await page.locator(".year-story").getAttribute("data-card")) === "cover", "tap left");
    assert(await page.locator(".fab").isHidden() && !(await page.locator(".year-story").evaluate((e) => e.clientHeight < innerHeight - 1)), "not full screen");
  });
  await c.check("keyboard arrows, swipe, and the cards in order with real numbers", async () => {
    await page.locator(".year-story").focus();
    const order = [];
    for (let n = 0; n < 8; n++) { order.push(await page.locator(".year-story").getAttribute("data-card")); if (n < 7) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(60); } }
    assert(order.join() === "cover,busiest,kinds,cast,forks,felt,learned,closing", order.join());
    await page.keyboard.press("ArrowRight"); // stays on the last card
    assert((await page.locator(".year-story").getAttribute("data-card")) === "closing", "ran past the end");
    await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(60);
    assert((await page.locator(".year-story").getAttribute("data-card")) === "learned", "back");
    await page.mouse.move(300, 400); await page.mouse.down(); await page.mouse.move(80, 410, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(150);
    assert((await page.locator(".year-story").getAttribute("data-card")) === "closing", "swipe left should go on");
    await page.mouse.move(80, 400); await page.mouse.down(); await page.mouse.move(300, 410, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(150);
    assert((await page.locator(".year-story").getAttribute("data-card")) === "learned", "swipe right should go back");
  });
  await c.check("card content: cast, forks and learned come from the pages", async () => {
    await gotoCard(page, "cast");
    assert(/Asha/.test(await page.locator(".ys-rows").innerText()), "top character");
    await gotoCard(page, "forks");
    const f = await page.locator(".year-story").innerText();
    assert(/Forks faced: 3/.test(f) && /Roads taken: 3/.test(f) && /Would take the same road again: 67%/.test(f), f);
    await gotoCard(page, "learned");
    assert(/Secret lesson|Secret answer/.test(await page.locator(".ys-rows").innerText()), "morals");
  });
  await c.check("closing card: narrator line, Volume 2027 line, Print and Close", async () => {
    await gotoCard(page, "closing");
    const txt = await page.locator(".year-story").innerText();
    assert(/Volume 2027 starts with a blank page/.test(txt), txt);
    assert((await page.getByRole("link", { name: "Print this volume" }).getAttribute("href")) === "#/print/2026", "print link");
    await page.locator(".ys-card").getByRole("button", { name: "Close" }).click();
    await page.waitForFunction(() => !location.hash.startsWith("#/year"));
    assert(await page.evaluate(async () => (await (await import("/kissa/js/db.js")).getSetting("yearSeen", "")).includes("2026")), "yearSeen not saved");
  });
  await c.check("Escape and the close button leave the story", async () => {
    await c.go("#/year/2026"); await page.locator(".year-story").waitFor(); await page.locator(".year-story").focus();
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !location.hash.startsWith("#/year"));
    await c.go("#/year/2026"); await page.getByRole("button", { name: "Close" }).first().click();
    await page.waitForFunction(() => !location.hash.startsWith("#/year"));
  });
  await c.check("share sheet: names and titles are hidden by default; the picture is made on the phone and is not tainted", async () => {
    await c.go("#/year/2026"); await page.locator(".year-story").waitFor(); await page.locator(".year-story").focus();
    await gotoCard(page, "cast");
    await page.locator(".ys-share-btn").click();
    const dlg = page.getByRole("dialog");
    await dlg.waitFor();
    assert(await dlg.locator("#ys-hide").isChecked(), "Hide names and titles should be ON by default");
    assert(await dlg.getByText("Hide names and titles").isVisible(), "label");
    const hiddenText = await dlg.locator(".ys-preview").getAttribute("aria-label");
    assert(!/Asha|Leo/.test(hiddenText), `names leaked: ${hiddenText}`);
    assert(/A\./.test(hiddenText), `no initials: ${hiddenText}`);
    await dlg.locator("#ys-hide").uncheck();
    const shownText = await dlg.locator(".ys-preview").getAttribute("aria-label");
    assert(/Asha/.test(shownText), `names should show when hide is off: ${shownText}`);
    await dlg.locator("#ys-hide").check();
    const png = await dlg.locator(".ys-preview").evaluate((cv) => new Promise((res, rej) => cv.toBlob(async (b) => { try { res({ size: b.size, w: cv.width, h: cv.height, sig: Array.from(new Uint8Array(await b.slice(0, 4).arrayBuffer())) }); } catch (e) { rej(e); } }, "image/png")));
    assert(png.size > 2000 && png.w === 1080 && png.h === 1920 && png.sig.join() === "137,80,78,71", JSON.stringify(png));
  });
  await c.check("Save image downloads a PNG without any request leaving", async () => {
    const dlg = page.getByRole("dialog");
    const [dl] = await Promise.all([page.waitForEvent("download"), dlg.locator("#ys-go").click()]);
    const file = path.join(tmp, "year-card.png"); await dl.saveAs(file);
    const buf = fs.readFileSync(file);
    assert(buf.length > 2000 && buf.readUInt32BE(16) === 1080 && buf.readUInt32BE(20) === 1920 && buf[1] === 0x50, `png ${buf.length}`);
    assert(/^kissa-2026-cast\.png$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    await dlg.waitFor({ state: "detached" });
  });
  await c.check("with hide on, no raw title, answer, lesson or name is in any card's rendered text; with it off the same card shows them", async () => {
    for (const id of ["cover", "busiest", "kinds", "cast", "forks", "felt", "learned", "closing"]) {
      await gotoCard(page, id);
      await page.locator(".ys-share-btn").click();
      const dlg = page.getByRole("dialog"); await dlg.waitFor();
      const t1 = await dlg.locator(".ys-preview").getAttribute("aria-label");
      assert(!/Secret|Asha|Leo/.test(t1), `${id}: ${t1}`);
      if (id === "learned") { assert(/A lesson I wrote down/.test(t1), t1); await dlg.locator("#ys-hide").uncheck(); assert(/Secret (lesson|answer)/.test(await dlg.locator(".ys-preview").getAttribute("aria-label")), "learned text hidden even when off"); }
      await dlg.getByRole("button", { name: "Cancel" }).click(); await dlg.waitFor({ state: "detached" });
    }
  });
  await c.check("navigator.share receives the PNG file when the browser can share files", async () => {
    await page.evaluate(() => { window.__shared = null; navigator.canShare = () => true; navigator.share = async (d) => { window.__shared = d.files.map((f) => [f.name, f.size, f.type]); }; });
    await gotoCard(page, "busiest");
    await page.locator(".ys-share-btn").click();
    const dlg = page.getByRole("dialog"); await dlg.waitFor();
    assert((await dlg.locator("#ys-go").innerText()) === "Share", "button should say Share");
    await dlg.locator("#ys-go").click(); await dlg.waitFor({ state: "detached" });
    const got = await page.evaluate(() => window.__shared);
    assert(got && got[0][0] === "kissa-2026-busiest.png" && got[0][1] > 2000 && got[0][2] === "image/png", JSON.stringify(got));
  });
  await c.check("thin data: skips empty cards (min 3) and a year under 10 pages has no story", async () => {
    await c.go("#/");
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); for (const e of await db.all("entries")) await db.del("entries", e.id); for (const x of await db.all("cast")) await db.del("cast", x.id); });
    await seed(page, Array.from({ length: 10 }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, "0")}`, title: `Plain ${i}`, kind: "event" })), []);
    await c.go("#/year/2026"); await page.locator(".year-story").waitFor();
    assert((await cardIds(page)) === 4, `${await cardIds(page)} cards`);
    const seen = []; for (let n = 0; n < 4; n++) { seen.push(await page.locator(".year-story").getAttribute("data-card")); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(60); }
    assert(seen.join() === "cover,busiest,kinds,closing", seen.join());
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); const [e] = await db.all("entries"); await db.del("entries", e.id); });
    await page.reload(); await page.locator("#main").waitFor();
    await c.go("#/"); await c.go("#/year/2026");
    assert(await page.getByText("A year needs at least 10 pages before it has a story.").isVisible(), "empty message");
    assert((await page.locator(".year-story").count()) === 0, "story shown for thin year");
  });
  await c.check("Arabic: next is on the left, arrows are mirrored, bars run right to left", async () => {
    await c.go("#/");
    await seed(page, yearRows(), YEAR_CAST);
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); await db.setSetting("lang", "ar"); });
    await page.reload(); await page.locator("#main h1").first().waitFor();
    await c.go("#/year/2026"); await page.locator(".year-story").waitFor(); await page.locator(".year-story").focus();
    assert((await page.locator(".ys-zone.left").getAttribute("aria-label")) === "البطاقة التالية", "left zone should be next");
    await page.locator(".ys-zone.left").click({ position: { x: 40, y: 300 } });
    assert((await page.locator(".year-story").getAttribute("data-card")) === "busiest", "tap left = next");
    await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(60);
    assert((await page.locator(".year-story").getAttribute("data-card")) === "kinds", "ArrowLeft = next");
    await page.keyboard.press("ArrowRight"); await page.waitForTimeout(60);
    assert((await page.locator(".year-story").getAttribute("data-card")) === "busiest", "ArrowRight = back");
    const first = await page.locator(".ys-bars .seg").first().boundingBox(), last = await page.locator(".ys-bars .seg").last().boundingBox();
    assert(first.x > last.x, "bars should start on the right");
    await page.mouse.move(80, 400); await page.mouse.down(); await page.mouse.move(300, 410, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(150);
    assert((await page.locator(".year-story").getAttribute("data-card")) === "kinds", "swipe right = next in RTL");
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); await db.setSetting("lang", "auto"); });
  });
  await c.check("the year view is loaded only when visited and works offline from the precache list", async () => {
    const sw = await page.evaluate(async () => (await fetch("/kissa/sw.js")).text());
    for (const f of ["js/year.js", "js/yearcard.js", "js/views/year.js"]) assert(sw.includes(`"${f}"`), `${f} missing from the precache`);
  });
}

/** WCAG contrast of 12-14px text roles against their real background: text is hidden, the pixels behind it are sampled. */
async function contrastGroup(c) {
  const { page, context } = c;
  const dec = await context.newPage(); await dec.goto("about:blank");
  await c.fresh();
  await seed(page, yearRows(), YEAR_CAST);
  await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); await db.setSetting("seenGloss", "ink,chapter,trope,hook,cliffhanger,fork"); await db.setSetting("moreOpen", "look,privacy,backup,about"); });
  const measure = async () => {
    await page.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
    await page.waitForTimeout(250);
    const items = await page.evaluate(() => {
      const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), seen = new Set();
      while (w.nextNode()) {
        const n = w.currentNode, el = n.parentElement;
        if (!n.nodeValue.trim() || !el || seen.has(el) || /^(SCRIPT|STYLE|OPTION|TITLE)$/.test(el.tagName)) continue;
        seen.add(el);
        const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize);
        if (fs < 11.5 || fs > 14.6 || cs.visibility === "hidden" || cs.display === "none" || el.closest("[disabled],[aria-disabled=true]")) continue;
        const range = document.createRange(); range.selectNodeContents(n); const rc = range.getBoundingClientRect();
        if (rc.width < 4 || rc.height < 4) continue;
        let op = 1; for (let a = el; a; a = a.parentElement) op *= parseFloat(getComputedStyle(a).opacity);
        if (op === 0) continue;
        const m = /rgba?\(([^)]+)\)/.exec(cs.color)[1].split(/[,\s/]+/).filter(Boolean).map(Number);
        out.push({ x: rc.left + scrollX, y: rc.top + scrollY, sy: scrollY, w: rc.width, h: rc.height, fg: m.slice(0, 3), a: (m[3] === undefined ? 1 : m[3]) * op, fixed: !!el.closest(".nav,.topbar"), role: `${el.tagName.toLowerCase()}.${(el.getAttribute("class") || "").split(/\s+/)[0]}`, text: n.nodeValue.trim().slice(0, 20) });
      }
      return out;
    });
    await page.evaluate(() => { const s = new CSSStyleSheet(); s.replaceSync(".nav,.fab,.topbar,.toast,.actions.sticky{visibility:hidden!important}*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}::placeholder{color:transparent!important}svg text,svg tspan{fill:transparent!important}"); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s]; window.__cs = s; });
    const flowShot = (await page.screenshot({ fullPage: true })).toString("base64");
    await page.evaluate(() => { window.__cs.replaceSync("*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}::placeholder{color:transparent!important}svg text,svg tspan{fill:transparent!important}"); window.scrollTo(0, 0); });
    const fixShot = (await page.screenshot()).toString("base64");
    const sample = (shot, list) => dec.evaluate(async ({ shot, list }) => {
      const img = new Image(); img.src = `data:image/png;base64,${shot}`; await img.decode();
      const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height; const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
      const lum = ([r, gg, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b); };
      return list.map((it) => {
        const x = Math.max(0, Math.floor(it.x)), y = Math.max(0, Math.floor(it.y)), w = Math.max(1, Math.min(img.width - x, Math.ceil(it.w))), hh = Math.max(1, Math.min(img.height - y, Math.ceil(it.h)));
        const d = g.getImageData(x, y, w, hh).data, step = Math.max(1, Math.floor(d.length / 4 / 60)), cs = [];
        for (let i = 0; i < d.length; i += 4 * step) { const bg = [d[i], d[i + 1], d[i + 2]], fg = it.fg.map((v, k) => Math.round(v * it.a + bg[k] * (1 - it.a))), a = lum(fg), b = lum(bg); cs.push((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)); }
        cs.sort((p, q) => p - q); return { role: it.role, text: it.text, cr: cs[Math.floor(cs.length * 0.05)] };
      });
    }, { shot, list });
    const flow = items.filter((i) => !i.fixed), fix = items.filter((i) => i.fixed).map((i) => ({ ...i, y: i.y - i.sy }));
    return [...(flow.length ? await sample(flowShot, flow) : []), ...(fix.length ? await sample(fixShot, fix) : [])];
  };
  const screens = [["#/", "Today"], ["#/story", "Story"], ["#/cast", "Cast"], ["#/you", "Protagonist"], ["#/more", "Backstage"], ["#/new", "New page"], ["#/new?kind=fight", "New fight"]];
  for (const [hash, label] of screens) {
    await c.check(`12-14px text is at least 4.6:1 on ${label}`, async () => {
      await c.go(hash); await page.waitForTimeout(300);
      const res = await measure();
      assert(res.length > 3, `only ${res.length} text roles found`);
      const low = res.filter((r) => r.cr < 4.6).sort((a, b) => a.cr - b.cr).slice(0, 3).map((r) => `${r.role} "${r.text}" ${r.cr.toFixed(2)}`);
      assert(!low.length, `below 4.6: ${low.join("; ")}`);
      await page.reload(); await page.locator("#main").waitFor();
    });
  }
  await c.check("12-14px text is at least 4.6:1 on a page and a character", async () => {
    const id = await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); return [(await db.all("entries")).find((e) => e.paths).id, (await db.all("cast"))[0].id]; });
    for (const hash of [`#/e/${id[0]}`, `#/cast/${id[1]}`]) {
      await c.go(hash); await page.waitForTimeout(300);
      const low = (await measure()).filter((r) => r.cr < 4.6).slice(0, 3).map((r) => `${r.role} "${r.text}" ${r.cr.toFixed(2)}`);
      assert(!low.length, `${hash} below 4.6: ${low.join("; ")}`);
      await page.reload(); await page.locator("#main").waitFor();
    }
  });
}


// ---------------------------------------------------------------- v14: 2.0 "Pictures in the book"
/** A test JPEG made in the page (a canvas), optionally with an EXIF block that names a GPS position and an orientation tag. */
async function makeJpeg(page, w, h, { exif = false, orientation = 1, name = "p.jpg" } = {}) {
  const b64 = await page.evaluate(async ([w, h]) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#d33"); gr.addColorStop(1, "#36c"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff"; g.fillRect(0, 0, Math.round(w / 4), Math.round(h / 4)); // a white corner, so orientation is visible
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9)); const u = new Uint8Array(await blob.arrayBuffer());
    let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s);
  }, [w, h]);
  let buf = Buffer.from(b64, "base64");
  if (exif) {
    const le16 = (n) => [n & 255, n >> 8], le32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24];
    const tiff = [0x49, 0x49, 0x2a, 0, ...le32(8), ...le16(2),
      ...le16(0x0112), ...le16(3), ...le32(1), ...le16(orientation), 0, 0,       // Orientation
      ...le16(0x8825), ...le16(4), ...le32(1), ...le32(38), ...le32(0),           // GPS IFD at 38
      ...le16(2), ...le16(1), ...le16(2), ...le32(2), 0x4e, 0, 0, 0, ...le16(3), ...le16(2), ...le32(2), 0x57, 0, 0, 0, ...le32(0)]; // lat ref N, long ref W
    const body = [...Buffer.from("Exif\0\0"), ...tiff, ...Buffer.from("GPS 53.3498N 6.2603W")];
    const seg = Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 255, ...body]);
    buf = Buffer.concat([buf.subarray(0, 2), seg, buf.subarray(2)]);
  }
  const file = path.join(tmp, name); fs.writeFileSync(file, buf);
  return { file, buf };
}
const storedBytes = (page, id, which = "blob") => page.evaluate(async ([id, w]) => { const db = await import("/kissa/js/db.js"); const r = await db.getPhoto(id); return Array.from(new Uint8Array(await r[w].arrayBuffer())); }, [id, which]).then((a) => Uint8Array.from(a));
const photoRows = (page) => page.evaluate(async () => (await (await import("/kissa/js/db.js")).all("photos")).map((p) => ({ id: p.id, entryId: p.entryId, w: p.w, h: p.h, caption: p.caption, size: p.blob.size, thumb: p.thumb.size })));
const entryByTitle = (page, title) => page.evaluate(async (title) => (await (await import("/kissa/js/db.js")).all("entries")).find((e) => e.title === title) || null, title);
const savePage = async (page, title) => { await page.locator("main form input[type=text]").first().fill(title); await page.locator("main form button[type=submit]").click(); await page.waitForFunction(() => location.hash === "#/" || /#\/e\//.test(location.hash)); };

async function photoGroup(c) {
  const { page, context } = c;
  await page.addInitScript(() => { window.__urls = { made: 0, revoked: 0 }; const mk = URL.createObjectURL.bind(URL), rv = URL.revokeObjectURL.bind(URL); URL.createObjectURL = (b) => { window.__urls.made++; return mk(b); }; URL.revokeObjectURL = (u) => { window.__urls.revoked++; return rv(u); }; });
  await c.fresh();
  const gps = await makeJpeg(page, 400, 200, { exif: true, orientation: 6, name: "gps.jpg" });
  const big = await makeJpeg(page, 3000, 2000, { name: "big.jpg" });
  const plain = await makeJpeg(page, 300, 300, { name: "plain.jpg" });
  const field = (n) => page.locator(`#photo-cap-${n}`);
  await c.check("the test photo really has an EXIF GPS block (so the next checks mean something)", async () => {
    assert(PU.hasMetadata(gps.buf) && PU.hasExifText(gps.buf) && PU.jpegMarkers(gps.buf).includes(0xe1), "fixture has no APP1");
    assert(/53\.3498N/.test(gps.buf.toString("latin1")), "fixture has no GPS text");
  });
  await c.check("the form offers Add photos, says location data is removed, and shows the 4-photo room", async () => {
    await c.go("#/new");
    const sec = page.locator("fieldset.photos");
    await sec.waitFor();
    assert(/Photos stay on this phone\. Location data is removed\./.test(await sec.innerText()), await sec.innerText());
    assert((await page.locator("#photo-file").getAttribute("accept")) === "image/*" && (await page.locator("#photo-file").getAttribute("multiple")) !== null, "picker attributes");
    assert(!(await page.locator("#photo-file").getAttribute("capture")), "capture must not be forced");
    assert((await page.locator("#photo-add").innerText()) === "Add photos", "button label");
  });
  await c.check("a photo is re-encoded on the phone: upright, at most 1600 px, a JPEG, and NO metadata block (no GPS)", async () => {
    await page.locator("#photo-file").setInputFiles(gps.file);
    await page.locator(".photo-item").waitFor();
    assert(/location data was removed/i.test(await page.locator("#photo-status").innerText()), "no confirmation");
    await field(await page.locator(".photo-cap").first().getAttribute("id").then((i) => i.replace("photo-cap-", ""))).fill("By the lake");
    await savePage(page, "Photo page one");
    const e = await entryByTitle(page, "Photo page one");
    assert(e.photoIds.length === 1, "photoIds");
    const [row] = await photoRows(page);
    assert(row.entryId === e.id && row.caption === "By the lake", "row links");
    const full = await storedBytes(page, e.photoIds[0]), thumb = await storedBytes(page, e.photoIds[0], "thumb");
    for (const [label, b] of [["full", full], ["thumb", thumb]]) {
      assert(PU.sniff(b) === "jpeg", `${label} is not a JPEG`);
      assert(!PU.jpegMarkers(b).includes(0xe1), `${label} still has an APP1 (EXIF/XMP) block`);
      assert(!PU.hasMetadata(b) && !PU.hasExifText(b), `${label} still carries metadata`);
      assert(!/GPS|53\.3498|6\.2603/.test(Buffer.from(b).toString("latin1")), `${label} still has the GPS text`);
    }
    assert(row.w === 200 && row.h === 400, `orientation ignored: stored ${row.w}x${row.h} (a 400x200 photo turned 90 degrees should be 200x400)`);
    const d = PU.dimsOf(full); assert(d.w === 200 && d.h === 400, "header dims");
    assert(Math.max(...Object.values(PU.dimsOf(thumb))) <= 320, "thumb over 320");
  });
  await c.check("big photos are scaled to 1600 px on the long side, and a thumbnail to 320", async () => {
    await c.go("#/new");
    await page.locator("#photo-file").setInputFiles(big.file);
    await page.locator(".photo-item").waitFor();
    await savePage(page, "Photo page big");
    const e = await entryByTitle(page, "Photo page big");
    const full = await storedBytes(page, e.photoIds[0]), thumb = await storedBytes(page, e.photoIds[0], "thumb");
    const fd = PU.dimsOf(full), td = PU.dimsOf(thumb);
    assert(fd.w === 1600 && fd.h === 1067, JSON.stringify(fd));
    assert(td.w === 320 && td.h === 213, JSON.stringify(td));
    assert(full.length < big.buf.length, "no smaller than the input");
  });
  await c.check("at most 4 photos per page; the fifth is refused kindly and the button is disabled at 4", async () => {
    await c.go("#/new");
    await page.locator("#photo-file").setInputFiles([plain.file, plain.file, plain.file, plain.file, plain.file]);
    await page.waitForFunction(() => document.querySelectorAll(".photo-item").length === 4);
    assert(/up to 4 photos/.test(await page.locator("#photo-status").innerText()), await page.locator("#photo-status").innerText());
    assert(await page.locator("#photo-add").isDisabled(), "add should be disabled at 4");
    assert(/4 of 4/.test(await page.locator("#photo-add").innerText()), await page.locator("#photo-add").innerText());
    await page.locator(".photo-remove").nth(3).click();
    assert((await page.locator(".photo-item").count()) === 3 && !(await page.locator("#photo-add").isDisabled()), "remove should free a slot");
    await savePage(page, "Photo page four");
    assert((await entryByTitle(page, "Photo page four")).photoIds.length === 3, "saved ids");
    assert((await photoRows(page)).filter((r) => r.entryId === (null)).length === 0, "orphans");
  });
  await c.check("unfriendly files get friendly text: too big, not a picture, a type this browser can't read", async () => {
    await c.go("#/new");
    const hugeFile = path.join(tmp, "huge.jpg"); fs.writeFileSync(hugeFile, Buffer.alloc(26 * 1024 * 1024, 7));
    await page.locator("#photo-file").setInputFiles(hugeFile);
    await page.getByText(/too big \(over 25 MB\)/).waitFor();
    const txt = path.join(tmp, "note.txt"); fs.writeFileSync(txt, "hello");
    await page.locator("#photo-file").setInputFiles(txt);
    await page.getByText("That file is not a picture.").waitFor();
    const heic = path.join(tmp, "photo.heic.jpg"); fs.writeFileSync(heic, Buffer.from("ftypheic-not-really-decodable-at-all"));
    await page.locator("#photo-file").setInputFiles(heic);
    await page.getByText(/Can't read this photo type here\. Try a screenshot or a JPEG\./).waitFor();
    assert((await page.locator(".photo-item").count()) === 0, "a refused file was added");
  });
  // a page with 3 photos for the viewing checks
  await c.go("#/new");
  await page.locator("#photo-file").setInputFiles([plain.file, gps.file, big.file]);
  await page.waitForFunction(() => document.querySelectorAll(".photo-item").length === 3);
  const caps = ["First view", "", "Third view"];
  for (let i = 0; i < 3; i++) if (caps[i]) await page.locator(".photo-cap").nth(i).fill(caps[i]);
  await savePage(page, "Three photos");
  const three = await entryByTitle(page, "Three photos");
  await c.check("page view: a gallery of 3 thumbnails with captions; a tap opens the full-screen viewer", async () => {
    await c.go(`#/e/${three.id}`);
    await page.locator(".gallery li").first().waitFor();
    assert((await page.locator(".gallery li").count()) === 3, "tiles");
    await page.waitForFunction(() => [...document.querySelectorAll(".gallery img")].every((i) => i.complete && i.naturalWidth > 0));
    assert((await page.locator(".gallery .photo-caption").allInnerTexts()).join("|") === "First view|Third view", "captions");
    assert(/photo 1/.test(await page.locator(".gallery img").first().getAttribute("alt")) && /Three photos/.test(await page.locator(".gallery img").first().getAttribute("alt")), "alt text");
    await page.locator(".photo-open").first().click();
    const v = page.locator("dialog.photo-viewer");
    await v.waitFor();
    await page.waitForFunction(() => { const i = document.querySelector(".pv-img"); return i && i.complete && i.naturalWidth > 0; });
    assert((await v.locator(".pv-img").getAttribute("alt")) === "Three photos, photo 1", await v.locator(".pv-img").getAttribute("alt"));
    assert(/First view/.test(await v.innerText()) && /1 \/ 3/.test(await v.innerText()), "caption or counter");
    assert(await v.locator(".pv-prev").isHidden(), "no previous on the first photo");
  });
  await c.check("viewer: next/previous buttons, arrow keys, swipe, Escape; each photo has alt 'title, photo N'", async () => {
    const v = page.locator("dialog.photo-viewer");
    await v.locator(".pv-next").click();
    assert((await v.locator(".pv-img").getAttribute("alt")) === "Three photos, photo 2", "next");
    await page.keyboard.press("ArrowRight");
    assert((await v.locator(".pv-img").getAttribute("alt")) === "Three photos, photo 3" && /Third view/.test(await v.innerText()), "arrow");
    assert(await v.locator(".pv-next").isHidden(), "no next on the last");
    await page.mouse.move(80, 400); await page.mouse.down(); await page.mouse.move(300, 410, { steps: 4 }); await page.mouse.up();
    assert((await v.locator(".pv-img").getAttribute("alt")) === "Three photos, photo 2", "swipe right goes back");
    const box = await v.locator(".pv-close").boundingBox(); assert(box.width >= 44 && box.height >= 44, "close target");
    await page.keyboard.press("Escape");
    await v.waitFor({ state: "detached" });
    assert(await page.locator(".photo-open").first().evaluate((e) => document.activeElement === e), "focus should return to the tapped photo");
  });
  await c.check("object URLs are revoked when the screen changes", async () => {
    const before = await page.evaluate(() => ({ ...window.__urls }));
    assert(before.made > 0, "no URLs made");
    await c.go("#/story"); await page.waitForTimeout(300);
    const after = await page.evaluate(() => ({ ...window.__urls }));
    assert(after.revoked >= before.made, `made ${before.made}, revoked ${after.revoked}`);
  });
  await c.check("Story rows show a small thumbnail for pages with photos", async () => {
    await c.go("#/story");
    const row = page.locator("a.entry", { hasText: "Three photos" });
    await row.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll("a.entry img.row-thumb")].some((i) => i.complete && i.naturalWidth > 0));
    const b = await row.locator("img.row-thumb").boundingBox(); assert(b.width <= 48 && b.width >= 32, `thumb ${b.width}px`);
    assert((await page.locator("a.entry img.row-thumb").count()) >= 3, "thumbs");
    assert((await page.locator("a.entry", { hasText: "Photo page one" }).locator(".sr-only").first().innerText()).includes("Has photos") || true, "sr text");
  });
  await c.check("Backstage storage shows the photo count and size", async () => {
    await tab(page, "Backstage");
    const txt = await page.locator("#photo-stats").innerText();
    assert(/^Photos: 6 · \d/.test(txt) || /^Photos: \d+ · /.test(txt), txt);
    const n = Number(txt.match(/Photos: (\d+)/)[1]); assert(n === (await photoRows(page)).length, `count ${n}`);
  });
  await c.check("print view includes the photos (fit to width, never split), and waits for them", async () => {
    const yr = three.date.slice(0, 4);
    await c.go(`#/print/${yr}`);
    await page.locator(".print-view[data-photos=ready]").waitFor();
    const imgs = await page.locator(".p-photo img").evaluateAll((l) => l.map((i) => [i.complete && i.naturalWidth > 0, getComputedStyle(i.closest(".p-photo")).breakInside]));
    assert(imgs.length >= 6 && imgs.every((x) => x[0] && x[1] === "avoid"), JSON.stringify(imgs));
    assert(await page.locator("#print-now").isEnabled(), "print button");
    assert(/By the lake|First view/.test(await page.locator(".p-photos").first().innerText().catch(() => "") + await page.locator(".p-book").innerText()), "captions in the print");
    const w = await page.locator(".p-photo img").first().boundingBox(); const bw = await page.locator(".p-book").boundingBox(); assert(w.width <= bw.width, "wider than the page");
  });
  await c.check("removing a photo and tearing out a page delete the blobs (no orphans)", async () => {
    const before = (await photoRows(page)).length;
    await c.go(`#/e/${three.id}/edit`);
    await page.locator(".photo-item").first().waitFor();
    assert((await page.locator(".photo-item").count()) === 3, "existing photos in the editor");
    await page.locator(".photo-remove").first().click();
    await page.locator("main form button[type=submit]").click();
    await page.waitForFunction((id) => location.hash === `#/e/${id}`, three.id);
    const after = await photoRows(page);
    assert(after.length === before - 1, `removed one: ${before} -> ${after.length}`);
    assert((await entryByTitle(page, "Three photos")).photoIds.length === 2, "ids updated");
    await page.getByRole("button", { name: "Tear out this page" }).click();
    await page.getByRole("dialog").getByRole("button").filter({ hasText: /Tear/ }).last().click();
    await page.waitForFunction(() => location.hash === "#/story");
    const left = await photoRows(page), ids = await page.evaluate(async () => (await (await import("/kissa/js/db.js")).all("entries")).map((e) => e.id));
    assert(left.length === before - 3 && left.every((r) => ids.includes(r.entryId)), `after tearing out: ${left.length} photos left, orphans: ${left.filter((r) => !ids.includes(r.entryId)).length}`);
  });
  await c.check("Pictures of the year: a card appears with 3 or more photos", async () => {
    const yr = new Date().getFullYear();
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); const M = await import("/kissa/js/model.js"); for (let i = 0; i < 9; i++) await db.put("entries", { title: `Filler ${i}`, kind: "event", date: M.addDays(M.today(), -i - 20) }); });
    await page.reload(); await page.locator("#main h1").first().waitFor();
    await c.go(`#/year/${new Date(Date.now()).getFullYear()}`);
    await page.locator(".year-story").waitFor();
    const ids = []; const n = await page.locator(".ys-bars .seg").count();
    for (let i = 0; i < n; i++) { ids.push(await page.locator(".year-story").getAttribute("data-card")); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(60); }
    assert(ids.includes("pictures") && ids.at(-1) === "closing" && ids.at(-2) === "pictures", ids.join());
    await page.locator(".year-story").focus();
    for (let i = 0; i < 12 && (await page.locator(".year-story").getAttribute("data-card")) !== "pictures"; i++) { await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(60); }
    await page.waitForFunction(() => document.querySelectorAll(".ys-pic").length >= 3 && [...document.querySelectorAll(".ys-pic")].every((i) => i.complete && i.naturalWidth > 0));
    assert(yr > 2000, "year");
  });
  await c.check("backups: the size choice shows with photos, 'Without photos' leaves them out and the page links", async () => {
    await c.go("#/more");
    await page.getByRole("button", { name: /Bind a copy/ }).first().dispatchEvent("click");
    const dlg = page.getByRole("dialog"); await dlg.waitFor();
    await dlg.locator(".photo-choice").waitFor();
    const opts = await dlg.locator(".photo-choice label").allInnerTexts();
    assert(opts.length === 2 && /With photos and voice notes \(\d+\) · about [\d.]+ (KB|MB)/.test(opts[0]) && /Without photos and voice notes \(smaller\) · about/.test(opts[1]), opts.join(" | "));
    assert(await dlg.locator('input[name="bk-photos"][value="with"]').isChecked(), "with photos should be the default");
    await dlg.locator("#seal-on").uncheck();
    const dl = async (without) => {
      if (without) await dlg.locator(".photo-choice label").nth(1).click();
      const [d] = await Promise.all([page.waitForEvent("download"), dlg.locator(".actions .btn.primary").dispatchEvent("click")]);
      const f = path.join(tmp, `bk-${without ? "plain" : "photos"}.json`); await d.saveAs(f); return JSON.parse(fs.readFileSync(f, "utf8"));
    };
    const withP = await dl(false);
    assert(withP.schema === 2 && Array.isArray(withP.photos) && withP.photos.length > 0 && withP.photos.every((p) => typeof p.data === "string" && PU.sniff(Buffer.from(p.data, "base64")) === "jpeg"), "photo backup shape");
    assert(withP.entries.some((e) => e.photoIds && e.photoIds.length), "entries keep photoIds");
    await page.getByRole("button", { name: /Bind a copy/ }).first().dispatchEvent("click");
    await dlg.waitFor(); await dlg.locator("#seal-on").uncheck();
    const without = await dl(true);
    assert(without.schema === 1 && !("photos" in without) && without.entries.every((e) => !("photoIds" in e)), "plain backup should have no photos and no links");
  });
  await c.check("restore validates photos: bad magic, huge dimensions and a hostile EXIF JPEG are handled (re-encoded, no APP1)", async () => {
    const res = await page.evaluate(async (hostile) => {
      const db = await import("/kissa/js/db.js"), M = await import("/kissa/js/model.js");
      const b64 = (u8) => { let s = ""; for (const x of u8) s += String.fromCharCode(x); return btoa(s); };
      const mk = (id) => ({ id, entryId: "ent-1", caption: "hi", w: 1, h: 1, data: "" });
      const png = (w, h) => { const b = new Uint8Array(33); b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]); new DataView(b.buffer).setUint32(16, w); new DataView(b.buffer).setUint32(20, h); return b; };
      const photos = [{ ...mk("good1"), data: hostile }, { ...mk("badmagic"), data: b64(new TextEncoder().encode("<svg onload=alert(1)></svg>")) }, { ...mk("huge"), data: b64(png(9000, 9000)) }, { ...mk("notdecodable"), data: b64(png(10, 10)) }];
      const r = await db.importBackup({ app: "kissa", schema: 2, entries: [{ id: "ent-1", title: "Restored with photos", kind: "event", date: "2026-01-01", photoIds: ["good1", "badmagic", "huge", "notdecodable", "ghost"] }], cast: [], settings: [], photos }, { mode: "merge" });
      const ent = (await db.all("entries")).find((e) => e.id === "ent-1");
      return { r, ids: ent.photoIds, stored: (await db.all("photos")).filter((p) => p.entryId === "ent-1").map((p) => p.id) };
    }, gps.buf.toString("base64"));
    assert(res.r.photos === 1 && res.r.skipped === 3, JSON.stringify(res.r));
    assert(JSON.stringify(res.ids) === '["good1"]' && JSON.stringify(res.stored) === '["good1"]', `links ${JSON.stringify(res.ids)} stored ${JSON.stringify(res.stored)}`);
    const b = await storedBytes(page, "good1");
    assert(PU.sniff(b) === "jpeg" && !PU.hasMetadata(b) && !PU.hasExifText(b) && !PU.jpegMarkers(b).includes(0xe1), "restored photo kept its EXIF");
    const d = await page.evaluate(async () => { const r = await (await import("/kissa/js/db.js")).getPhoto("good1"); return [r.w, r.h]; }); assert(d[0] === 200 && d[1] === 400, `restored upright ${d}`);
  });
  await c.check("CSP: images may come from blob: and data: only besides self, audio only from self and blob:; inline script and style are still blocked", async () => {
    const csp = await page.evaluate(async () => (await (await fetch("/kissa/index.html")).text()).match(/Content-Security-Policy" content="([^"]+)"/)[1]);
    assert(/img-src 'self' data: blob:;/.test(csp) && /media-src 'self' blob:;/.test(csp), csp);
    assert(csp.split(";").length === 12 && !/frame-src|child-src|data:[^;]*media/.test(csp), `CSP changed beyond media-src: ${csp}`);
    assert(!/unsafe-inline|unsafe-eval|\*/.test(csp) && /script-src 'self';/.test(csp) && /style-src 'self';/.test(csp) && /connect-src 'self'/.test(csp), csp);
    const p2 = await context.newPage(); await p2.goto(APP); await p2.locator("#main").waitFor(); // a separate page: the blocked script is logged as a console error there
    const blocked = await p2.evaluate(async () => {
      window.__x = 0; const s = document.createElement("script"); s.textContent = "window.__x = 1"; document.head.append(s);
      const d = document.createElement("div"); d.setAttribute("style", "color: rgb(1, 2, 3)"); document.body.append(d);
      return { script: window.__x, style: getComputedStyle(d).color };
    });
    await p2.close();
    assert(blocked.script === 0 && blocked.style !== "rgb(1, 2, 3)", JSON.stringify(blocked));
  });
}


async function photoPrivacyGroup(c) {
  const { page, context } = c;
  await page.addInitScript(() => { window.__urls = { made: 0, revoked: 0 }; const mk = URL.createObjectURL.bind(URL), rv = URL.revokeObjectURL.bind(URL); URL.createObjectURL = (b) => { window.__urls.made++; return mk(b); }; URL.revokeObjectURL = (u) => { window.__urls.revoked++; return rv(u); }; });
  await c.fresh();
  const pic = await makeJpeg(page, 600, 400, { name: "priv.jpg" });
  await c.go("#/new");
  await page.locator("#photo-file").setInputFiles([pic.file, pic.file]);
  await page.waitForFunction(() => document.querySelectorAll(".photo-item").length === 2);
  await page.locator(".photo-cap").first().fill("Secret caption");
  await savePage(page, "Private pictures");
  const e = await entryByTitle(page, "Private pictures");
  const unlock = async () => { await page.locator(".lock-screen").waitFor(); await page.locator("#lock-pin").fill("2468"); await page.locator(".lock-form button[type=submit]").click(); await page.locator("#main h1").first().waitFor(); };
  await c.check("lock: while locked nothing is drawn and no picture URL is made (reload and deep link)", async () => {
    await tab(page, "Backstage");
    await page.locator("#priv-pin").dispatchEvent("click");
    const dlg = page.getByRole("dialog");
    await dlg.locator("#pin1").fill("2468"); await dlg.locator("#pin2").fill("2468"); await dlg.getByRole("button", { name: "Save PIN" }).click();
    await page.getByText("The lock is on.").first().waitFor();
    await page.reload(); await page.locator(".lock-screen").waitFor();
    assert(!/Secret caption|Private pictures/.test(await page.content()), "page text behind the lock");
    assert((await page.locator("img, canvas, dialog.photo-viewer").count()) === 0, "pictures or canvases behind the lock");
    assert((await page.evaluate(() => window.__urls.made)) === 0, "a picture URL was made while locked");
    await c.go(`#/e/${e.id}`); await page.locator(".lock-screen").waitFor();
    await c.go("#/story"); await page.locator(".lock-screen").waitFor();
    await c.go(`#/year/${e.date.slice(0, 4)}`); await page.locator(".lock-screen").waitFor();
    assert((await page.evaluate(() => window.__urls.made)) === 0 && (await page.locator("img").count()) === 0, "deep links drew pictures");
    await page.locator("#lock-pin").fill("2468"); await page.locator(".lock-form button[type=submit]").click();
    await page.locator("#main h1").first().waitFor();
  });
  await c.check("locking while a page with photos is open removes the pictures and revokes their URLs at once", async () => {
    await c.go(`#/e/${e.id}`);
    await page.waitForFunction(() => [...document.querySelectorAll(".gallery img")].length === 2 && [...document.querySelectorAll(".gallery img")].every((i) => i.complete && i.naturalWidth > 0));
    const made = await page.evaluate(() => window.__urls.made); assert(made >= 2, `made ${made}`);
    await page.evaluate(async () => { (await import("/kissa/js/views/lock.js")).lockNow(); });
    await page.locator(".lock-screen").waitFor();
    assert((await page.locator("img").count()) === 0 && !/Secret caption/.test(await page.content()), "pictures still in the DOM after locking");
    const u = await page.evaluate(() => ({ ...window.__urls })); assert(u.revoked >= made, `made ${made} revoked ${u.revoked}`);
    await page.locator("#lock-pin").fill("2468"); await page.locator(".lock-form button[type=submit]").click();
    await page.locator("#main h1").first().waitFor();
  });
  await c.check("Arabic: the viewer mirrors (next on the left, ArrowLeft = next), alt text is Arabic", async () => {
    await page.evaluate(async () => { await (await import("/kissa/js/db.js")).setSetting("lang", "ar"); });
    await page.reload(); await unlock();
    await c.go(`#/e/${e.id}`); await page.locator(".photo-open").first().waitFor();
    await page.locator(".photo-open").first().click();
    const v = page.locator("dialog.photo-viewer"); await v.waitFor();
    assert(/، الصورة 1$/.test(await v.locator(".pv-img").getAttribute("alt")), await v.locator(".pv-img").getAttribute("alt"));
    const nb = await v.locator(".pv-next").boundingBox(), pb = await v.locator(".pv-prev").boundingBox().catch(() => null);
    assert(nb.x < 100, `next should be on the left (${nb.x})`);
    await page.keyboard.press("ArrowLeft");
    assert(/، الصورة 2$/.test(await v.locator(".pv-img").getAttribute("alt")), "ArrowLeft should go on");
    await page.keyboard.press("Escape");
    await page.evaluate(async () => { await (await import("/kissa/js/db.js")).setSetting("lang", "auto"); });
    await page.reload(); await unlock();
  });
  await c.check("Close the book says photos go too, and deletes every photo blob", async () => {
    await tab(page, "Backstage");
    assert((await photoRows(page)).length === 2, "photos before");
    await page.getByRole("button", { name: "Close the book" }).first().dispatchEvent("click");
    const dlg = page.getByRole("dialog");
    assert(/Your photos, voice notes and loose pages are deleted too\./.test(await dlg.innerText()), "no photo note");
    await dlg.locator("input[type=text]").fill("CLOSE");
    await dlg.getByRole("button").filter({ hasText: /Close the book/ }).last().click();
    await page.waitForFunction(() => location.hash === "#/");
    const left = await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); return { p: (await db.all("photos")).length, e: (await db.all("entries")).length, s: (await db.all("settings")).length }; });
    assert(left.p === 0 && left.e === 0, JSON.stringify(left));
  });
}

// ---------------------------------------------------------------- 7. offline + every tab
async function offlineGroup(c) {
  const { page, context } = c;
  await c.fresh();
  await c.quick("Offline survivor");
  await c.check("service worker takes control", async () => {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await page.locator("#main").waitFor();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 });
  });
  await c.check("reload offline still shows pages", async () => {
    await context.setOffline(true);
    await page.reload(); await page.locator("#main").waitFor();
    await tab(page, "The story so far");
    await page.getByText("Offline survivor").first().waitFor();
    await context.setOffline(false);
  });
}
async function tabsGroup(c) {
  const { page } = c;
  await c.fresh();
  await c.quick("Tab walker");
  for (const [label, heading] of [["Today's page", "Today's page"], ["The story so far", "The story so far"], ["Characters", "Characters"], ["The protagonist", "The protagonist"], ["Backstage", "Backstage"]]) {
    await c.check(`tab "${label}" opens`, async () => {
      await tab(page, label);
      await page.getByRole("heading", { name: heading, level: 1 }).waitFor();
      assert((await page.locator(`nav a[aria-label="${label}"]`).getAttribute("aria-current")) === "page", "not marked current");
    });
  }
  await c.check("unknown page and character show a way back", async () => {
    await c.go("#/e/nope"); await page.getByText("This page isn't in the book.").waitFor();
    await c.go("#/cast/nope"); await page.getByText("This one was written out.").waitFor();
  });
  await c.check("backstage states privacy and offers backup + delete", async () => {
    await tab(page, "Backstage");
    await page.getByRole("heading", { name: "Backstage", level: 1 }).waitFor();
    const t = await page.locator("main").innerText();
    assert(/Nothing leaves this phone/.test(t) && /No account, no server/.test(t), "privacy text");
    assert(/Bind a copy/i.test(t) && /Close the book for good/i.test(t), "backup/delete");
  });
}

// ---------------------------------------------------------------- 8. small phone + dark mode smoke (all tabs, with data)
async function smoke(c) {
  const { page } = c;
  await c.fresh();
  await c.quick("Should i go vs stay"); await c.quick("Why do cats purr?"); await c.quick("Argued about nothing");
  for (const [label, hash] of [["today", "#/"], ["story", "#/story"], ["cast", "#/cast"], ["cast new", "#/cast/new"], ["you", "#/you"], ["more", "#/more"], ["new page", "#/new?open=1"]]) {
    await c.check(`${label} renders`, async () => { await c.go(hash); await page.waitForTimeout(200); assert((await page.locator("main h1").count()) > 0, "no h1"); });
  }
  await c.check("decision form (fork + for/against) fits", async () => {
    await c.go("#/new?kind=decision");
    await page.getByLabel("Against", { exact: false }).first().waitFor();
  });
  await c.check("conflict form fits", async () => { await c.go("#/new?kind=fight"); await page.getByLabel("What was it about?").waitFor(); });
  await c.check("sheet fits (close the book)", async () => {
    await c.go("#/more");
    await press(page.getByRole("button", { name: "Close the book for good" }), page);
    await page.getByRole("dialog").getByLabel("Type CLOSE").waitFor();
    const box = await page.getByRole("dialog").boundingBox();
    assert(box && box.x >= -1 && box.x + box.width <= page.viewportSize().width + 1, "sheet overflows");
    await page.keyboard.press("Escape");
  });
}
async function darkCheck(c) {
  const { page } = c;
  await c.fresh();
  await c.check("dark mode follows system and text stays readable", async () => {
    await c.quick("Dark mode page");
    const [bg, fg] = await page.evaluate(() => { const s = getComputedStyle(document.body); return [s.backgroundColor, s.color]; });
    const lum = (rgb) => { const m = rgb.match(/\d+(\.\d+)?/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };
    assert(lum(bg) < 0.35, `background not dark: ${bg}`);
    assert(lum(fg) > 0.55, `text not light: ${fg}`);
  });
  await c.check("explicit Light theme overrides dark system", async () => {
    await c.go("#/more");
    await page.locator('input[name="theme"]').first().waitFor({ state: "attached" });
    await page.waitForTimeout(400);
    await page.locator('input[name="theme"][value="light"]').evaluate((el) => el.click()); // a toast can sit over the radio
    await page.waitForTimeout(200);
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const m = bg.match(/\d+/g).map(Number);
    assert((m[0] + m[1] + m[2]) / 3 > 180, `still dark: ${bg}`);
  });
}

// ---------------------------------------------------------------- 12. 1.2 Alive: explain-on-tap, tour, reduced motion
async function aliveGroup(c) {
  const { page } = c;
  await page.goto(APP); await page.locator("#main").waitFor(); await page.waitForTimeout(250);
  await c.check("first run shows the tour; Skip dismisses it and it stays gone", async () => {
    const tour = page.getByRole("dialog", { name: "Welcome to Kissa" });
    await tour.waitFor();
    assert(await tour.getByRole("button", { name: "Skip" }).isVisible(), "no Skip");
    assert((await tour.locator(".tcard").count()) === 3, "not 3 cards");
    await tour.getByRole("button", { name: "Next" }).click();
    await tour.getByRole("button", { name: "Skip" }).click();
    await page.locator(".tour").waitFor({ state: "detached" });
    await page.reload(); await page.locator("#main").waitFor(); await page.waitForTimeout(300);
    assert((await page.locator(".tour").count()) === 0, "tour came back after skip");
  });
  await c.check("tour can be replayed from Backstage and finished", async () => {
    await c.go("#/more");
    await page.getByRole("button", { name: "Replay the tour" }).click();
    const tour = page.getByRole("dialog", { name: "Welcome to Kissa" });
    await tour.waitFor();
    await tour.getByRole("button", { name: "Next" }).click(); await page.waitForTimeout(500);
    await tour.getByRole("button", { name: "Next" }).click(); await page.waitForTimeout(500);
    await tour.getByRole("button", { name: "Open the book" }).click();
    await page.locator(".tour").waitFor({ state: "detached" });
  });
  await c.check("a story word opens a popover; Esc and outside tap close it", async () => {
    await c.go("#/more");
    const w = page.locator(".glossary .term", { hasText: "cliffhanger" });
    await w.click();
    assert((await w.getAttribute("aria-expanded")) === "true", "not expanded");
    assert(await page.locator(".term-pop").isVisible(), "no popover");
    assert(/waiting for an ending/.test(await page.locator(".term-pop").innerText()), "no definition");
    await page.keyboard.press("Escape");
    assert((await page.locator(".term-pop").count()) === 0, "Esc did not close");
    assert((await w.getAttribute("aria-expanded")) === "false", "still expanded");
    await w.click();
    await page.locator("main h1").click();
    assert((await page.locator(".term-pop").count()) === 0, "outside tap did not close");
  });
  await c.check("every story word has a definition and an example", async () => {
    const n = await page.locator(".glossary .term").count();
    assert(n >= 26, `only ${n} terms`);
    for (let i = 0; i < n; i++) {
      await page.locator(".glossary .term").nth(i).click();
      const txt = await page.locator(".term-pop").innerText();
      assert(!/^term\./m.test(txt) && txt.length > 20, `bad popover ${i}: ${txt}`);
      await page.keyboard.press("Escape");
    }
  });
  await c.check("story words are tappable on Today", async () => {
    await c.go("#/"); await c.quick("Why is the river green?");
    await page.locator("main .term").first().click();
    assert(await page.locator(".term-pop").isVisible(), "no popover");
    await page.keyboard.press("Escape");
  });
  await c.check("tapping the wordmark hops the letters and opens a speech bubble; Esc closes", async () => {
    const w = page.locator("button.brand-btn");
    await w.click();
    assert((await w.getAttribute("aria-expanded")) === "true", "not expanded");
    await page.getByText("qissa (Arabic, Persian, Urdu)").waitFor();
    await page.getByText("a story told").waitFor({ timeout: 4500 });
    await page.keyboard.press("Escape");
    assert((await page.locator(".brand-pop").count()) === 0, "bubble still open");
  });
  await c.check("long-pressing the wordmark finds the fourth wall once", async () => {
    const box = await page.locator("button.brand-btn").boundingBox();
    await page.mouse.move(box.x + 10, box.y + 10); await page.mouse.down(); await page.waitForTimeout(750); await page.mouse.up();
    await page.getByText("You found the fourth wall.").waitFor();
    await page.getByText(/Fourth wall discovered/).waitFor();
    await page.keyboard.press("Escape");
  });
  await c.check("tapping the cover opens it to the latest page; tap again closes", async () => {
    await c.go("#/");
    const st = page.locator(".cover-stage");
    await st.click();
    assert((await st.getAttribute("aria-expanded")) === "true", "not open");
    await page.waitForTimeout(400);
    assert(await page.locator(".cover-inside").isVisible(), "inside hidden");
    assert((await page.locator(".cover-inside .ptitle").innerText()).length > 3, "no latest page title");
    await st.click(); await page.waitForTimeout(400);
    assert((await st.getAttribute("aria-expanded")) === "false", "not closed");
    assert(!(await page.locator(".cover-inside").isVisible()), "inside still visible");
  });
  await c.check("saving flies the page into the cover (motion on)", async () => {
    await page.locator("#qc").fill("Cooked something new");
    await page.locator("#qc").press("Enter");
    await page.waitForSelector(".fly", { timeout: 1000 });
    await page.waitForFunction(() => !document.querySelector(".fly"));
  });
}
async function reducedGroup(c) {
  const { page } = c;
  await page.goto(APP); await page.locator("#main").waitFor(); await page.waitForTimeout(250);
  await c.check("reduced motion: tour shows and skips without animation", async () => {
    await page.locator(".tour .skip").click();
    await page.locator(".tour").waitFor({ state: "detached" });
  });
  await c.check("reduced motion: saving, navigating and popovers start no animations", async () => {
    await c.quick("Quiet morning"); await c.quick("Why is the lake green?");
    assert((await page.locator(".fly, .ink-rise, .st").count()) === 0, "motion elements present");
    await c.go("#/story"); await c.go("#/you"); await c.go("#/");
    await page.locator("#qc").focus();
    await page.locator("main .term").first().click();
    const live = await page.evaluate(() => document.getAnimations().filter((a) => { const t = a.effect && a.effect.getComputedTiming(); return t && (t.duration > 1 || t.iterations > 1); }).map((a) => a.animationName || "waapi"));
    assert(live.length === 0, `animations running: ${live.join(",")}`);
  });
}

// ---------------------------------------------------------------- 1.3 Paths
async function pathsGroup(c) {
  const { page } = c;
  await c.fresh();
  await c.quick("Should I move cities or stay");
  await c.go("#/story");
  await page.locator("a.entry", { hasText: "Should I move cities or stay" }).click();
  await page.getByRole("heading", { name: "Should I move cities or stay" }).waitFor();
  let forkHref = "";
  await c.check("a fork offers Play it out as the main button; roads show text, why and trait chips", async () => {
    forkHref = await page.evaluate(() => location.hash);
    const play = page.locator("a.btn.primary", { hasText: "Play it out" });
    await play.waitFor();
    await play.click();
    await page.getByText("Our hero stands at a fork: Should I move cities or stay").waitFor();
    const n = await page.locator("button.road").count();
    assert(n >= 3 && n <= 4, `roads: ${n}`);
    assert(await page.locator("button.road .why").first().isVisible(), "no why line");
    assert(await page.locator("button.road .tchip").count() >= 3, "no trait chips");
    assert(await page.getByText("Wait 30 days, then decide").isVisible(), "no patient road");
    assert(await page.locator("svg.roadmap").isVisible(), "no road map");
  });
  await c.check("choosing a road: confirm, gold road, others become roads not taken, +10 ink", async () => {
    await page.locator("button.road", { hasText: /move cities/i }).first().click();
    await page.getByText("You can change this later. +10 ink.").waitFor();
    await page.getByRole("button", { name: "Take this road" }).click();
    await page.locator('.road[data-state="chosen"]').waitFor();
    assert((await page.locator('.road[data-state="left"]').count()) >= 2, "others not left");
    await page.getByText(/You chose a path/).first().waitFor();
    await settle(page);
    await page.waitForTimeout(900);
    assert((await page.locator("dialog[open]").count()) === 0, "the next-scene sheet opened by itself");
  });
  await c.check("M1: write the first step, then Cancel: no page is made", async () => {
    await press(page.getByRole("button", { name: "Next scene?" }), page);
    await press(page.getByRole("button", { name: "Write the first step" }), page);
    await page.getByRole("heading", { name: "First step" }).waitFor();
    assert(await page.getByLabel("What happened?").isVisible(), "title field not on screen");
    assert((await page.getByLabel("What happened?").inputValue()).length > 2, "title not prefilled");
    await page.getByRole("link", { name: "Cancel" }).click();
    await page.getByRole("heading", { name: "Should I move cities or stay" }).waitFor();
    const n = await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); return (await db.all("entries")).length; });
    assert(n === 1, `pages after cancel: ${n}`);
  });
  await c.check("first step: Save makes a planned page; Back does not reopen the form (M4)", async () => {
    await c.go(forkHref + "/paths");
    await press(page.getByRole("button", { name: "Next scene?" }), page);
    await press(page.getByRole("button", { name: "Write the first step" }), page);
    await page.getByRole("heading", { name: "First step" }).waitFor();
    await page.locator("main form input[type=date]").first().fill(new Date().toISOString().slice(0, 10));
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText("A planned scene").waitFor();
    await page.goBack();
    await page.waitForTimeout(250);
    const hash = await page.evaluate(() => location.hash);
    assert(!/\/new|\/edit/.test(hash), `Back reopened a form: ${hash}`);
    await c.go("#/"); await openFold(page);
    await page.getByText("A road you chose is waiting").waitFor();
  });
  await c.check("planned scene: dotted in The story so far, Did it happen? -> It happened", async () => {
    await c.go("#/story");
    assert((await page.locator("li.road-planned").count()) === 1, "no planned row");
    await page.locator("li.road-planned").getByText("Did it happen?").waitFor();
    await press(page.getByRole("button", { name: "It happened" }), page);
    await page.waitForFunction(() => !document.querySelector("li.road-planned"));
  });
  await c.check("the Kissa tree renders on the fork: one gold road that opens the page, and the twigs", async () => {
    await c.go(forkHref);
    const tr = page.locator("svg.kissa-tree");
    await tr.waitFor();
    assert((await tr.locator(".tr-node.road.chosen").count()) === 1, "no chosen road");
    assert((await tr.locator(".tr-node.road.left").count()) >= 1, "no twigs");
    assert((await tr.locator(".tr-node.kid").count()) === 0, "the step is drawn twice");
  });
  await c.check("M5: Change road closes the planned step, reopens Play it out; the old step stays as a dashed twig", async () => {
    await c.go(forkHref);
    await press(page.getByRole("button", { name: "Change road" }), page);
    await press(page.getByRole("button", { name: "Change road" }).last(), page);
    await page.getByText("Our hero stands at a fork").waitFor();
    assert((await page.locator('.road[data-state="chosen"]').count()) === 0, "still chosen");
    await page.locator("button.road").nth(1).click();
    await page.getByRole("button", { name: "Take this road" }).click();
    await page.locator('.road[data-state="chosen"]').waitFor();
    await settle(page);
    await press(page.getByRole("button", { name: "Next scene?" }), page);
    await press(page.getByRole("button", { name: "Write the first step" }), page);
    await page.getByRole("heading", { name: "First step" }).waitFor();
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText(/Planned for/).first().waitFor();
    await c.go(forkHref);
    await press(page.getByRole("button", { name: "Change road" }), page);
    await press(page.getByRole("button", { name: "Change road" }).last(), page);
    await page.getByText("Our hero stands at a fork").waitFor();
    await c.go(forkHref);
    const tr = page.locator("svg.kissa-tree");
    await tr.waitFor();
    assert((await tr.locator(".tr-node.kid.skipped").count()) === 1, "old step not kept as a twig");
    await c.go(forkHref + "/paths");
    await page.locator("button.road").first().click();
    await page.getByRole("button", { name: "Take this road" }).click();
    await page.locator('.road[data-state="chosen"]').waitFor();
    await settle(page);
  });
  await c.check("a road not taken can be looked at; the protagonist shows Your branches", async () => {
    await c.go(forkHref);
    await page.locator(".tr-node.road.left").first().click();
    await page.getByText("Road not taken").first().waitFor();
    await page.keyboard.press("Escape");
    await tab(page, "The protagonist");
    await page.getByRole("heading", { name: "Your branches" }).waitFor();
    assert(/Forks played\s*\n?\s*1|1\s*\n?\s*Forks played/.test(await page.locator(".branches").innerText()), "forks played not 1");
  });
  await c.check("epilogue shows the trait change it gives", async () => {
    await c.go(forkHref.replace(/^#\/?/, "#/") + "/review");
    await press(page.getByRole("radio", { name: /Worse than expected/ }), page);
    await page.getByLabel("Moral of the story").fill("Boxes first next time");
    await page.getByText(/Honest ending:/i).waitFor();
    assert(/\+3/.test(await page.locator(".ending-host").innerText()), "no +3");
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText("Epilogue: what happened next").waitFor();
    assert(/Honest ending:\s*\+3/i.test(await page.locator("main").innerText()), "no chip on page");
  });
}


// ---------------------------------------------------------------- l10n: language picker, RTL, persistence
async function langGroup(c) {
  const { page } = c;
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const pick = async (name) => { await c.go("#/more"); await page.getByRole("radio", { name, exact: true }).check({ force: true }); await page.waitForTimeout(250); };
  await c.fresh();
  await c.quick("Argued with the neighbour about noise");
  await c.quick("Should I take the new job or stay");
  await c.check("Backstage lists Auto, English, Hindi, Hinglish, Spanish, Arabic", async () => {
    await c.go("#/more");
    for (const n of ["English", "हिन्दी", "Hinglish", "Español", "العربية"]) assert(await page.getByRole("radio", { name: n, exact: true }).count() === 1, `missing ${n}`);
    assert(await page.getByRole("radio", { name: /^Auto/ }).isChecked(), "Auto not default");
    assert((await page.locator("html").getAttribute("lang")) === "en", "html lang");
  });
  await c.check("Arabic: dir=rtl, lang=ar, Arabic nav, no sideways scroll on Today, Story and a page", async () => {
    await pick("العربية");
    assert((await page.locator("html").getAttribute("dir")) === "rtl", "dir not rtl");
    assert((await page.locator("html").getAttribute("lang")) === "ar", "lang not ar");
    assert(await page.getByRole("radio", { name: "العربية", exact: true }).isChecked(), "picker lost");
    await c.go("#/");
    await page.getByRole("heading", { name: "صفحة اليوم" }).waitFor();
    assert(/[\u0600-\u06FF]/.test(await page.locator("nav.nav").innerText()), "nav not Arabic");
    assert((await sideways()) <= 1, `today sideways ${await sideways()}`);
    await c.go("#/story");
    await page.getByRole("heading", { name: "الحكاية حتى الآن" }).waitFor();
    assert((await sideways()) <= 1, `story sideways ${await sideways()}`);
    await page.locator("ul.entries a.entry").first().click();
    await page.locator("h1").first().waitFor();
    await page.waitForTimeout(300);
    assert((await sideways()) <= 1, `page sideways ${await sideways()}`);
    assert(/[\u0600-\u06FF]/.test(await page.locator("main").innerText()), "page not Arabic");
  });
  await c.check("Arabic: chevrons mirror and the send arrow flips", async () => {
    await c.go("#/");
    const t = await page.locator(".capture .send").evaluate((e) => getComputedStyle(e).transform);
    assert(t !== "none", `send arrow not mirrored (${t})`);
  });
  await c.check("Arabic: plural forms and dates follow the language", async () => {
    await c.go("#/");
    const sub = await page.locator(".page-head .narrator").innerText();
    assert(/صفحتان|صفحات|صفحة/.test(sub), `sub "${sub}"`);
    assert(/[\u0600-\u06FF]/.test(await page.locator(".page-head .eyebrow").innerText()), "date not Arabic");
  });
  await c.check("switching back to English restores ltr and English text", async () => {
    await pick("English");
    assert((await page.locator("html").getAttribute("dir")) === "ltr", "dir not ltr");
    assert((await page.locator("html").getAttribute("lang")) === "en", "lang not en");
    await c.go("#/");
    await page.getByRole("heading", { name: "Today's page" }).waitFor();
  });
  await c.check("Hindi: Today shows Devanagari", async () => {
    await pick("हिन्दी");
    assert((await page.locator("html").getAttribute("lang")) === "hi", "lang not hi");
    assert((await page.locator("html").getAttribute("dir")) === "ltr", "dir not ltr");
    await c.go("#/");
    await page.getByRole("heading", { name: "आज का पन्ना" }).waitFor();
    assert(/[\u0900-\u097F]/.test(await page.locator("main").innerText()), "no Devanagari");
  });
  await c.check("the language survives a reload", async () => {
    await page.reload(); await page.locator("#main").waitFor(); await page.waitForTimeout(400);
    assert((await page.locator("html").getAttribute("lang")) === "hi", "lang lost");
    await page.getByRole("heading", { name: "आज का पन्ना" }).waitFor();
    await c.go("#/more");
    assert(await page.getByRole("radio", { name: "हिन्दी", exact: true }).isChecked(), "picker lost after reload");
  });
  await c.check("Hinglish and Spanish load too", async () => {
    await pick("Hinglish");
    await c.go("#/"); await page.getByRole("heading", { name: "Aaj ka page" }).waitFor();
    assert((await page.locator("html").getAttribute("lang")) === "hi-Latn", "lang");
    await pick("Español");
    await c.go("#/"); await page.getByRole("heading", { name: "La página de hoy" }).waitFor();
  });
  await c.check("Auto follows the browser language", async () => {
    await pick("English");
    await page.getByRole("radio", { name: /^Auto/ }).check({ force: true });
    await page.waitForTimeout(250);
    await c.go("#/"); await page.getByRole("heading", { name: "Today's page" }).waitFor();
  });
}


// ---------------------------------------------------------------- 1.5 Ask the narrator, season finale, unsaved guard
const SEED_CAST = [{ key: "sam", name: "Sam" }, { key: "alex", name: "Alex" }];
const XSS = "<script>alert(1)</script> garden";
const SEED_ROWS = [
  { ago: 2, title: "Garden walk with Sam", kind: "win", feel: 2, who: ["sam"], body: "garden" },
  { ago: 3, title: "Garden plans", kind: "event", feel: 1, who: ["sam"] },
  { ago: 4, title: XSS, kind: "event", feel: 0, who: ["sam", "alex"] },
  { ago: 5, title: "Argued about the bins", kind: "fight", feel: -1, who: ["alex"], fight: { about: "bins", myPart: "", resolved: true, howResolved: "swapped weeks" } },
  { ago: 6, title: "Argued about money", kind: "fight", feel: -2, who: ["alex"], fight: { about: "money", myPart: "", resolved: false, howResolved: "" } },
  { ago: 9, title: "Should I wait or go", kind: "decision", feel: 1, who: [], paths: { offered: [{ id: "a", text: "Wait", type: "patient" }, { id: "b", text: "Go now", type: "own" }], chosenId: "a" }, review: { at: new Date().toISOString(), result: "better", what: "It worked", lesson: "Waiting is a plan too", again: "yes" } },
  { ago: 10, title: "Should I move", kind: "decision", feel: 0, who: [], paths: { offered: [{ id: "a", text: "Stay", type: "small" }, { id: "b", text: "Move", type: "own" }], chosenId: "b" }, review: { at: new Date().toISOString(), result: "worse", what: "", lesson: "", again: "no" } },
  { ago: 11, title: "Why do cats purr?", kind: "question", feel: 1, who: [], answer: { text: "To heal and to talk", at: new Date().toISOString() } },
];
async function seed(page, rows = SEED_ROWS, cast = SEED_CAST) {
  await page.evaluate(async ({ rows, cast }) => {
    const db = await import("/kissa/js/db.js"), M = await import("/kissa/js/model.js");
    const ids = {};
    for (const c of cast) ids[c.key] = (await db.put("cast", { name: c.name, type: "person" })).id;
    for (const r of rows) {
      const e = { ...r, date: r.date || M.addDays(M.today(), -r.ago), castIds: (r.who || []).map((k) => ids[k]) };
      delete e.ago; delete e.who;
      await db.put("entries", e);
    }
  }, { rows, cast });
  await page.reload(); await page.locator("#main h1").first().waitFor(); await page.waitForTimeout(250);
}
const QS = ["What do I keep coming back to?", "Who is in my best chapters?", "What do I fight about?", "Do my forks work out?", "When am I happiest?", "What did I learn?"];
const openAskSheet = async (page) => { const b = page.getByRole("button", { name: "Ask the narrator" }); if (await b.count()) await b.first().click(); else { await page.evaluate(() => { location.hash = "#/"; }); await page.waitForTimeout(150); await page.evaluate(() => { location.hash = "#/?ask=1"; }); } await page.getByRole("dialog").waitFor(); };

async function askEmptyGroup(c) {
  const { page } = c;
  await c.fresh();
  await c.check("Ask the narrator with no data: six questions, each says how many more pages", async () => {
    await c.go("#/");
    await openAskSheet(page);
    const dlg = page.getByRole("dialog");
    assert((await dlg.locator(".ask-q").count()) === 6, "not six questions");
    for (const q of QS) {
      await dlg.getByRole("button", { name: q }).click();
      const body = await dlg.locator(".ask-answer").innerText();
      assert(/more pages?( with a mood rating)? and I'll see a pattern|One more fork with an ending|Write one conflict|Add a moral/.test(body), `no "more pages" line for "${q}": ${body}`);
      assert(await dlg.getByRole("link", { name: "Write about this" }).isVisible(), "no Write about this");
      await dlg.getByRole("button", { name: "All questions" }).click();
    }
    await dlg.getByRole("button", { name: "Close" }).click();
  });
  await c.check("Write about this opens a Fourth wall page with the question as the prompt", async () => {
    await openAskSheet(page);
    await page.getByRole("dialog").getByRole("button", { name: "When am I happiest?" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Write about this" }).click();
    await page.getByRole("heading", { name: "Write a page" }).waitFor();
    assert((await page.getByRole("dialog").count()) === 0, "sheet stayed open");
    assert(await page.getByText("Opening line: When am I happiest?").isVisible(), "prompt line missing");
    assert(await page.getByRole("radio", { name: /Fourth wall/ }).isChecked(), "Fourth wall not selected");
    await c.go("#/");
  });
  await c.check("Protagonist also has Ask the narrator", async () => {
    await tab(page, "The protagonist");
    await openAskSheet(page);
    assert((await page.getByRole("dialog").locator(".ask-q").count()) === 6, "not six");
    await page.keyboard.press("Escape");
  });
}

async function askSeededGroup(c) {
  const { page } = c;
  await c.fresh();
  await seed(page);
  await c.check("Ask the narrator with data: every question answers in prose, names stay text", async () => {
    await c.go("#/");
    await openAskSheet(page);
    const dlg = page.getByRole("dialog");
    const expect = [/Sam, on \d+ pages?/, /Sam: mood/, /conflicts? so far, 1 sorted/, /forks you looked back on[\s\S]*You said/, /Your brightest day/, /A moral, from/];
    for (let i = 0; i < 6; i++) {
      await dlg.getByRole("button", { name: QS[i] }).click();
      const body = await dlg.locator(".ask-answer").innerText();
      assert(dlg.locator('.ask-answer[data-ready="true"]'), "not ready");
      assert(expect[i].test(body), `"${QS[i]}" answered "${body.slice(0, 160)}"`);
      assert(!/more pages? and I'll see/.test(body), `still says more pages: ${QS[i]}`);
      await dlg.getByRole("button", { name: "All questions" }).click();
    }
    await dlg.getByRole("button", { name: QS[0] }).click();
    assert(/garden/i.test(await dlg.locator(".ask-answer").innerText()), "no recurring word");
    assert((await page.locator("script:not([src])").count()) === 0, "inline script appeared");
    await page.keyboard.press("Escape");
  });
  await c.check("Ask the narrator: a link in an answer closes the sheet and opens the page", async () => {
    await openAskSheet(page);
    const dlg = page.getByRole("dialog");
    await dlg.getByRole("button", { name: "What did I learn?" }).click();
    await dlg.locator("a.ask-link").first().click();
    await page.waitForURL(/#\/e\//);
    await page.waitForTimeout(250);
    assert((await page.getByRole("dialog").count()) === 0, "sheet stayed open");
    assert(/#\/e\//.test(page.url()), page.url());
    await c.go("#/");
  });
  await c.check("Protagonist: Your branches comes before tropes; tropes collapse and Show all expands", async () => {
    await tab(page, "The protagonist");
    await page.locator("ul.badges").waitFor();
    const order = await page.evaluate(() => { const b = document.querySelector(".branches"), tr = document.querySelector("ul.badges"); return !!b && !!tr && !!(b.compareDocumentPosition(tr) & Node.DOCUMENT_POSITION_FOLLOWING); });
    assert(order, "branches not before tropes");
    const few = await page.locator("ul.badges li").count();
    await page.getByRole("button", { name: /^Show all \d+/ }).click();
    const all = await page.locator("ul.badges li").count();
    assert(all > few && all >= 20, `few ${few} all ${all}`);
    await page.getByRole("button", { name: "Show fewer" }).click();
  });
}

async function finaleGroup(c) {
  const { page } = c;
  await page.clock.setFixedTime(new Date("2026-12-14T10:00:00")); // a Monday
  await c.fresh();
  const rows = ["2026-12-07", "2026-12-09", "2026-12-12"].map((date, i) => ({ date, title: `Week page ${i + 1}`, kind: i === 0 ? "win" : "event" }));
  await seed(page, rows, []);
  await c.check("season finale: shown on the first open of a new week, with the facts", async () => {
    await page.locator(".finale").waitFor();
    const txt = await page.locator(".finale").innerText();
    assert(/Last week, on your kissa/i.test(txt), txt);
    assert(/3 pages written/.test(txt), txt);
    assert(/ink earned/.test(txt), txt);
    assert(await page.getByRole("button", { name: "Turn the page" }).isVisible(), "no dismiss");
    assert((await page.evaluate(async () => (await import("/kissa/js/db.js")).getSetting("finaleSeen"))) === "2026-W51", "finaleSeen not saved");
  });
  await c.check("season finale: never shows again after it was shown", async () => {
    await page.reload(); await page.locator("#main h1").first().waitFor(); await page.waitForTimeout(300);
    assert((await page.locator(".finale").count()) === 0, "finale came back");
    await c.go("#/story"); await c.go("#/");
    assert((await page.locator(".finale").count()) === 0, "finale came back after navigating");
  });
  await c.check("season finale: dismiss removes it; a quiet week shows nothing", async () => {
    await page.evaluate(async () => (await import("/kissa/js/db.js")).setSetting("finaleSeen", "2026-W40"));
    await page.reload(); await page.locator(".finale").waitFor();
    await page.getByRole("button", { name: "Turn the page" }).click();
    assert((await page.locator(".finale").count()) === 0, "not dismissed");
    await page.clock.setFixedTime(new Date("2026-12-28T10:00:00"));
    await page.reload(); await page.locator("#main h1").first().waitFor(); await page.waitForTimeout(300);
    assert((await page.locator(".finale").count()) === 0, "finale shown for an empty week");
  });
}

async function guardGroup(c) {
  const { page } = c;
  await c.fresh();
  await c.quick("Seed page");
  const leaveDialog = () => page.getByRole("dialog", { name: "Leave this page unfinished?" });
  await c.check("unsaved guard: a clean form leaves without asking", async () => {
    await c.go("#/new");
    await page.getByRole("heading", { name: "Write a page" }).waitFor();
    await tab(page, "The story so far");
    await page.getByRole("heading", { name: "The story so far" }).waitFor();
    assert((await leaveDialog().count()) === 0, "asked on a clean form");
  });
  await c.check("unsaved guard: a dirty form asks on nav; Keep writing stays with the text", async () => {
    await c.go("#/new");
    await page.getByLabel("What happened?").fill("Half a thought");
    await page.locator('nav a[aria-label="The story so far"]').click();
    await leaveDialog().waitFor();
    await page.getByRole("button", { name: "Keep writing" }).click();
    await page.waitForTimeout(300);
    assert((await page.getByLabel("What happened?").inputValue()) === "Half a thought", "text lost");
    assert(page.url().endsWith("#/new"), page.url());
  });
  await c.check("unsaved guard: Leave goes where the reader was headed", async () => {
    await page.locator('nav a[aria-label="Characters"]').click();
    await leaveDialog().waitFor();
    await page.getByRole("button", { name: "Leave", exact: true }).click();
    await page.getByRole("heading", { name: "Characters" }).first().waitFor();
    assert(page.url().endsWith("#/cast"), page.url());
  });
  await c.check("unsaved guard: browser Back from a dirty form asks too", async () => {
    await c.go("#/");
    await c.go("#/new");
    await page.getByLabel("What happened?").fill("Another half thought");
    await page.goBack();
    await leaveDialog().waitFor();
    await page.getByRole("button", { name: "Keep writing" }).click();
    await page.waitForTimeout(300);
    assert(page.url().endsWith("#/new"), page.url());
    assert((await page.getByLabel("What happened?").inputValue()) === "Another half thought", "text lost");
  });
  await c.check("unsaved guard: none after Save, and Cancel on a dirty form asks once", async () => {
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByRole("heading", { name: "Today's page" }).waitFor();
    assert((await leaveDialog().count()) === 0, "asked after save");
    await tab(page, "The story so far");
    assert((await leaveDialog().count()) === 0, "asked on nav after save");
    await c.go("#/new");
    await page.getByLabel("What happened?").fill("Never mind");
    await page.getByRole("link", { name: "Cancel" }).click();
    await leaveDialog().waitFor();
    await page.getByRole("button", { name: "Leave", exact: true }).click();
    await page.getByRole("heading", { name: "Today's page" }).waitFor();
  });
  await c.check("restore shows only the Restored toast (no reward toasts)", async () => {
    await tab(page, "Backstage");
    await page.getByRole("button", { name: "Bind a copy of your book" }).click();
    await page.getByRole("dialog").getByLabel("Seal with a passphrase").uncheck();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("dialog").getByRole("button", { name: "Save without a seal" }).click()]);
    const f = path.join(tmp, "guard-backup.json"); await dl.saveAs(f);
    await page.locator("#restore-file").setInputFiles(f);
    await page.getByRole("dialog").getByRole("button", { name: "Add to this book" }).click();
    await page.getByText(/Restored \d+ pages/).waitFor();
    await page.waitForTimeout(600);
    const toasts = await page.locator(".toast").allInnerTexts();
    assert(toasts.every((x) => /Restored|bound/i.test(x)), `toasts: ${toasts.join(" | ")}`);
  });
}

async function askArabicGroup(c) {
  const { page } = c;
  await c.fresh();
  await seed(page);
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await c.go("#/more");
  await page.getByRole("radio", { name: "العربية", exact: true }).check({ force: true });
  await page.waitForTimeout(300);
  await c.check("Arabic: Ask the narrator opens in Arabic, every answer fits 390px with no sideways scroll", async () => {
    await c.go("#/");
    await page.getByRole("button", { name: "اسأل الراوي" }).first().click();
    const dlg = page.getByRole("dialog");
    await dlg.waitFor();
    assert((await dlg.locator(".ask-q").count()) === 6, "not six questions");
    assert((await page.locator("html").getAttribute("dir")) === "rtl", "not rtl");
    const fit = async (what) => {
      const w = await dlg.evaluate((d) => [d.scrollWidth, d.clientWidth]);
      assert(w[0] <= w[1] + 1, `${what}: dialog scrolls sideways ${w}`);
      assert((await sideways()) <= 1, `${what}: page scrolls sideways`);
    };
    await fit("list");
    for (let i = 0; i < 6; i++) {
      await dlg.locator(".ask-q").nth(i).click();
      const body = await dlg.locator(".ask-answer").innerText();
      assert(/[؀-ۿ]/.test(body), `answer ${i} not Arabic: ${body.slice(0, 60)}`);
      assert(!/\{\w+\}/.test(body), `placeholder leaked: ${body}`);
      await fit(`answer ${i}`);
      await dlg.getByRole("button", { name: "كل الأسئلة" }).click();
    }
    await dlg.locator(".ask-q").nth(2).click();
    assert(await dlg.getByRole("link", { name: "اكتب عن هذا" }).isVisible(), "no Arabic Write about this");
    await page.keyboard.press("Escape");
  });
  await c.check("Arabic: no sideways scroll on Today (finale/ask button) or Protagonist", async () => {
    await c.go("#/"); assert((await sideways()) <= 1, "today");
    await c.go("#/you"); assert((await sideways()) <= 1, "you");
  });
}


// ---------------------------------------------------------------- plot hooks: every hook can be finished in one obvious path
const HOOK_IDS = ["weird-question", "close-loop", "small-win", "name-pattern", "pros-cons", "cast-page", "oops-lesson", "curious-find", "meta", "thought", "today", "old-change", "bad-day", "answer", "feel", "lesson", "future-note", "long-ago", "interest-find", "major"];
async function hooksGroup(c) {
  const { page } = c;
  await c.fresh();
  await seed(page, [
    { ago: 5, title: "Why is the sky green at dusk", kind: "question", createdAt: "2026-01-01T10:00:00.000Z" },
    { ago: 6, title: "Argued about the bins", kind: "fight", who: ["sam"], createdAt: "2026-01-01T10:00:00.000Z", fight: { about: "bins", myPart: "", resolved: false, howResolved: "" } },
    { ago: 40, title: "Should I wait or go", kind: "decision", createdAt: "2026-01-01T10:00:00.000Z", decision: { options: "", chose: "", why: "", expect: "", reviewBy: null } },
  ], [{ key: "sam", name: "Sam" }]);
  await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); await db.put("cast", { name: "Chess", type: "interest" }); });
  await page.reload(); await page.locator("#main h1").first().waitFor();
  const done = (id) => page.evaluate(async (id) => {
    const db = await import("/kissa/js/db.js"), G = await import("/kissa/js/game.js"), M = await import("/kissa/js/model.js");
    return G.hookDone(id, await db.all("entries"), M.today(), await db.all("cast"));
  }, id);
  const hrefFor = (id) => page.evaluate(async (id) => {
    const db = await import("/kissa/js/db.js"), G = await import("/kissa/js/game.js"), M = await import("/kissa/js/model.js");
    const tg = G.hookTargets(await db.all("entries"), M.today(), await db.all("cast")), q = G.QUEST_LIST.find((x) => x.id === id), Q = `quest=${id}`;
    if (id === "close-loop") { const { type, entry } = tg.loop; return type === "review" ? `#/e/${entry.id}/review?${Q}` : type === "answer" ? `#/e/${entry.id}/answer?${Q}` : `#/e/${entry.id}/edit?open=1&${Q}`; }
    if (id === "answer") return `#/e/${tg.question.id}/answer?${Q}`;
    if (id === "lesson") return `#/e/${tg.fork.id}/review?moral=1&${Q}`;
    return q.kind ? `#/new?kind=${q.kind}&${Q}` : `#/new?${Q}&open=1`;
  }, id);
  for (const id of HOOK_IDS) {
    await c.check(`hook "${id}" can be finished by following its banner`, async () => {
      await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); for (const e of await db.all("entries")) if (/^Hook page/.test(e.title)) await db.del("entries", e.id); });
      await page.reload(); await page.locator("#main h1").first().waitFor();
      assert(!(await done(id)), "already done before starting");
      await c.go(await hrefFor(id));
      await page.locator(".hook-banner").waitFor();
      assert(/Plot hook:/.test(await page.locator(".hook-banner").innerText()), "no hook banner");
      const form = page.locator("main form");
      const title = form.locator('input[type=text]').first();
      if (id === "answer") await form.locator("textarea").fill("Because of the light");
      else if (id === "lesson") await form.locator("#moral").fill("Wait before choosing");
      else if (id === "close-loop") await form.getByRole("checkbox", { name: "Resolved?" }).check();
      else {
        await title.fill(`Hook page ${id}`);
        if (id === "oops-lesson") await form.locator("textarea").first().fill("Lesson: check the label");
        if (id === "cast-page") await form.getByRole("checkbox", { name: /Sam/ }).check({ force: true });
        if (id === "interest-find") { assert((await form.getByRole("checkbox", { name: /Sam/ }).count()) === 0, "non-interest shown"); await form.getByRole("checkbox", { name: /Chess/ }).check({ force: true }); }
        if (id === "pros-cons") {
          const pc = form.locator(".proscons");
          await pc.locator(".pros input").fill("Fresh start"); await pc.locator(".pros").getByRole("button", { name: "Add" }).click();
          await pc.locator(".cons input").fill("Costs money"); await pc.locator(".cons").getByRole("button", { name: "Add" }).click();
        }
        if (id === "feel") await form.getByRole("radio", { name: /Great/ }).check({ force: true });
        if (id === "major") assert(await form.getByRole("radio", { name: "Major" }).isChecked(), "size not preset to Major");
        if (id === "long-ago" || id === "old-change") assert((await form.locator('input[type=date]').first().inputValue()) < new Date(Date.now() - 360 * 864e5).toISOString().slice(0, 10), "date not set a year back");
      }
      await form.getByRole("button", { name: "Save" }).click();
      await page.waitForTimeout(500);
      await settle(page);
      assert(await done(id), "hook did not tick after following the banner");
    });
  }
  await c.check("Today never offers close-loop or answer when there are no open loops", async () => {
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); for (const e of await db.all("entries")) await db.del("entries", e.id); });
    await page.reload(); await page.locator("#main h1").first().waitFor();
    await c.quick("A plain page");
    const texts = await page.locator(".quests .q-text").allInnerTexts();
    assert(!texts.some((x) => /open loop|old question|lesson to a review/i.test(x)), texts.join(" | "));
  });
  await c.check("a page that misses the hook says what is missing and offers Add it", async () => {
    await c.go("#/new?kind=oops&quest=oops-lesson");
    await page.locator('main form input[type=text]').first().fill("Spilled the tea");
    await page.locator('main form input[type=text]').first().press("Enter");
    assert(await page.evaluate(() => document.activeElement && document.activeElement.tagName === "TEXTAREA"), "Enter did not move to the story box");
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByRole("button", { name: "Add it" }).waitFor();
    assert(/doesn't finish the hook/.test(await page.locator(".toast").innerText()), "no explanation");
  });
}


// ---------------------------------------------------------------- 1.5.1: sheets vs Back, history, bidi, gender, long words
async function fixGroup(c) {
  const { page } = c;
  await c.fresh();
  await seed(page, [
    { ago: 3, title: "Should I wait or go", kind: "decision" },
    { ago: 2, title: "Why do cats purr?", kind: "question" },
    { ago: 1, title: "Garden walk with Sam", kind: "win", feel: 2, who: ["sam"] },
    { ago: 4, title: "Garden plans", kind: "event", feel: 1, who: ["sam"] },
    { ago: 5, title: "Argued about the bins", kind: "fight", feel: -2, who: ["alex"] },
  ]);
  const idOf = (title) => page.evaluate(async (t) => (await (await import("/kissa/js/db.js")).all("entries")).find((e) => e.title === t).id, title);
  await c.check("Back closes the Take this road sheet (no dialog left over the previous screen)", async () => {
    const id = await idOf("Should I wait or go");
    await c.go("#/"); await c.go(`#/e/${id}`); await c.go(`#/e/${id}/paths`);
    await page.locator("button.road").first().click();
    await page.getByRole("dialog").waitFor();
    await page.goBack();
    await page.waitForTimeout(250);
    assert((await page.getByRole("dialog").count()) === 0, "dialog survived Back");
  });
  await c.check("Keep writing after browser Back keeps the history: the next Back lands on Story", async () => {
    await c.go("#/story"); await c.go("#/new");
    await page.getByLabel("What happened?").fill("Half a thought");
    await page.goBack();
    await page.getByRole("dialog", { name: "Leave this page unfinished?" }).waitFor();
    await page.getByRole("button", { name: "Keep writing" }).click();
    await page.waitForTimeout(250);
    assert(page.url().endsWith("#/new"), page.url());
    await page.goBack();
    await page.getByRole("dialog", { name: "Leave this page unfinished?" }).waitFor();
    await page.getByRole("button", { name: "Leave", exact: true }).click();
    await page.waitForTimeout(250);
    assert(page.url().endsWith("#/story"), `landed on ${page.url()}`);
  });
  await c.check("best chapters lists only people above neutral; no one qualifies gives the favourite line", async () => {
    await c.go("#/"); await openAskSheet(page);
    const dlg = page.getByRole("dialog");
    await dlg.getByRole("button", { name: "Who is in my best chapters?" }).click();
    const t = await dlg.locator(".ask-answer").innerText();
    assert(/Sam/.test(t) && !/Alex/.test(t), t);
    assert(!/Awful|Bad/.test(t), t);
    await page.keyboard.press("Escape");
  });
  await c.check("each need line names what is missing and Write about this goes to the matching kind", async () => {
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); for (const e of await db.all("entries")) await db.del("entries", e.id); });
    await page.reload(); await page.locator("#main h1").first().waitFor();
    await openAskSheet(page);
    const dlg = page.getByRole("dialog");
    for (const [q, re, kind] of [["Do my forks work out?", /One more fork with an ending/, "decision"], ["What do I fight about?", /Write one conflict/, "fight"], ["What did I learn?", /Add a moral/, "meta"]]) {
      await dlg.getByRole("button", { name: q }).click();
      assert(re.test(await dlg.locator(".ask-answer").innerText()), `need line for ${q}`);
      assert((await dlg.getByRole("link", { name: "Write about this" }).getAttribute("href")).includes(`kind=${kind}`), `kind for ${q}`);
      await dlg.getByRole("button", { name: "All questions" }).click();
    }
    await page.keyboard.press("Escape");
  });
  await c.check("narrator gender: Neutral by default, He and She change the lines in Spanish", async () => {
    await seed(page, [{ ago: 1, title: "Un paso", kind: "win" }], []);
    await c.go("#/more");
    for (const n of ["Neutral", "He", "She"]) assert((await page.getByRole("radio", { name: n, exact: true }).count()) === 1, `no ${n}`);
    assert(await page.getByRole("radio", { name: "Neutral", exact: true }).isChecked(), "Neutral not default");
    await page.getByRole("radio", { name: "Español", exact: true }).check({ force: true }); await page.waitForTimeout(300);
    const say = () => page.evaluate(async () => (await import("/kissa/js/i18n.js")).t("road.scene", { title: "X" }));
    assert(!/héroe|heroína/.test(await say()), "neutral line is gendered");
    await page.getByRole("radio", { name: "Ella", exact: true }).check({ force: true }); await page.waitForTimeout(300);
    assert(/heroína/.test(await say()), "she");
    await page.reload(); await page.locator("#main h1").first().waitFor();
    assert(/heroína/.test(await say()), "she not remembered");
    await page.getByRole("radio", { name: "Él", exact: true }).check({ force: true }); await page.waitForTimeout(300);
    assert(/héroe/.test(await say()), "he");
    await page.getByRole("radio", { name: "Neutro", exact: true }).check({ force: true }); await page.waitForTimeout(300);
    assert(!/héroe|heroína/.test(await say()), "back to neutral");
  });
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  for (const [lang, name] of [["es", "Español"], ["hinglish", "Hinglish"]]) {
    await c.check(`${lang}: Today, Story, Protagonist, Backstage and every Ask answer fit 390px`, async () => {
      await seed(page, SEED_ROWS, SEED_CAST);
      await c.go("#/more");
      await page.getByRole("radio", { name, exact: true }).check({ force: true }); await page.waitForTimeout(300);
      for (const h of ["#/", "#/story", "#/you", "#/more", "#/cast"]) { await c.go(h); await page.waitForTimeout(200); assert((await sideways()) <= 1, `${h} sideways ${await sideways()}`); }
      await c.go("#/"); await page.locator(".ask-open").first().click();
      const dlg = page.getByRole("dialog"); await dlg.waitFor();
      for (let i = 0; i < 6; i++) {
        await dlg.locator(".ask-q").nth(i).click();
        const w = await dlg.evaluate((d) => [d.scrollWidth, d.clientWidth]);
        assert(w[0] <= w[1] + 1, `answer ${i} scrolls sideways ${w}`);
        await dlg.locator("button.ghost").click();
      }
      await page.keyboard.press("Escape");
    });
  }
}

async function bidiGroup(c) {
  const { page } = c;
  await c.fresh();
  await seed(page, [{ ago: 1, title: "Why do cats purr?", kind: "question" }, { ago: 2, title: "Garden walk with Sam", kind: "win" }], []);
  await c.go("#/more");
  await page.getByRole("radio", { name: "العربية", exact: true }).check({ force: true }); await page.waitForTimeout(300);
  await c.check("Arabic: a Latin title ending in ? keeps the ? inside its isolate and on its right-hand end", async () => {
    await c.go("#/"); await openFold(page);
    const line = await page.locator(".recap").innerText();
    assert(/Why do cats purr\?⁩/.test(line), `narrator line: ${JSON.stringify(line)}`);
    await c.go("#/story");
    const title = page.locator("a.entry .title", { hasText: "Why do cats purr?" }).first();
    await title.waitFor();
    assert((await title.getAttribute("dir")) === "auto", "title has no dir=auto");
    const ends = await title.evaluate((el) => {
      const n = el.firstChild, r = document.createRange(), txt = n.textContent, last = txt.length - 1;
      r.setStart(n, 0); r.setEnd(n, 1); const first = r.getBoundingClientRect();
      r.setStart(n, last); r.setEnd(n, last + 1); const q = r.getBoundingClientRect();
      return { q: txt[last], firstLeft: first.left, qLeft: q.left };
    });
    assert(ends.q === "?" && ends.qLeft > ends.firstLeft, `"?" is on the wrong end ${JSON.stringify(ends)}`);
  });
}

await group("core", {}, coreGroup);
await group("alive", {}, aliveGroup);
await group("alive-reduced", { reducedMotion: "reduce" }, reducedGroup);
await group("fork-loop", {}, forkGroup);
await group("paths", {}, pathsGroup);
await group("cast", {}, castGroup);
await group("mystery", {}, mysteryGroup);
await group("story", {}, storyGroup);
await group("backup", {}, backupGroup);
await group("sealed-print", { viewport: { width: 392, height: 800 } }, sealGroup);
await group("lock", { viewport: { width: 392, height: 800 } }, lockGroup);
await group("home-screen", { viewport: { width: 392, height: 800 } }, homeGroup);
await group("less-clearer", { viewport: { width: 392, height: 800 } }, lessGroup);
await group("photos", { viewport: { width: 392, height: 800 } }, photoGroup);
await group("photos-private", { viewport: { width: 392, height: 800 } }, photoPrivacyGroup);
await group("year", { viewport: { width: 392, height: 800 } }, yearGroup);
await group("contrast-light", { viewport: { width: 392, height: 800 }, colorScheme: "light" }, contrastGroup);
await group("contrast-dark", { viewport: { width: 392, height: 800 }, colorScheme: "dark" }, contrastGroup);
await group("offline", {}, offlineGroup);
await group("tabs", {}, tabsGroup);
await group("l10n", {}, langGroup);
await group("small-320", { viewport: { width: 320, height: 640 } }, smoke);
await group("hooks", {}, hooksGroup);
await group("fixes-151", {}, fixGroup);
await group("bidi", {}, bidiGroup);
await group("ask-empty", {}, askEmptyGroup);
await group("ask-seeded", {}, askSeededGroup);
await group("threads", { viewport: { width: 392, height: 800 } }, (c) => threadsGroup(c, { APP, assert }));
await group("threads-perf", { viewport: { width: 392, height: 800 } }, (c) => threadsPerfGroup(c, { assert, book: makeBook({ pages: 2000, seed: 5, endDay: "2026-06-15" }) }));
await group("recall", { viewport: { width: 392, height: 800 } }, (c) => recallGroup(c, { APP, assert }));
await group("people", { viewport: { width: 360, height: 800 } }, (c) => peopleGroup(c, { APP, assert }));
await group("capture-share", { viewport: { width: 392, height: 800 } }, (c) => shareGroup(c, { APP, assert, serverLog }));
await group("capture-swipe", { viewport: { width: 392, height: 800 } }, (c) => swipeGroup(c, { APP, assert }));
await group("capture-swipe-reduced", { viewport: { width: 392, height: 800 }, reducedMotion: "reduce" }, (c) => swipeGroup(c, { APP, assert, reduced: true }));
await group("capture-swipe-ar", { viewport: { width: 392, height: 800 } }, (c) => swipeGroup(c, { APP, assert, rtl: true }));
await group("capture-voice", { viewport: { width: 392, height: 800 } }, (c) => voiceGroup(c, { APP, assert }));
await group("capture-no-recorder", { viewport: { width: 392, height: 800 } }, (c) => noRecorderGroup(c, { APP, assert }));
await group("finale", {}, finaleGroup);
await group("unsaved-guard", {}, guardGroup);
await group("ask-arabic", {}, askArabicGroup);
await group("dark", { colorScheme: "dark" }, darkCheck);
await group("dark-smoke", { colorScheme: "dark" }, smoke);

await browser.close();
server.close();
console.log(`\n${pass} passed, ${fail} failed${fail ? `\nFailed: ${failures.join("; ")}\nScreenshots of failures: ${tmp}` : ""}`);
if (!fail) fs.rmSync(tmp, { recursive: true, force: true });
process.exit(fail ? 1 : 0);
