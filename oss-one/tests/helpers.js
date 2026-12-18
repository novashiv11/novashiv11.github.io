// Shared helpers for the OSS ONE checks.
const APP = "/oss-one/";

// Collect page errors and console errors so a test can assert the page stayed clean.
function watchErrors(page) {
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  return errs;
}

// The tour's step counter, e.g. "3 of 9".
const stepText = (page) => page.evaluate(() => (document.querySelector(".demo-tip .n") || {}).textContent || "");
const waitForStep = (page, n, timeout = 15000) =>
  page.waitForFunction((k) => ((document.querySelector(".demo-tip .n") || {}).textContent || "").includes(`${k} of`), n, { timeout });

module.exports = { APP, watchErrors, stepText, waitForStep };
