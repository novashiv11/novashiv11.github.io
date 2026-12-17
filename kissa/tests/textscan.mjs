// Scan every screen (empty and with data, light and dark, every locale) for leaked code text: null, undefined, NaN, [object …], {tokens}.
// Run: node kissa/tests/textscan.mjs   Exits 1 on any leak or page error.
import { serve, launch, openPage, boot, quick, makeBook, loadBook, setSetting, leaks, innerRoutes, ROUTES, reporter } from "./lab.mjs";

const R = reporter("textscan");
const srv = await serve();
const browser = await launch();
for (const scheme of ["light", "dark"]) {
  const { context, page } = await openPage(browser, srv.origin, { colorScheme: scheme, viewport: { width: 390, height: 844 }, day: "2026-06-15", seed: 3 });
  const scan = async (label) => {
    const found = await leaks(page);
    if (found.length) R.bad(`${scheme} ${label}`, found[0]); else R.ok(`${scheme} ${label}`);
    for (const e of page.issues.splice(0)) R.bad(`${scheme} ${label} errors`, e);
  };
  await boot(page, srv.app);
  await page.reload(); await page.waitForTimeout(500); // tour screen is skipped by boot; scan the empty book
  for (const r of ROUTES) { await page.goto(srv.app + r); await page.waitForTimeout(350); await scan(`empty ${r}`); }
  await page.goto(srv.app);
  for (const t of ["Should I move cities?", "Argued with the neighbour", "Why is the sky blue?", "Finally fixed the bike"]) await quick(page, t);
  await loadBook(page, makeBook({ pages: 45, seed: 11, endDay: "2026-06-15", links: true, keep: true, people: true }));
  for (const r of ROUTES) { await page.goto(srv.app + r); await page.waitForTimeout(350); await scan(`data ${r}`); }
  for (const r of await innerRoutes(page, srv.app)) { await page.goto(srv.app + r); await page.waitForTimeout(300); await scan(`page ${r.replace(/[0-9a-f-]{8,}|e-\d+/g, "·")}`); }
  if (scheme === "light") for (const lang of ["hi", "hinglish", "es", "ar"]) {
    await setSetting(page, "lang", lang); await page.reload(); await page.waitForTimeout(400);
    for (const r of ["#/", "#/story", "#/cast", "#/you", "#/more", "#/new?kind=decision", "#/search?q=work", "#/threads", "#/t/work", "#/ask/work", "#/e/e-0000", "#/cast/c-p0", "#/map"]) { await page.goto(srv.app + r); await page.waitForTimeout(350); await scan(`${lang} ${r}`); }
  }
  await context.close();
}
await browser.close(); await srv.close();
process.exit(R.done());
