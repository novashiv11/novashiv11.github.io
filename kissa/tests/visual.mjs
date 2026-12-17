// Visual lab: ~25 key screens x (en light, hi light, ar dark) at 392x800, fixed clock and seed -> PNGs.
//   node kissa/tests/visual.mjs --write DIR       write (or refresh) the baseline PNGs into DIR (a private repo, not this one)
//   node kissa/tests/visual.mjs --baseline DIR    compare against DIR: per-pixel diff (decoded through the browser canvas, no deps),
//                                                 diff images + report.txt in --out (default: a temp folder). Exit 1 if a screen changed more than --threshold % (default 0.05).
//   node kissa/tests/visual.mjs --only today      only screens whose name contains "today"
import fs from "node:fs";
import path from "node:path";
import { serve, launch, openPage, boot, makeBook, loadBook, settle, go, opt, optNum, flag, tmpdir, reporter, fmtMs, assert } from "./lab.mjs";

const WRITE = opt("write", ""), BASE = opt("baseline", ""), THRESH = optNum("threshold", 0.05), ONLY = opt("only", "");
if (!WRITE && !BASE) { console.error("visual: give --write DIR or --baseline DIR"); process.exit(2); }
const OUT = opt("out", "") || tmpdir("visual");
fs.mkdirSync(OUT, { recursive: true }); if (WRITE) fs.mkdirSync(WRITE, { recursive: true });
const DAY = "2026-12-11"; // December: "Your year in Kissa" is on offer
const VARIANTS = [["en-light", { lang: "en", scheme: "light" }], ["hi-light", { lang: "hi", scheme: "light" }], ["ar-dark", { lang: "ar", scheme: "dark" }]];
const R = reporter("visual");
const srv = await serve();
const browser = await launch();
const shots = new Map(); // name -> Buffer

