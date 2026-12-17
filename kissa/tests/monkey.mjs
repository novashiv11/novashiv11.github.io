// Monkey lab: seeded random taps, typing (hostile strings), keys, back/forward, rotation and scrolling for N seconds per locale x theme.
//   node kissa/tests/monkey.mjs [--seconds 20 | --minutes 2] [--seed 1] [--locales en,hi,ar] [--themes light,dark]
// Asserts: no page error / unhandled rejection / console error / external request, no leaked code text, no sideways scroll,
// no overlay (dialog, sheet, level-up) open for more than 10 s while the monkey keeps trying. Failures print the seed and the last 30 actions.
import { serve, launch, openPage, boot, makeBook, loadBook, rng, HOSTILE, leaks, sideways, overlayOpen, optNum, opt, reporter, fmtMs } from "./lab.mjs";

const SECS = optNum("seconds", optNum("minutes", 0) * 60 || 20), SEED = optNum("seed", 1);
const LOCALES = opt("locales", "en,hi,ar").split(","), THEMES = opt("themes", "light,dark").split(",");
const R = reporter(`monkey(${SECS}s x ${LOCALES.length * THEMES.length}, seed ${SEED})`);
const srv = await serve();
const browser = await launch();
const SKIP = /close the book|replace|बंद|cerrar el libro|إغلاق الكتاب|delete|clear|record|रिकॉर्ड|grabar|سجّل/i; // the monkey never starts the microphone // never wipe the book
const ROUTES = ["#/", "#/story", "#/cast", "#/you", "#/more", "#/new", "#/new?kind=decision", "#/new?kind=fight&open=1", "#/cast/new", "#/year/2026", "#/print/2026", "#/e/nope", "#/search", "#/search?q=work", "#/threads", "#/t/work", "#/ask/work", "#/ask/%E0%A4", "#/e/e-0000", "#/e/e-0000/edit", "#/rules", "#/calibration", "#/new?kind=belief", "#/e/e-belief", "#/inbox", "#/inbox?full=1", "#/new?inbox=lp-a", "#/new?inbox=lp-b", "#/map", "#/cast/c-p0"];

let combo = 0;
for (const lang of LOCALES) for (const theme of THEMES) {
  const seed = SEED + combo++, rand = rng(seed), name = `${lang}/${theme}`;
  const { context, page, issues } = await openPage(browser, srv.origin, { colorScheme: theme, day: "2026-12-11", seed, viewport: { width: 392, height: 800 } });
  const trail = []; let landscape = false;
  const act = (s) => { trail.push(s); if (trail.length > 30) trail.shift(); };
  try {
    await boot(page, srv.app);
    const book = makeBook({ pages: 60, seed: seed + 100, endDay: "2026-12-11", hostile: true, links: true, keep: true, people: true }); book.settings.push({ key: "lang", value: lang }, { key: "theme", value: theme });
    await loadBook(page, book);
    await page.evaluate(() => { document.addEventListener("keydown", () => {}, true); });
    const end = Date.now() + SECS * 1000; let n = 0, overlaySince = 0, fail = "";
    while (Date.now() < end && !fail) {
      n++;
      const r = rand();
      try {
        if (r < 0.55) { // tap a real, hit-testable control
          const pt = await page.evaluate((pick) => {
            const els = [...document.querySelectorAll("a[href], button, summary, input, select, textarea, [role=button], [tabindex='0']")].filter((e) => {
              const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2 || b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > innerWidth) return false;
              if (e.type === "file" || e.hasAttribute("download")) return false;
              const cx = Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2)), cy = Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2)), top = document.elementFromPoint(cx, cy);
              return top && (top === e || e.contains(top));
            });
            if (!els.length) return null;
            const e = els[Math.floor(pick * els.length)], b = e.getBoundingClientRect();
            return { x: Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2)), y: Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2)), label: (e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 28), tag: e.tagName.toLowerCase() };
          }, rand());
          if (pt && !SKIP.test(pt.label)) { act(`tap ${pt.tag} "${pt.label}"`); await page.mouse.click(pt.x, pt.y); }
        } else if (r < 0.70) { const s = rand.pick(HOSTILE); act(`type ${JSON.stringify(s.slice(0, 20))}`); const f = page.locator("input[type=text], input[type=search], textarea, input[type=password]:not(#pin1):not(#pin2)").filter({ visible: true }); if (await f.count()) { await f.nth(rand.int(await f.count())).fill(s, { timeout: 1500 }); if (rand.chance(0.5)) await page.keyboard.press("Enter"); } }
        else if (r < 0.78) { const k = rand.pick(["Tab", "Tab", "Shift+Tab", "Enter", "Escape", "Space", "ArrowDown", "ArrowLeft", "ArrowRight"]); act(`key ${k}`); await page.keyboard.press(k); }
        else if (r < 0.84) { act("back"); await page.goBack({ timeout: 2000 }).catch(() => {}); }
        else if (r < 0.88) { act("forward"); await page.goForward({ timeout: 2000 }).catch(() => {}); }
        else if (r < 0.92) { landscape = !landscape; act(landscape ? "rotate 800x392" : "rotate 392x800"); await page.setViewportSize(landscape ? { width: 800, height: 392 } : { width: 392, height: 800 }); }
        else if (r < 0.96) { act("scroll"); await page.mouse.wheel(0, rand.int(1200) - 300); }
        else { const h = rand.pick(ROUTES); act(`goto ${h}`); await page.evaluate((h) => { location.hash = h; }, h); }
      } catch (e) { if (!/Timeout|detached|Target closed|navigat/i.test(e.message)) throw e; }
      await page.waitForTimeout(40);
      if (issues.length) { fail = issues[0]; break; }
      const ov = await overlayOpen(page);
      if (ov) { if (!overlaySince) overlaySince = Date.now(); else if (Date.now() - overlaySince > 10000) { fail = `overlay stuck open for 10 s: ${ov}`; break; } } else overlaySince = 0;
      if (n % 5 === 0) {
        let s = await sideways(page); if (s) { await page.waitForTimeout(450); s = await sideways(page); } // the 190 ms page-turn slides in from the side
        if (s) { fail = s; break; }
        const l = (await leaks(page)).filter((x) => !/\{\{|\}\}/.test(x) || true); if (l.length) { fail = `leaked text "${l[0]}"`; break; }
        if (await page.evaluate(() => window.__pwned)) { fail = "script from user text ran"; break; }
        if (!(await page.locator("#main").count())) { fail = "app shell is gone"; break; }
        if (!page.url().startsWith(srv.origin)) { fail = `left the app: ${page.url()}`; break; }
      }
    }
    if (fail) { R.bad(`${name}`, `${fail}\n    seed ${seed} (--seed ${seed} --locales ${lang} --themes ${theme}), after ${n} actions. Last 30: ${trail.join(" > ")}`); }
    else R.ok(`${name}: ${n} random actions in ${SECS}s, no errors, leaks, overflow or stuck overlays`);
  } catch (e) { R.bad(name, `${e.message}\n    seed ${seed}. Last 30: ${trail.join(" > ")}`); }
  await context.close();
}
await browser.close(); await srv.close();
process.exit(R.done());
