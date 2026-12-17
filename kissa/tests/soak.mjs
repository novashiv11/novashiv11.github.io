// Soak lab: a year of life on a mocked clock, driven through the real UI. Seeded, so a failure replays with the same --seed.
//   node kissa/tests/soak.mjs [--days 365] [--seed 1] [--audit-every 30]
// Per day: 0-4 pages by quick capture, forms, forks + Paths, reviews, answers, cast, plot hooks; now and then a language/theme switch.
// A PIN lock is on for a month. Every 30 days every screen is scanned (leaked text, sideways scroll, Today <= 3 blocks, errors) and
// timed (Today < 150 ms, Story < 300 ms once the book has 1000+ pages). The book is topped up to 1000+ pages at the half way point.
import { serve, launch, openPage, boot, quick, settle, go, rng, makeBook, setSetting, leaks, sideways, HOSTILE, optNum, opt, reporter, fmtMs, assert } from "./lab.mjs";

const DAYS = optNum("days", 365), SEED = optNum("seed", 1), AUDIT_EVERY = optNum("audit-every", 30);
const START = "2026-01-01", PIN = "135790";
const R = reporter(`soak(${DAYS}d, seed ${SEED})`);
const rand = rng(SEED);
const dayStr = (i) => { const d = new Date(`${START}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); };
const srv = await serve();
const browser = await launch();
const { context, page, issues } = await openPage(browser, srv.origin, { day: START, seed: SEED, viewport: { width: 392, height: 800 } });
const trail = []; // last actions, printed on failure
const note = (s) => { trail.push(s); if (trail.length > 30) trail.shift(); };
let locked = false, lockFrom = -1, lockTo = -1, filled = false, failures = 0;
if (DAYS >= 40) { lockFrom = Math.floor(DAYS * 0.4); lockTo = lockFrom + 30; }
const fillAt = Math.floor(DAYS / 2);

const THINGS = ["the bike", "the garden", "a new phone", "the flat", "pottery", "the night shift", "a trip", "the spare room", "a language course"];
const VERBS = ["Fixed", "Planned", "Argued about", "Finally finished", "Worried about", "Bought", "Sold", "Cleaned", "Talked about"];
const title = () => (rand.chance(0.08) ? rand.pick(HOSTILE).slice(0, 140) : `${rand.pick(VERBS)} ${rand.pick(THINGS)} ${rand.int(1000)}`);
const forkTitle = () => `Should I ${rand.pick(["sell", "keep", "fix", "buy"])} ${rand.pick(THINGS)} or ${rand.pick(["wait", "ask", "skip it"])}? ${rand.int(1000)}`;
const questionTitle = () => `Why does ${rand.pick(THINGS)} ${rand.pick(["matter", "take so long", "feel different"])} ${rand.int(1000)}?`;

const confirmTop = async () => { await page.locator("dialog[open] .actions .btn:not(.ghost)").first().click(); await page.waitForTimeout(250); };
const unlockIfNeeded = async () => {
  if (await page.locator(".lock-screen").count()) {
    note("unlock"); await page.locator("#lock-pin").fill(PIN); await page.locator(".lock-form button[type=submit]").click();
    await page.locator(".lock-screen").waitFor({ state: "detached", timeout: 15000 });
  }
};
const loadDay = async (i, hash = "#/") => {
  if (page.url() === "about:blank") await page.goto(srv.app);
  await page.evaluate((d) => localStorage.setItem("__labDay", d), dayStr(i));
  await page.goto(srv.app + hash); await page.reload();
  await page.locator("#main").waitFor(); await page.waitForTimeout(150);
  await unlockIfNeeded(); await settle(page);
  const sk = page.locator(".tour .skip"); if (await sk.count()) await sk.click();
};
const dbq = (fn, arg) => page.evaluate(`(async () => { const db = await import("/kissa/js/db.js"); const M = await import("/kissa/js/model.js"); return (${fn.toString()})(db, M, ${JSON.stringify(arg ?? null)}); })()`);

// ---- actions
async function actQuick() { const t = rand.chance(0.15) ? questionTitle() : rand.chance(0.12) ? forkTitle() : title(); note(`quick "${t.slice(0, 40)}"`); await go(page, "#/"); await quick(page, t); }
async function actForm() {
  const kind = rand.pick(["event", "win", "setback", "oops", "thought", "curiosity", "note", "change", "fight", "pattern"]);
  note(`form ${kind}`); await go(page, `#/new?kind=${kind}`);
  await page.locator("main input[type=text]").first().fill(title());
  if (rand.chance(0.5)) { await page.evaluate(() => { const d = document.querySelector("details.more"); if (d) d.open = true; }); const f = page.locator('input[name=feel]'); if (await f.count()) await f.nth(rand.int(5) + 1).evaluate((e) => e.click()); const ta = page.locator("main textarea").first(); if (await ta.count()) await ta.fill("Some words about it."); }
  await page.locator("main button[type=submit]").click(); await page.waitForTimeout(350); await settle(page);
}
async function actFork() {
  const t = forkTitle(); note(`fork+paths "${t.slice(0, 30)}"`); await go(page, "#/"); await quick(page, t);
  const id = await dbq((db, M, t) => db.all("entries").then((a) => (a.find((e) => e.title === t) || {}).id), t);
  assert(id, "fork was not saved");
  await go(page, `#/e/${id}/paths`); await page.locator("button.road[data-state=open]").first().waitFor();
  await page.locator("button.road[data-state=open]").nth(rand.int(2)).click(); await confirmTop(); await page.waitForTimeout(300); await settle(page);
  const chosen = await dbq((db, M, id) => db.get("entries", id).then((e) => e.paths && e.paths.chosenId), id);
  assert(chosen, "road was not chosen");
}
async function actReview() {
  const id = await dbq((db, M) => db.all("entries").then((a) => (a.filter((e) => e.kind === "decision" && !e.review).map((e) => e.id)[0])));
  if (!id) return actQuick();
  note(`review ${id.slice(0, 6)}`); await go(page, `#/e/${id}/review`); await page.locator("#moral").fill("Slow is fine."); await page.locator("main button[type=submit]").click(); await page.waitForTimeout(350); await settle(page);
}
async function actAnswer() {
  const id = await dbq((db) => db.all("entries").then((a) => (a.filter((e) => e.kind === "question" && !e.answer).map((e) => e.id)[0])));
  if (!id) return actQuick();
  note(`answer ${id.slice(0, 6)}`); await go(page, `#/e/${id}/answer`); await page.locator("main textarea").fill("Probably because of the weather."); await page.locator("main button[type=submit]").click(); await page.waitForTimeout(350); await settle(page);
}
async function actCast() { note("cast"); await go(page, "#/cast/new"); await page.locator("main input[type=text]").first().fill(`${rand.pick(["Sam", "Ada", "Mo", "Jun", "Rae", "Kit"])} ${rand.int(100)}`); await page.locator("main button[type=submit]").click(); await page.waitForTimeout(350); await settle(page); }
async function actHook() {
  note("plot hook"); await go(page, "#/"); await page.waitForTimeout(250);
  const t = page.locator("#hooks-toggle"); if (!(await t.count())) return actQuick();
  if ((await t.getAttribute("aria-expanded")) === "false") await t.click();
  const q = page.locator(".quests a.quest[data-done=false]").first(); if (!(await q.count())) return;
  await q.click(); await page.waitForTimeout(400);
  const url = page.url(), main = page.locator("main");
  if (/\/review/.test(url)) { await main.locator("#moral").fill("A lesson"); await main.locator("button[type=submit]").click(); }
  else if (/\/answer/.test(url)) { await main.locator("textarea").fill("An answer"); await main.locator("button[type=submit]").click(); }
  else if (/\/edit/.test(url)) { await main.locator("button[type=submit]").click(); }
  else if (/#\/new/.test(url)) {
    await main.locator("input[type=text]").first().fill(`Hook page ${rand.int(1000)}`);
    const cb = main.locator(".hook-need .chip input[type=checkbox]"); if (await cb.count()) await cb.first().evaluate((e) => e.click());
    if (/oops-lesson/.test(url)) await main.locator("textarea").first().fill("lesson");
    if (/pros-cons/.test(url)) { const pc = main.locator(".proscons"); await pc.locator(".pros input").fill("a"); await pc.locator(".pros button").click(); await pc.locator(".cons input").fill("b"); await pc.locator(".cons button").click(); }
    if (/quest=feel/.test(url)) await main.locator("input[name=feel][value='2']").evaluate((e) => e.click());
    await main.locator("button[type=submit]").click();
  }
  await page.waitForTimeout(400); await settle(page);
}
// 2.3: jot a loose note through Today, and now and then sort the pile (discard, or file as a page)
async function actLoose() {
  await go(page, "#/"); await settle(page);
  if (!(await page.locator("#jot-link").count())) return actQuick();
  note("loose note"); await page.locator("#jot-link").dispatchEvent("click");
  const d = page.locator("dialog[open]"); await d.locator("#jot-text").fill(title()); await d.locator("#jot-save").click(); await page.waitForTimeout(300);
  if (rand.chance(0.5)) {
    await go(page, "#/inbox"); const c = page.locator("article.loose").first();
    if (await c.count()) {
      if (rand.chance(0.5)) { note("loose discard"); await c.locator(".loose-actions .danger").dispatchEvent("click"); }
      else { note("loose file"); await c.locator(".loose-actions button").first().dispatchEvent("click"); await page.locator("dialog[open] #loose-file-ok").click(); }
      await page.waitForTimeout(350); await settle(page);
    }
  }
}
const ACTIONS = [[actLoose, 4], [actQuick, 50], [actForm, 18], [actFork, 6], [actReview, 8], [actAnswer, 6], [actCast, 5], [actHook, 7], [actRecall, 6]];
const pickAction = () => { let x = rand() * ACTIONS.reduce((s, a) => s + a[1], 0); for (const [f, w] of ACTIONS) { x -= w; if (x <= 0) return f; } return actQuick; };

// 2.2: answer the one "Still true?" card, or else turn a lesson into a rule, or write one by hand
async function actRecall() {
  await go(page, "#/"); await settle(page);
  const card = page.locator(".recall-card");
  if (await card.count()) {
    const ids = ["#recall-yes", "#recall-yes", "#recall-unsure", "#recall-skip", "#recall-changed"], pick = ids[Math.floor(rand() * ids.length)];
    note(`recall ${pick.slice(8)}`); await card.locator(pick).dispatchEvent("click"); await page.waitForTimeout(300);
    const sheet = page.locator("dialog[open]");
    if (await sheet.count()) { await sheet.getByRole("button", { name: "Just retire it" }).click().catch(() => {}); await page.waitForTimeout(300); }
    else if (pick === "#recall-changed" && /#\/new/.test(page.url())) await go(page, "#/");
    return;
  }
  const id = await dbq((db) => Promise.all([db.all("entries"), db.all("rules")]).then(([a, rs]) => (a.filter((e) => e.review && e.review.lesson && !rs.some((r) => r.sources.some((s) => s.id === e.id && s.field === "lesson"))).map((e) => e.id)[0])));
  if (id) { note(`promote ${id.slice(0, 6)}`); await go(page, `#/e/${id}`); await page.getByRole("button", { name: "Make it a rule" }).first().dispatchEvent("click"); await page.waitForTimeout(350); return; }
  note("rule by hand"); await go(page, "#/rules"); await page.locator("#rule-add").dispatchEvent("click");
  const d = page.locator("dialog[open]"); await d.locator("#rule-text").fill(`Soak rule ${Math.floor(rand() * 1e6)}`); await d.getByRole("button", { name: "Save" }).click(); await page.waitForTimeout(300);
}

async function setLock(on) {
  note(`lock ${on ? "on" : "off"}`); await go(page, "#/more"); await page.locator("#privacy").waitFor(); await page.locator("#privacy").scrollIntoViewIfNeeded();
  if (on) {
    await page.locator("#priv-pin").dispatchEvent("click"); const d = page.locator("dialog[open]");
    await d.locator("#pin1").fill(PIN); await d.locator("#pin2").fill(PIN); await d.locator("button[type=submit]").click();
    await page.locator("#privacy .priv-status", { hasText: /./ }).waitFor(); await page.waitForTimeout(500);
  } else {
    await page.locator("#privacy .priv-row .btn.ghost.sm").last().dispatchEvent("click"); await page.locator("dialog[open]").waitFor(); await confirmTop(); await page.waitForTimeout(400);
  }
  locked = on;
}

// ---- audit
const perf = { today: [], story: [], idb: 0, pages: 0 };
async function audit(i) {
  const label = `day ${i + 1} (${dayStr(i)})`;
  const bad = [];
  const pages = await dbq((db) => db.all("entries").then((a) => a.length)); perf.pages = pages;
  const routes = ["#/", "#/story", "#/cast", "#/map", "#/you", "#/more", "#/rules", "#/calibration", "#/new", "#/new?kind=decision", "#/new?kind=belief", "#/inbox"];
  const ids = await dbq((db) => db.all("entries").then((a) => a.slice(-3).map((e) => e.id)));
  const casts = await dbq((db) => db.all("cast").then((a) => a.slice(0, 1).map((c) => c.id)));
  for (const id of ids) routes.push(`#/e/${id}`, `#/e/${id}/edit`);
  for (const id of casts) routes.push(`#/cast/${id}`);
  routes.push("#/cast/soak-bd");
  for (const r of routes) {
    await go(page, r); await page.waitForTimeout(250); await settle(page);
    const l = await leaks(page), s = await sideways(page);
    if (l.length) bad.push(`${r}: leaked "${l[0]}"`); if (s) bad.push(`${r}: ${s}`);
    if (r === "#/") {
      const blocks = await page.evaluate(() => { const below = document.querySelector("main .stack > .stack"); return below ? [...below.children].filter((c) => c.matches("section.card, .card") && !c.matches(".home-card-host")).length : 0; });
      if (blocks > 3) bad.push(`Today shows ${blocks} blocks`);
      const cards = await page.locator(".recall-card").count(); if (cards > 1) bad.push(`Today shows ${cards} resurfacing cards`);
      const day = await dbq((db) => db.getSetting("recallDay", null)); if (cards && day === dayStr(i)) bad.push("a card shows after today's card was answered");
    }
  }
  const rs = await dbq((db, M) => Promise.all([db.all("rules"), db.all("entries")]).then(([r, e]) => { const ids = new Set(e.map((x) => x.id)); return r.filter((x) => x.status === "active" ? !(x.recall && /^\d{4}-\d\d-\d\d$/.test(x.recall.due) && x.recall.box >= 0 && x.recall.box <= 5) : x.status !== "retired" || x.recall || x.sources.some((s) => !ids.has(s.id))).map((x) => x.id); }));
  if (rs.length) bad.push(`rules with a broken schedule or source: ${rs.slice(0, 3)}`);
  if (issues.length) bad.push(issues.splice(0)[0]);
  const t = await dbq(async (db, M) => {
    const T = await import("/kissa/js/views/today.js"), S = await import("/kissa/js/views/story.js");
    const time = async (f) => { const xs = []; for (let k = 0; k < 3; k++) { const t0 = performance.now(); await f(); xs.push(performance.now() - t0); } return xs.sort((a, b) => a - b)[1]; };
    return { today: await time(() => T.default({ query: new URLSearchParams() })), story: await time(() => S.default({ params: {}, query: new URLSearchParams() })) };
  });
  perf.today.push(Math.round(t.today)); perf.story.push(Math.round(t.story));
  const est = await page.evaluate(() => navigator.storage.estimate().then((e) => e.usage || 0).catch(() => 0)); perf.idb = est;
  if (t.today > 150) bad.push(`Today took ${Math.round(t.today)} ms (budget 150) with ${pages} pages`);
  if (t.story > 300 && pages >= 1000) bad.push(`Story took ${Math.round(t.story)} ms (budget 300) with ${pages} pages`);
  if (bad.length) R.bad(`audit ${label}`, bad.slice(0, 3).join(" | ")); else R.ok(`audit ${label}: ${routes.length} screens clean; ${pages} pages; Today ${Math.round(t.today)} ms, Story ${Math.round(t.story)} ms; storage ${(est / 1024).toFixed(0)} KB`);
}

// ---- the year
await loadDay(0);
// 2.4: a character with a birthday on 15 Feb (with a year) and a 29 Feb day (kept on 28 Feb in 2026): the Today line must show on exactly those days
await dbq((db) => db.put("cast", { id: "soak-bd", name: "Soak Birthday", type: "person", remember: ["Soak gift idea"], days: [{ kind: "birthday", m: 2, d: 15, y: 1990 }, { kind: "day", label: "Leap day", m: 2, d: 29 }] }));
const birthdayLine = async (i) => {
  const want = ["02-15", "02-28"].includes(dayStr(i).slice(5)), has = (await page.locator("#people-today").count()) > 0;
  if (want !== has) throw new Error(`Today ${has ? "shows" : "misses"} the people line on ${dayStr(i)}`);
  if (has && !/Soak Birthday/.test(await page.locator("#people-today").innerText())) throw new Error("people line has the wrong text");
};
const t0 = Date.now();
let pagesWritten = 0;
for (let i = 0; i < DAYS; i++) {
  try {
    await loadDay(i);
    if (rand.chance(1 / 14)) { const lang = rand.pick(["en", "hi", "hinglish", "es", "ar", "en"]); note(`lang ${lang}`); await setSetting(page, "lang", lang); await page.reload(); await page.locator("#main").waitFor(); await unlockIfNeeded(); await settle(page); }
    if (rand.chance(1 / 12)) { const th = rand.pick(["system", "light", "dark"]); note(`theme ${th}`); await setSetting(page, "theme", th); await page.emulateMedia({ colorScheme: rand.pick(["light", "dark"]) }); await page.reload(); await page.locator("#main").waitFor(); await unlockIfNeeded(); }
    if (!locked && DAYS > 46) await birthdayLine(i);
    if (i === lockFrom && !locked) await setLock(true);
    if (i === lockTo && locked) { await setLock(false); }
    if (i === fillAt && !filled) {
      const have = await dbq((db) => db.all("entries").then((a) => a.length));
      const need = Math.max(0, 1050 - have);
      if (need) { const b = makeBook({ pages: need, seed: SEED + 1, endDay: dayStr(i) }); b.entries.forEach((e) => { e.id = `fill-${e.id}`; }); b.cast = []; b.settings = []; await page.evaluate(async (b) => { const db = await import("/kissa/js/db.js"); await db.importBackup(b, { mode: "merge" }); }, b); await page.reload(); await page.locator("#main").waitFor(); await unlockIfNeeded(); note(`topped up with ${need} pages`); }
      filled = true;
    }
    const w = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4];
    const n = rand.pick(w);
    for (let k = 0; k < n; k++) { await pickAction()(); pagesWritten++; if (issues.length) throw new Error(issues.splice(0)[0]); }
    if (i % AUDIT_EVERY === AUDIT_EVERY - 1 || i === DAYS - 1 || i === fillAt) await audit(i);
    if (i % 30 === 0) console.log(`  … day ${i + 1}/${DAYS} (${fmtMs(Date.now() - t0)})`);
  } catch (e) {
    failures++; R.bad(`day ${i + 1} (${dayStr(i)})`, e.message); console.log(`    replay: --seed ${SEED} --days ${i + 1}\n    last actions: ${trail.join(" > ")}`);
    issues.length = 0;
    if (failures >= 5) { console.log("stopping after 5 failures"); break; }
    try { await page.goto(srv.app); } catch {}
  }
}
// the whole year is still there and consistent
try {
  await loadDay(DAYS - 1);
  const s = await dbq((db, M) => Promise.all([db.all("entries"), db.all("cast")]).then(([e, c]) => ({ e: e.length, c: c.length, bad: e.filter((x) => !M.validDate(x.date) || !x.title || x.title.length > 140).length, dup: e.length - new Set(e.map((x) => x.id)).size })));
  assert(s.bad === 0 && s.dup === 0, `${s.bad} bad rows, ${s.dup} duplicate ids`);
  R.ok(`the book is consistent: ${s.e} pages, ${s.c} characters, none invalid (${pagesWritten} written through the UI)`);
  R.ok(`perf: Today ${Math.min(...perf.today)}-${Math.max(...perf.today)} ms, Story ${Math.min(...perf.story)}-${Math.max(...perf.story)} ms, storage ${(perf.idb / 1024).toFixed(0)} KB at ${perf.pages} pages`);
} catch (e) { R.bad("final consistency", e.message); }
await context.close(); await browser.close(); await srv.close();
process.exit(R.done());