const pngDiff = async (a, b) => { // runs in a scratch page: decode both PNGs on a canvas and compare
  return diffPage.evaluate(async ([a, b]) => {
    const load = (u) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    if (ia.width !== ib.width || ia.height !== ib.height) return { size: `${ia.width}x${ia.height} vs ${ib.width}x${ib.height}`, pct: 100, png: null };
    const get = (img) => { const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
    const A = get(ia), B = get(ib), out = new ImageData(A.width, A.height);
    let n = 0;
    for (let i = 0; i < A.data.length; i += 4) {
      const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
      if (d > 8) { n++; out.data[i] = 255; out.data[i + 1] = 0; out.data[i + 2] = 80; out.data[i + 3] = 255; } else { out.data[i] = A.data[i]; out.data[i + 1] = A.data[i + 1]; out.data[i + 2] = A.data[i + 2]; out.data[i + 3] = 70; }
    }
    const c = document.createElement("canvas"); c.width = A.width; c.height = A.height; c.getContext("2d").putImageData(out, 0, 0);
    return { size: "", pct: (n / (A.width * A.height)) * 100, png: c.toDataURL("image/png") };
  }, [a, b]);
};
const diffCtx = await browser.newContext(); const diffPage = await diffCtx.newPage(); await diffPage.goto("about:blank");
const dataUrl = (buf) => `data:image/png;base64,${buf.toString("base64")}`;

for (const [vname, v] of VARIANTS) {
  const { context, page, issues } = await openPage(browser, srv.origin, { viewport: { width: 392, height: 800 }, colorScheme: v.scheme, day: DAY, freeze: true, seed: 11, reducedMotion: "reduce", mobile: false });
  const snap = async (name) => {
    if (ONLY && !name.includes(ONLY)) return;
    await settle(page); await page.waitForTimeout(450);
    const buf = await page.screenshot({ animations: "disabled", caret: "hide" });
    shots.set(`${vname}--${name}.png`, buf);
  };
  const open = async (hash) => { await page.goto(srv.app + hash); await page.waitForTimeout(250); };
  const setLang = async () => { await page.evaluate(async (l) => { const db = await import("/kissa/js/db.js"); await db.setSetting("lang", l); }, v.lang); await page.reload(); await page.locator("#main").waitFor(); await page.waitForTimeout(300); };
  try {
    // first run: tour, empty Today, empty Story
    await page.goto(srv.app); await page.locator("#main").waitFor(); await setLang(); await page.waitForTimeout(500);
    await snap("tour");
    const sk = page.locator(".tour .skip"); if (await sk.count()) await sk.click();
    await open("#/"); await snap("today-empty");
    await open("#/story"); await snap("story-empty");
    // a book with a year of pages
    const book = makeBook({ pages: 70, seed: 17, endDay: DAY }); book.settings.push({ key: "lang", value: v.lang });
    await loadBook(page, book);
    const ids = await page.evaluate(async () => {
      const db = await import("/kissa/js/db.js"); const all = (await db.all("entries")).sort((a, b) => (a.id < b.id ? -1 : 1));
      const first = (f) => (all.find(f) || {}).id;
      return { fork: first((e) => e.kind === "decision" && e.paths && e.paths.chosenId), forkOpen: first((e) => e.kind === "decision" && e.paths && !e.paths.chosenId), review: first((e) => e.review && e.review.lesson), question: first((e) => e.kind === "question" && !e.answer), fight: first((e) => e.kind === "fight"), plain: first((e) => e.kind === "event"), cast: (await db.all("cast")).sort((a, b) => (a.id < b.id ? -1 : 1))[0].id };
    });
    await open("#/"); await snap("today");
    await page.evaluate(() => { const d = document.querySelector("details.from-book"); if (d) d.open = true; }); await page.waitForTimeout(300); await snap("today-from-your-book");
    await open("#/"); await page.locator("#hooks-toggle").click().catch(() => {}); await snap("today-hooks-open");
    await open("#/story"); await snap("story");
    await page.evaluate(() => window.scrollTo(0, 99999)); await snap("story-bottom");
    await open("#/cast"); await snap("cast");
    await open("#/cast/new"); await snap("cast-new");
    await open(`#/cast/${ids.cast}`); await snap("cast-detail");
    await open("#/you"); await snap("you");
    await page.evaluate(() => window.scrollTo(0, 99999)); await snap("you-bottom");
    await open("#/more"); await page.evaluate(() => document.querySelectorAll("details.group").forEach((d) => { d.open = true; })); await snap("more");
    await page.evaluate(() => window.scrollTo(0, 99999)); await snap("more-bottom");
    await open("#/new"); await snap("new");
    await open("#/new?kind=decision"); await snap("new-fork");
    await open("#/new?kind=fight&open=1"); await snap("new-conflict-details");
    await open(`#/e/${ids.plain}`); await snap("page-scene");
    await open(`#/e/${ids.fork}`); await snap("page-fork-chosen");
    await open(`#/e/${ids.forkOpen}/paths`); await snap("paths-play");
    await open(`#/e/${ids.review}`); await snap("page-reviewed");
    await open(`#/e/${ids.question}/answer`); await snap("answer-mystery");
    await open(`#/e/${ids.fork}/review`); await snap("review-fork");
    await open(`#/e/${ids.plain}/edit`); await snap("edit-page");
    await open(`#/year/2026`); await page.waitForTimeout(400); await snap("year-story-1");
    await page.keyboard.press("ArrowRight").catch(() => {}); await page.mouse.click(300, 400); await snap("year-story-2");
    await open("#/"); await page.locator(".ask-open").dispatchEvent("click").catch(() => {}); await page.waitForTimeout(300); await snap("sheet-ask");
    // 2.1 "Threads": a book whose text carries [[links]] and #threads (same pages, same dates)
    const linked = makeBook({ pages: 70, seed: 17, endDay: DAY, links: true }); linked.settings.push({ key: "lang", value: v.lang });
    await loadBook(page, linked);
    await open("#/e/e-0000"); await snap("page-links-backlinks-related");
    await page.evaluate(() => window.scrollTo(0, 99999)); await snap("page-links-backlinks-related-bottom");
    await open("#/cast/c-p0"); await snap("cast-detail-mentions");
    await open("#/t/work"); await snap("theme");
    await open("#/threads"); await snap("threads");
    await open("#/ask/work"); await snap("dossier");
    await open("#/search"); await snap("search-empty");
    await page.fill("#usq", "work"); await page.waitForTimeout(500); await snap("search-results");
    await page.locator("details.filters summary").click(); await snap("search-filters");
    await open("#/e/e-0000/edit"); await page.locator("textarea").first().click(); await page.keyboard.press("Control+End"); await page.keyboard.type(" [["); await page.locator("[role=listbox]").waitFor(); await snap("picker");
    // 2.2 "Keep what you learn": rules, the "Still true?" card, calibration, the Second thoughts page
    const kept = makeBook({ pages: 70, seed: 17, endDay: DAY, links: true, keep: true }); kept.settings.push({ key: "lang", value: v.lang });
    await loadBook(page, kept);
    await open("#/"); await page.evaluate(() => { const d = document.querySelector("details.from-book"); if (d) d.open = true; }); await page.locator(".recall-card").waitFor(); await page.locator(".recall-card").scrollIntoViewIfNeeded(); await page.waitForTimeout(200); await snap("today-still-true");
    await open("#/rules"); await snap("rules");
    await page.evaluate(() => window.scrollTo(0, 99999)); await snap("rules-bottom");
    await open("#/calibration"); await snap("calibration");
    await open("#/e/e-belief"); await snap("page-second-thoughts");
    await open("#/new?kind=belief&rule=r-two"); await snap("new-second-thoughts");
    // 2.3 "Capture anywhere": Loose pages, a page with voice notes, a loose page turned into a page, the backup choice
    await open("#/inbox"); await page.locator("article.loose").first().waitFor(); await snap("inbox");
    await open("#/e/e-0000"); await page.locator(".voice-item audio").first().waitFor(); await snap("page-voice-notes");
    await open("#/new?inbox=lp-a"); await page.locator(".photo-item").waitFor().catch(() => {}); await snap("new-from-loose"); await page.goto("about:blank"); // the form holds unsaved photos: leave it for good
    await open("#/more"); await page.evaluate(() => document.querySelectorAll("details.group").forEach((d) => { d.open = true; }));
    await page.locator("#g-backup .btn.primary").first().dispatchEvent("click"); await page.locator("dialog[open] .photo-choice:not([hidden])").waitFor(); await snap("backup-choice");
    await page.keyboard.press("Escape");
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); for (const r of await db.all("inbox")) await db.del("inbox", r.id); });
    await open("#/inbox"); await snap("inbox-empty");
    // 2.4 "People": a birthday on Today, the people book on a character page, the Kissa map (zoomed, as a list), the print opt-in
    const folks = makeBook({ pages: 70, seed: 17, endDay: DAY, links: true, people: true }); folks.settings.push({ key: "lang", value: v.lang });
    await loadBook(page, folks);
    await open("#/"); await page.locator("#people-today").scrollIntoViewIfNeeded(); await snap("today-birthday");
    await open("#/cast/c-p0"); await snap("cast-detail-people");
    await page.evaluate(() => window.scrollTo(0, 99999)); await snap("cast-detail-people-bottom");
    await open("#/map"); await snap("map");
    await page.locator("#map-in").dispatchEvent("click"); await page.locator("#map-in").dispatchEvent("click"); await page.waitForTimeout(200); await snap("map-zoomed");
    await page.locator("#map-toggle").dispatchEvent("click"); await snap("map-list");
    await open("#/print/2026"); await page.locator("#print-people").check(); await page.locator("#p-people").scrollIntoViewIfNeeded(); await snap("print-people");
    await page.goto("about:blank");
    assert(!issues.length, issues[0]);
  } catch (e) { R.bad(`${vname} capture`, e.message); }
  await context.close();
}

