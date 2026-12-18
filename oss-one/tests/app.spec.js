// Core journeys, ported from the founder's ship gate (tijori/tests/oss.cjs).
const { test, expect } = require("@playwright/test");
const { APP, watchErrors, waitForStep } = require("./helpers");

test("demo tour: every step points at something real", async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto(APP + "?demo&manual");
  await page.waitForSelector(".demo-tip h3");
  const n = await page.evaluate(() => DEMO.steps.length);
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    await waitForStep(page, i + 1);
    await page.waitForTimeout(600);
    const title = await page.textContent(".demo-tip h3");
    const w = await page.evaluate(() => parseFloat(document.querySelector(".demo-ring").style.width));
    expect(w, `step ${i + 1} "${title}" has a target`).toBeGreaterThan(0);
    if (i < n - 1) await page.click(".demo-tip .y");
  }
  expect(errs, "no page or console errors").toEqual([]);
});

test("approve a form, store nothing, reload starts signed out", async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto(APP + "?demo&manual");
  await page.waitForSelector(".demo-tip h3");
  await page.evaluate(() => OSS.signIn("admin"));
  await page.waitForSelector(".kpis");
  await page.fill("#q", "forms waiting for approval");
  await page.press("#q", "Enter");
  await page.waitForSelector("tr[data-cf]");
  await page.click("tr[data-cf='JB-1038']");
  await page.click("[data-act=approve]");
  await expect(page.locator(".detail")).toContainText("Approved");

  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter((k) => k.includes("oss-one")), "nothing stored on the device").toEqual([]);

  await page.reload();
  await page.waitForSelector("#sso"); // signed out again
  expect(errs, "no page or console errors").toEqual([]);
});

test("estimate becomes a draft form, no sideways scroll", async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto(APP + "?demo&manual");
  await page.waitForSelector(".demo-tip h3");
  await page.evaluate(() => OSS.as("admin", "m-ecalc"));
  await page.waitForSelector("#e-cf");
  await page.click("#e-cf");
  await expect(page.locator(".detail")).toContainText("Draft");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  expect(overflow, "page does not scroll sideways").toBe(false);
  expect(errs, "no page or console errors").toEqual([]);
});

test("Exit leaves the demo: real app signed out, no demo data left", async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto(APP + "?demo"); // plain ?demo, as a visitor would open it
  await page.waitForSelector(".demo-tip h3");
  const pill = page.locator("#demo-pill");
  await pill.waitFor();
  if (await pill.evaluate((el) => el.classList.contains("min"))) await pill.click(); // open the collapsed pill
  await page.click("#demo-pill [data-d=exit]");
  await expect(page.locator("#demo-pill")).toHaveCount(0);
  await expect(page.locator("#sso")).toBeVisible();
  const left = await page.evaluate(() =>
    Object.keys(localStorage).concat(Object.keys(sessionStorage)).filter((k) => k.startsWith("demo") && k.includes("oss-one")));
  expect(left, "Exit leaves no demo data").toEqual([]);
  expect(errs, "no page or console errors").toEqual([]);
});

test("the app only talks to its own address", async ({ page, baseURL }) => {
  // A sample that "stores nothing" should also send nothing anywhere else.
  const outside = [];
  page.on("request", (r) => { if (!r.url().startsWith(baseURL) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  await page.goto(APP);
  await page.waitForSelector("#sso");
  await page.evaluate(() => OSS.signIn("admin"));
  await page.waitForSelector(".kpis");
  expect(outside, "no requests to other hosts").toEqual([]);
});
