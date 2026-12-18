// The self-playing tour, ported from tijori/tests/auto.cjs and ex.cjs.
const { test, expect } = require("@playwright/test");
const { APP, watchErrors, waitForStep } = require("./helpers");

test("tour plays through by itself, pauses on a tap, resumes on Space", async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto(APP + "?demo&speed=4");
  await page.waitForSelector(".demo-tip h3");
  const n = await page.evaluate(() => DEMO.steps.length);
  await page.waitForFunction((k) => ((document.querySelector(".demo-tip .n") || {}).textContent || "").includes(`${k} of ${k}`), n, { timeout: 60000 });
  await expect(page.locator(".demo-tip .q")).toHaveText("Replay");

  await page.click(".demo-tip .q");
  await waitForStep(page, 1);
  // A tap in the app (anywhere that is not the tour's own bubble or pill) pauses the tour.
  const pt = await page.evaluate(() => {
    for (const y of [0.5, 0.35, 0.65, 0.2, 0.8]) for (const x of [0.5, 0.1, 0.9]) {
      const px = Math.round(innerWidth * x), py = Math.round(innerHeight * y), el = document.elementFromPoint(px, py);
      if (el && !el.closest(".demo-tip,#demo-pill")) return { x: px, y: py };
    }
    return null;
  });
  expect(pt, "found a spot in the app to tap").not.toBeNull();
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(3500);
  expect(await page.textContent(".demo-tip .n")).toContain("1 of");
  await page.keyboard.press("Space");
  await waitForStep(page, 2, 8000);
  expect(errs, "no page errors").toEqual([]);
});

test("?step=6 jumps straight to Approve and &manual stays paused", async ({ page }) => {
  await page.goto(APP + "?demo&step=6&manual");
  await page.waitForSelector(".demo-tip h3");
  await page.waitForTimeout(800);
  expect(await page.textContent(".demo-tip .n")).toContain("6 of");
  expect(await page.textContent(".demo-tip h3")).toContain("Approve");
  await expect(page.locator(".detail")).toContainText("Approved");
  await page.waitForTimeout(5000);
  expect(await page.textContent(".demo-tip .n")).toContain("6 of");
});

test("scrolling lets the visitor explore; Resume carries on", async ({ page }) => {
  const errs = watchErrors(page);
  const state = () => page.evaluate(() => ({
    free: !!document.querySelector(".demo-ring.dt-free"),
    mini: !!document.querySelector(".demo-tip.dt-mini"),
    run: !!document.querySelector(".demo-tip .pb i.run"),
  }));
  await page.goto(APP + "?demo");
  await page.waitForSelector(".demo-tip .y");
  await page.waitForTimeout(600);
  let s = await state();
  expect(s.run && !s.free, "plays at start").toBe(true);

  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(300);
  s = await state();
  expect(s.free && s.mini && !s.run, "scroll switches to explore: page lit, small pill, paused").toBe(true);

  await page.waitForTimeout(6000);
  expect((await state()).free, "stays paused while exploring").toBe(true);

  await page.click(".demo-tip .r");
  await page.waitForTimeout(900);
  s = await state();
  expect(!s.free && !s.mini && s.run, "Resume plays again").toBe(true);
  expect(errs, "no page errors").toEqual([]);
});