// write or compare
const names = [...shots.keys()].sort();
if (WRITE) {
  for (const n of names) fs.writeFileSync(path.join(WRITE, n), shots.get(n));
  R.ok(`wrote ${names.length} baseline screens to ${WRITE}`);
}
if (BASE) {
  const lines = [];
  for (const n of names) {
    const bf = path.join(BASE, n);
    if (!fs.existsSync(bf)) { R.bad(`${n}`, "no baseline for this screen (run with --write to add it)"); lines.push(`NEW      ${n}`); continue; }
    const r = await pngDiff(dataUrl(fs.readFileSync(bf)), dataUrl(shots.get(n)));
    if (r.pct > THRESH) {
      if (r.png) fs.writeFileSync(path.join(OUT, `diff-${n}`), Buffer.from(r.png.split(",")[1], "base64"));
      fs.writeFileSync(path.join(OUT, `new-${n}`), shots.get(n));
      R.bad(`${n}`, `${r.size ? "size " + r.size : r.pct.toFixed(2) + "% of pixels changed"}`); lines.push(`CHANGED  ${n}  ${r.size || r.pct.toFixed(2) + "%"}`);
    } else { R.ok(`${n} (${r.pct.toFixed(3)}% changed)`); lines.push(`same     ${n}  ${r.pct.toFixed(3)}%`); }
  }
  const missing = fs.readdirSync(BASE).filter((f) => f.endsWith(".png") && !ONLY && !shots.has(f));
  for (const m of missing) { R.bad(m, "baseline has no matching screen any more"); lines.push(`GONE     ${m}`); }
  fs.writeFileSync(path.join(OUT, "report.txt"), lines.join("\n") + "\n");
  console.log(`report and diff images: ${OUT}`);
}
await diffCtx.close(); await browser.close(); await srv.close();
process.exit(R.done());
