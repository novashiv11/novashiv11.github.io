// RoadTheory IE demo: every tour step (across pages) finds its feature, and real progress is never touched.
// Run: node demo-kit/test-roadtheory.mjs
import { chromium, serve, reporter, assert } from "../kissa/tests/lab.mjs";

const R = reporter("roadtheory demo");
const srv = await serve(), APP = `${srv.origin}/biketheory-ie/`, browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const REAL = JSON.stringify({ v: 1, attempts: {}, mocks: [], deck: {}, xp: 50, days: {}, bestRun: 2, updatedAt: 1 });

await page.goto(APP); await page.evaluate((p) => localStorage.setItem("bt-progress-v1", p), REAL);
await R.check("?demo shows seeded progress and starts the tour", async () => {
  await page.goto(APP + "?demo"); await page.waitForSelector(".demo-tip h3", { timeout: 15000 });
  assert(await page.isVisible("text=4280 XP"), "demo XP not shown");
});
await R.check("every tour step spotlights its feature", async () => {
  const n = await page.evaluate(() => DEMO.steps.length);
  for (let i = 0; i < n; i++) {
    await page.waitForFunction((i) => (document.querySelector(".demo-tip .n") || {}).textContent?.includes(`${i + 1} of`), i, { timeout: 15000 });
    await page.waitForTimeout(400);
    assert(await page.evaluate(() => parseFloat(document.querySelector(".demo-ring").style.width) > 0), `step ${i + 1} has no target`);
    await page.click(".demo-tip .y");
  }
});
await R.check("Exit: real progress is untouched", async () => {
  await page.click("#demo-pill"); await page.click("#demo-pill [data-d=exit]"); await page.waitForTimeout(2000);
  assert(!(await page.$("#demo-pill")), "still in demo");
  assert((await page.evaluate(() => localStorage.getItem("bt-progress-v1"))) === REAL, "real progress changed");
});
await R.check("no page errors", async () => assert(!errs.length, errs.join(" | ")));
await browser.close(); await srv.close();
process.exit(R.done());
