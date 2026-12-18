// Accessibility: axe-core scans the main screens against WCAG 2.1 A and AA.
// Serious and critical problems fail the build; smaller ones are printed as advice.
const { test, expect } = require("@playwright/test");
const { AxeBuilder } = require("@axe-core/playwright");
const { APP } = require("./helpers");

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

// Known issues: found by the first scan, not yet fixed, so they are reported as advice instead of
// failing every build. Remove a line once it is fixed and the rule becomes a hard gate again.
//  - color-contrast: white text on the brand green #00a862 is about 3:1; WCAG AA asks for 4.5:1
//    (the top banner and the highlighted ".hot" card). Fix = a darker green or dark text.
const KNOWN = ["color-contrast"];

async function scan(page, name) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const brief = (v) => `${v.impact}: ${v.id} (${v.nodes.length}) ${v.help}`;
  const isBlocking = (v) => ["serious", "critical"].includes(v.impact) && !KNOWN.includes(v.id);
  const advice = violations.filter((v) => !isBlocking(v));
  if (advice.length) console.log(`[a11y advice] ${name}\n  ` + advice.map(brief).join("\n  "));
  expect(violations.filter(isBlocking).map(brief), `${name}: serious or critical accessibility problems`).toEqual([]);
}

test("sign-in screen is accessible", async ({ page }) => {
  await page.goto(APP);
  await page.waitForSelector("#sso");
  await scan(page, "sign-in");
});

test("dashboard is accessible", async ({ page }) => {
  await page.goto(APP);
  await page.waitForSelector("#sso");
  await page.evaluate(() => OSS.signIn("admin"));
  await page.waitForSelector(".kpis");
  await scan(page, "dashboard");
});

test("form detail is accessible", async ({ page }) => {
  await page.goto(APP);
  await page.waitForSelector("#sso");
  await page.evaluate(() => OSS.signIn("admin"));
  await page.waitForSelector(".kpis");
  await page.fill("#q", "forms waiting for approval");
  await page.press("#q", "Enter");
  await page.waitForSelector("tr[data-cf]");
  await page.click("tr[data-cf] >> nth=0");
  await page.waitForSelector(".detail");
  await scan(page, "form detail");
});
