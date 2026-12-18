// OSS ONE test setup: serves the repo as a plain static site (just like GitHub Pages) and
// runs every check twice, once at a phone size and once at a laptop size.
const { defineConfig } = require("@playwright/test");
const path = require("path");

const PORT = 8798;
// CI uses the Chromium that Playwright installs. On a laptop set PW_CHANNEL=msedge to use the installed Edge.
const channel = process.env.PW_CHANNEL || undefined;

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: /.*\.spec\.js$/,
  timeout: 120000,
  expect: { timeout: 15000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    browserName: "chromium",
    channel,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "phone", use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "laptop", use: { viewport: { width: 1440, height: 900 }, colorScheme: "dark" } },
  ],
  webServer: {
    command: `node "${path.join(__dirname, "serve.js")}" ${PORT}`, // repo root, so the app sits at /oss-one/ as on Pages
    url: `http://127.0.0.1:${PORT}/oss-one/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
