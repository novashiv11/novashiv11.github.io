// Plot hooks: for a run of days, do the obvious thing for every undone hook and assert it ticks.
// Run: node kissa/tests/hooks.mjs [--days 2026-12-08,2026-12-09,...]
import { serve, launch, openPage, boot, quick, settle, opt, reporter } from "./lab.mjs";

const DAYS = opt("days", "2026-12-08,2026-12-10,2026-12-12,2026-12-14,2027-02-03").split(",");
const R = reporter("hooks");
const srv = await serve();
const browser = await launch();
for (const day of DAYS) {
  const { context, page } = await openPage(browser, srv.origin, { day, seed: 5, viewport: { width: 392, height: 800 } });
  const ex = async () => { const t = page.locator("#hooks-toggle"); if (await t.count() && (await t.getAttribute("aria-expanded")) === "false") await t.click(); };
  await boot(page, srv.app);
  await page.evaluate(async () => {
    const db = await import("/kissa/js/db.js"), M = await import("/kissa/js/model.js");
    const sam = await db.put("cast", { name: "Sam", type: "person" }); await db.put("cast", { name: "Chess", type: "interest" });
    const old = "2026-01-01T10:00:00.000Z", d = M.today(), back = (n) => M.addDays(d, -n);
    await db.put("entries", { title: "Why is the sky green", kind: "question", date: back(40), createdAt: old });
    await db.put("entries", { title: "Argued", kind: "fight", date: back(39), castIds: [sam.id], createdAt: old, fight: { about: "x", resolved: false } });
    await db.put("entries", { title: "Wait or go", kind: "decision", date: back(70), createdAt: old });
  });
  await page.reload(); await page.waitForTimeout(400);
  await quick(page, "Seed page"); await page.goto(srv.app + "#/"); await page.waitForTimeout(400);
  await ex();
  const hooks = await page.$$eval(".quests .quest", (els) => els.map((a) => ({ text: a.textContent.trim().slice(0, 40), done: a.dataset.done })));
  if (!hooks.length) R.bad(`${day} hooks listed`, "no hooks on Today");
  for (let i = 0; i < hooks.length; i++) {
    const name = `${day} hook ${i}: ${hooks[i].text}`;
    try {
      await page.goto(srv.app + "#/"); await page.waitForTimeout(400); await settle(page); await ex();
      const q = page.locator(".quests .quest").nth(i);
      if ((await q.getAttribute("data-done")) === "true") { R.ok(`${name} (already done)`); continue; }
      await q.click(); await page.waitForTimeout(500);
      const url = page.url(), qid = (url.match(/quest=([\w-]+)/) || [])[1], main = page.locator("main");
      if (/\/review/.test(url)) { await main.locator("#moral").fill("A lesson"); await main.locator("button[type=submit]").click(); }
      else if (/\/answer/.test(url)) { await main.locator("textarea").fill("An answer"); await main.locator("button[type=submit]").click(); }
      else if (/\/edit/.test(url)) { const cb = main.getByRole("checkbox", { name: /Resolved/ }); if (await cb.count()) await cb.check(); await main.locator("button[type=submit]").click(); }
      else if (/#\/new/.test(url)) {
        await main.locator("input[type=text]").first().fill(`Test hook page ${i}`);
        if (qid === "oops-lesson") await main.locator("textarea").first().fill("lesson");
        if (qid === "cast-page" || qid === "interest-find") await main.locator(".chip input[type=checkbox]").first().check({ force: true });
        if (qid === "pros-cons") { const pc = main.locator(".proscons"); await pc.locator(".pros input").fill("a"); await pc.locator(".pros button").click(); await pc.locator(".cons input").fill("b"); await pc.locator(".cons button").click(); }
        if (qid === "feel") await main.locator('input[name=feel][value="2"]').check({ force: true });
        await main.locator("button[type=submit]").click();
      } else throw new Error(`hook leads nowhere useful: ${url}`);
      await page.waitForTimeout(700); await settle(page);
      await page.goto(srv.app + "#/"); await page.waitForTimeout(500); await settle(page); await ex();
      const after = await page.locator(".quests .quest").nth(i).getAttribute("data-done");
      if (after !== "true") throw new Error(`did the obvious thing at ${url.split("#")[1]} but it did not tick`);
      if (page.issues.length) throw new Error(page.issues[0]);
      R.ok(name);
    } catch (e) { R.bad(name, e.message); page.issues.length = 0; }
  }
  await context.close();
}
await browser.close(); await srv.close();
process.exit(R.done());
