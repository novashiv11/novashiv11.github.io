// Demo mode (?demo): a made-up book in its own "demo:<app>:kissa" database, every tour step finds its feature, a real book
// is never touched, and Exit goes back to it. Run: node kissa/tests/demo.mjs
import { chromium, serve, reporter, assert } from "./lab.mjs";

const R = reporter("demo");
const srv = await serve(), browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const rawDbs = () => page.evaluate(() => Object.getPrototypeOf(indexedDB).databases.call(indexedDB));

await R.check("a real book exists first", async () => {
  await page.goto(srv.app); await page.waitForSelector("#qc", { timeout: 15000 });
  await page.fill("#qc", "My real page"); await page.press("#qc", "Enter"); await page.waitForTimeout(800);
  assert((await rawDbs()).some((d) => d.name === "kissa"), "no real db");
});
await R.check("?demo seeds a separate book and starts the tour", async () => {
  await page.goto(srv.app + "?demo"); await page.waitForSelector(".demo-tip h3", { timeout: 15000 });
  const pre = await page.evaluate(() => DEMO.prefix);
  assert((await rawDbs()).some((d) => d.name === pre + "kissa"), "no demo db");
  assert(await page.isVisible(".loops"), "no cliffhangers on Today");
});
await R.check("every tour step spotlights its feature", async () => {
  const n = await page.evaluate(() => DEMO.steps.length);
  for (let i = 0; i < n; i++) {
    await page.waitForFunction((i) => (document.querySelector(".demo-tip .n") || {}).textContent?.includes(`${i + 1} of`), i, { timeout: 8000 });
    await page.waitForTimeout(300);
    assert(await page.evaluate(() => parseFloat(document.querySelector(".demo-ring").style.width) > 0), `step ${i + 1} has no target`);
    await page.click(".demo-tip .y");
  }
});
await R.check("Exit goes back to the real, untouched book", async () => {
  await page.click("#demo-pill"); await page.click("#demo-pill [data-d=exit]");
  await page.waitForSelector("#qc", { timeout: 15000 }); await page.waitForTimeout(800);
  assert(!(await page.$("#demo-pill")), "still in demo");
  const titles = await page.evaluate(async () => (await import("./js/db.js")).all("entries").then((l) => l.map((e) => e.title)));
  assert(titles.length === 1 && titles[0] === "My real page", `real book changed: ${titles.join(", ")}`);
});
await R.check("no page errors", async () => assert(!errs.length, errs.join(" | ")));
await browser.close(); await srv.close();
process.exit(R.done());
