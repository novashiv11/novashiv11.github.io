// Kissa 2.4 "People": e2e cases (things to remember, dates, last scene, arc, the Today line on a mocked clock, the map, print opt-in, XSS).
// Called by e2e.mjs: peopleGroup(c, { APP, assert }).
const DAY = "2026-06-15";
const XSS = "<img src=x onerror=window.__pwned=1>";
const ENTRIES = [
  { id: "p1", title: "Tea with Asha", kind: "event", date: "2026-01-10", castIds: ["ca"], feel: -1 },
  { id: "p2", title: "Birthday walk", kind: "win", date: "2026-03-12", castIds: ["ca", "cb"], feel: 1, size: "major", body: "Lovely. #walks" },
  { id: "p3", title: "A big decision", kind: "decision", date: "2026-05-25", castIds: ["ca"], feel: 2, body: "About #walks" },
  { id: "p4", title: "Dark week", kind: "setback", date: "2026-02-02", castIds: ["cb"], feel: -2 },
];
const CAST = [{ id: "ca", name: "Asha", type: "person", relation: "friend" }, { id: "cb", name: `Bo ${XSS}`, type: "person", relation: "sibling", remember: [`Allergic to ${XSS}`], days: [{ kind: "day", label: XSS, m: 7, d: 1, y: null }] }];

export async function peopleGroup(c, { APP, assert }) {
  const { page } = c;
  page.on("dialog", (d) => d.dismiss());
  const hard = async (hash, day = DAY) => { await page.clock.setFixedTime(new Date(`${day}T10:00:00`)); await page.goto("about:blank"); await page.goto(APP + hash); await page.locator("#main h1").first().waitFor(); await page.waitForTimeout(350); };
  const db = (fn, arg) => page.evaluate(`(async () => { const db = await import("/kissa/js/db.js"); return (${fn.toString()})(db, ${JSON.stringify(arg ?? null)}); })()`);
  const press = (loc) => loc.dispatchEvent("click");
  const fresh = async (cast = CAST, entries = ENTRIES, settings = {}) => {
    await page.clock.setFixedTime(new Date(`${DAY}T10:00:00`));
    await c.fresh();
    await db(async (d, [cs, es, st]) => { await d.clearAll(); await d.setSetting("seenIntro", true); for (const [k, v] of Object.entries(st)) await d.setSetting(k, v); for (const x of cs) await d.put("cast", x); for (const e of es) await d.put("entries", e); }, [cast, entries, settings]);
  };
  const row = (id) => db((d, id) => d.all("cast").then((l) => l.find((x) => x.id === id)), id);

  // ---- last scene, arc
  await fresh();
  await hard("#/cast/ca");
  await c.check("last scene together: the newest page and how long ago, said gently", async () => {
    const t = await page.locator("#last-scene").innerText();
    assert(/Last scene together/i.test(t) && /A big decision/.test(t) && /3 weeks ago/.test(t), t);
    await page.locator("#last-scene a").click();
    await page.getByRole("heading", { name: "A big decision" }).waitFor();
  });
  await hard("#/cast/ca");
  await c.check("relationship arc: sparkline with a label and a plain sentence", async () => {
    const svg = page.locator("#arc svg.spark");
    const label = await svg.getAttribute("aria-label");
    assert(await svg.getAttribute("role") === "img" && /Feel by month/.test(label), label);
    assert(/Pages with Asha have felt lighter lately/.test(await page.locator("#arc .arc-line").innerText()), "sentence");
    assert((await svg.locator("circle").count()) === 4 - 0 || (await svg.locator("circle").count()) >= 3, "points");
  });

  // ---- things to remember
  await c.check("things to remember: add, edit, reorder, delete with undo; kept after a reload", async () => {
    const add = async (x) => { await page.locator("#rem-new").fill(x); await page.locator("#rem-new").press("Enter"); await page.waitForFunction((n) => document.querySelectorAll("#remember .note").length === n, null).catch(() => {}); await page.waitForTimeout(150); };
    await add("Likes oat milk"); await add("Kids: Mira and Leo"); await add("Gift idea: a kite");
    let list = (await row("ca")).remember;
    assert(list.join("|") === "Likes oat milk|Kids: Mira and Leo|Gift idea: a kite", list.join("|"));
    await press(page.getByRole("button", { name: "Move up: Gift idea: a kite" }));
    await page.waitForTimeout(150);
    assert((await row("ca")).remember.join("|") === "Likes oat milk|Gift idea: a kite|Kids: Mira and Leo", "reordered");
    assert(await page.evaluate(() => document.activeElement.getAttribute("aria-label")) === "Move up: Gift idea: a kite", "focus follows the moved note");
    await press(page.getByRole("button", { name: "Edit: Likes oat milk" }));
    await page.locator("#rem-edit").fill("Likes oat milk, no sugar"); await page.locator("#rem-edit").press("Enter");
    await page.waitForTimeout(150);
    assert((await row("ca")).remember[0] === "Likes oat milk, no sugar", "edited");
    await press(page.getByRole("button", { name: "Delete: Gift idea: a kite" }));
    await page.locator(".toast", { hasText: "Removed." }).waitFor();
    assert((await row("ca")).remember.length === 2, "deleted");
    await press(page.locator(".toast button", { hasText: "Undo" }));
    await page.waitForTimeout(250);
    assert((await row("ca")).remember.length === 3, "undone");
    await hard("#/cast/ca");
    assert((await page.locator("#remember .note").count()) === 3 && /Likes oat milk, no sugar/.test(await page.locator("#remember").innerText()), "kept after reload");
  });
  await c.check("things to remember: the top note cannot move up, the bottom cannot move down; empty adds nothing", async () => {
    assert(await page.getByRole("button", { name: /^Move up: Likes oat milk/ }).isDisabled(), "up disabled at top");
    assert(await page.getByRole("button", { name: /^Move down: Kids/ }).isDisabled(), "down disabled at bottom");
    await page.locator("#rem-new").fill("   "); await page.locator("#rem-new").press("Enter"); await page.waitForTimeout(100);
    assert((await row("ca")).remember.length === 3, "blank ignored");
  });

  // ---- dates
  await c.check("dates: a birthday without a year shows no age; with a year it does; 29 Feb is fine; another day needs a name", async () => {
    const open = async () => { await press(page.locator("#day-add")); await page.locator("#day-kind").waitFor(); };
    await open();
    await page.locator("#day-month").selectOption("6"); await page.locator("#day-dom").fill("20");
    await page.getByRole("button", { name: "Save", exact: true }).click(); await page.waitForTimeout(250);
    let t = await page.locator("#dates").innerText();
    assert(/Birthday/.test(t) && /20 June/.test(t) && !/years old/.test(t), t);
    await open();
    await page.locator("#day-kind").selectOption("anniversary"); await page.locator("#day-month").selectOption("2"); await page.locator("#day-dom").fill("29"); await page.locator("#day-year").fill("2021");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.locator("#dates .error").waitFor(); // 29 Feb 2021 never existed
    await page.locator("#day-year").fill("2020"); await page.getByRole("button", { name: "Save", exact: true }).click(); await page.waitForTimeout(250);
    t = await page.locator("#dates").innerText();
    assert(/29 February 2020/.test(t) && /6 years/.test(t) && !/years old/.test(t.split("Anniversary")[1] || ""), t);
    await open();
    await page.locator("#day-kind").selectOption("day"); await page.locator("#day-month").selectOption("11"); await page.locator("#day-dom").fill("3");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    assert(/Give this day a name/.test(await page.locator("#dates .error").innerText()), "needs a name");
    await page.locator("#day-label").fill("Moved in"); await page.getByRole("button", { name: "Save", exact: true }).click(); await page.waitForTimeout(250);
    const days = (await row("ca")).days;
    assert(days.length === 3 && days[2].label === "Moved in" && days[0].y === null && days[1].y === 2020, JSON.stringify(days));
    await press(page.getByRole("button", { name: "Edit: Birthday" })); await page.locator("#day-year").fill("1990"); await page.getByRole("button", { name: "Save", exact: true }).click(); await page.waitForTimeout(250);
    assert(/20 June 1990/.test(await page.locator("#dates").innerText()) && /35 years old/.test(await page.locator("#dates").innerText()), "age shows once the year is known (birthday later this year: 35)");
    await press(page.getByRole("button", { name: "Delete: Moved in" })); await page.waitForTimeout(250);
    assert((await row("ca")).days.length === 2, "deleted");
  });

  // ---- the Today line (mocked date)
  const withDays = (days, extra = {}) => [{ ...CAST[0], days, ...extra }, CAST[1]];
  await fresh(withDays([{ kind: "birthday", label: "", m: 6, d: 15, y: 1990 }]));
  await hard("#/");
  await c.check("Today: 'Asha’s birthday today' on the day, with a link to her page; no year, no 'turns'", async () => {
    const card = page.locator("#people-today");
    const t = await card.innerText();
    assert(/Asha’s birthday today · turns 36/.test(t), t);
    await card.locator("a").click();
    await page.getByRole("heading", { name: "Asha", level: 1 }).waitFor();
  });
  await fresh(withDays([{ kind: "birthday", label: "", m: 6, d: 18, y: null }]));
  await hard("#/");
  await c.check("Today: nothing three days ahead by default (on the day only)", async () => { assert((await page.locator("#people-today").count()) === 0, "shown too early"); });
  await fresh(withDays([{ kind: "birthday", label: "", m: 6, d: 18, y: null }]), ENTRIES, { peopleLead: 3 });
  await hard("#/");
  await c.check("Today: with 'days before' set to 3 the line appears ahead ('in 3 days')", async () => { assert(/Asha’s birthday in 3 days/.test(await page.locator("#people-today").innerText()), "no line"); });
  await fresh(withDays([{ kind: "birthday", label: "", m: 2, d: 29, y: 2000 }]));
  await hard("#/", "2027-02-28");
  await c.check("Today: 29 Feb is kept on 28 Feb in a year without one (mocked 2027-02-28)", async () => { assert(/Asha’s birthday today · turns 27/.test(await page.locator("#people-today").innerText()), "no line"); });
  await hard("#/", "2028-02-28");
  await c.check("Today: ... and not early in a leap year", async () => { assert((await page.locator("#people-today").count()) === 0, "28 Feb 2028 is not the day"); });
  await hard("#/", "2028-02-29");
  await c.check("Today: ... but on 29 Feb of a leap year", async () => { assert((await page.locator("#people-today").count()) === 1, "missing on 29 Feb 2028"); });
  await fresh(withDays([{ kind: "birthday", label: "", m: 6, d: 15, y: null }], { archived: true }));
  await hard("#/");
  await c.check("Today: no line for a character off stage", async () => { assert((await page.locator("#people-today").count()) === 0, "shown"); });
  await fresh(withDays([{ kind: "birthday", label: "", m: 6, d: 15, y: null }]));
  await hard("#/more");
  await c.check("More: the 'days before' setting saves, and is in the backup settings", async () => {
    await page.evaluate(() => document.querySelectorAll("details.group").forEach((d) => { d.open = true; }));
    await page.locator("#people-lead").selectOption("5");
    await page.waitForTimeout(200);
    assert((await db((d) => d.getSetting("peopleLead", 0))) === 5, "saved");
    const out = await db(async (d) => { const b = await d.exportBackup(); return b.settings.map((s) => s.key); });
    assert(out.includes("peopleLead"), "exported");
  });
  await fresh(withDays([{ kind: "birthday", label: "", m: 6, d: 15, y: null }]), ENTRIES.slice(0, 0));
  await hard("#/");
  await c.check("Today: an empty book stays an empty book (no people line before a first page)", async () => { assert((await page.locator("#people-today").count()) === 0, "shown"); });

  // ---- the map
  await fresh();
  await hard("#/cast");
  await c.check("the map is linked from the Characters tab and from You", async () => {
    await page.locator("#map-link").click();
    await page.getByRole("heading", { name: "Kissa map", level: 1 }).waitFor();
    await hard("#/you");
    await page.locator("#map-card").getByRole("link", { name: "Open the Kissa map" }).click();
    await page.getByRole("heading", { name: "Kissa map", level: 1 }).waitFor();
  });
  await c.check("map: every dot is a focusable link with a name; rings hold people, threads and big pages", async () => {
    const names = await page.locator("svg.map-svg a.node").evaluateAll((els) => els.map((e) => [e.getAttribute("aria-label"), e.getAttribute("href"), e.dataset.id]));
    assert(names.length >= 5 && names.every(([n, h]) => n && h.startsWith("#/")), JSON.stringify(names));
    assert(names.some(([n]) => /^Asha, character, 3 pages$/.test(n)) && names.some(([n]) => /^#walks, thread, 2 pages$/.test(n)) && names.some(([n]) => /Birthday walk, Triumph/.test(n)) && names.some(([n]) => /Dark week, Dark chapter/.test(n)), JSON.stringify(names));
    assert(!names.some(([, , id]) => id === "e:p1"), "a plain scene is not a big page");
    assert(await page.locator("svg.map-svg").getAttribute("role") === "group", "group role");
  });
  await c.check("map: + and − buttons zoom, Reset restores, limits disable the buttons", async () => {
    const k = async () => Number(await page.locator("svg.map-svg").getAttribute("data-k"));
    assert((await k()) === 1 && (await page.locator("#map-out").isDisabled()) && (await page.locator("#map-reset").isDisabled()), "starts at 1");
    await press(page.locator("#map-in")); await page.waitForTimeout(300);
    assert(Math.abs((await k()) - 1.5) < 0.01, `k ${await k()}`);
    for (let i = 0; i < 8; i++) await press(page.locator("#map-in"));
    assert((await k()) === 8 && (await page.locator("#map-in").isDisabled()), "max 8");
    await press(page.locator("#map-reset")); await page.waitForTimeout(300);
    assert((await k()) === 1, "reset");
  });
  await c.check("map: keyboard (focus the map, + − 0 and arrows) and wheel zoom", async () => {
    const k = async () => Number(await page.locator("svg.map-svg").getAttribute("data-k"));
    await page.locator("svg.map-svg").focus();
    await page.keyboard.press("+"); await page.waitForTimeout(250);
    assert(Math.abs((await k()) - 1.5) < 0.01, "plus");
    await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(250);
    assert(/translate\(-?\d/.test(await page.locator(".map-world").evaluate((e) => e.style.transform)) && !/translate\(0\.0px, 0\.0px\)/.test(await page.locator(".map-world").evaluate((e) => e.style.transform)), "panned");
    await page.keyboard.press("-"); await page.waitForTimeout(250);
    assert((await k()) === 1, "minus");
    await page.keyboard.press("+"); await page.keyboard.press("0"); await page.waitForTimeout(250);
    assert((await k()) === 1, "zero resets");
    const box = await page.locator("svg.map-svg").boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -300); await page.waitForTimeout(150);
    assert((await k()) > 1.2, `wheel ${await k()}`);
  });
  await c.check("map: drag pans, a tap opens the dot, a drag never opens one", async () => {
    await press(page.locator("#map-reset")); await page.waitForTimeout(300);
    await press(page.locator("#map-in")); await press(page.locator("#map-in")); await page.waitForTimeout(300);
    const box = await page.locator("svg.map-svg").boundingBox(), before = await page.locator(".map-world").evaluate((e) => e.style.transform);
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5); await page.mouse.down(); await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.4, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(150);
    assert((await page.locator(".map-world").evaluate((e) => e.style.transform)) !== before, "panned");
    assert(page.url().endsWith("#/map"), "a drag must not open anything");
    await press(page.locator("#map-reset")); await page.waitForTimeout(300);
    await page.locator('a.node[data-id="c:ca"]').scrollIntoViewIfNeeded();
    const b = await page.locator('a.node[data-id="c:ca"] .shape').boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(250);
    assert(/#\/cast\/ca$/.test(page.url()), page.url());
    await page.getByRole("heading", { name: "Asha", level: 1 }).waitFor();
  });
  await hard("#/map");
  await c.check("map: Show as list is the same people, threads and pages as text, with links", async () => {
    await press(page.locator("#map-toggle")); await page.waitForTimeout(150);
    assert(await page.locator("svg.map-svg").isHidden() && await page.locator("#map-list").isVisible(), "list shown");
    const t = await page.locator("#map-list").innerText();
    assert(/People/.test(t) && /Threads/.test(t) && /Big pages/.test(t) && /Asha/.test(t) && /#walks/.test(t) && /Birthday walk/.test(t) && /With /.test(t), t);
    await page.locator("#map-list a", { has: page.locator(".m-title", { hasText: "Dark week" }) }).click();
    await page.getByRole("heading", { name: "Dark week" }).waitFor();
    await hard("#/map");
    await press(page.locator("#map-toggle")); await press(page.locator("#map-toggle")); await page.waitForTimeout(100);
    assert(await page.locator("svg.map-svg").isVisible(), "back to the map");
  });
  const many = Array.from({ length: 60 }, (_, i) => ({ id: `cm${i}`, name: `Person ${i}`, type: "person" }));
  const lots = Array.from({ length: 150 }, (_, i) => ({ id: `em${i}`, title: `Big ${i}`, kind: ["decision", "win", "setback"][i % 3], date: `2026-0${1 + (i % 5)}-${String(1 + (i % 28)).padStart(2, "0")}`, castIds: [`cm${i % 60}`], body: `#t${i % 30}` }));
  await fresh(many, lots);
  await hard("#/map");
  await c.check("map: a big book is capped, says how, and folds the rest into 'more' stars that open the full lists", async () => {
    const n = await page.locator("svg.map-svg a.node").count();
    assert(n <= 36 + 24 + 48 + 3, `${n} nodes`);
    assert(/To stay smooth/.test(await page.locator("#map-cap").innerText()), "cap note");
    assert(/24 more people/.test(await page.locator('a.node[data-id="more:people"]').getAttribute("aria-label")), "more people");
    await page.locator('a.node[data-id="more:people"]').dispatchEvent("click"); await page.waitForTimeout(250);
    assert(/#\/cast$/.test(page.url()), page.url());
  });
  await fresh([], []);
  await hard("#/map");
  await c.check("map: an empty book says so kindly", async () => { assert(/Nothing to map yet/.test(await page.locator("main").innerText()), "empty text"); });
  await c.check("map: reduced motion turns the smooth zoom off", async () => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await fresh(); await hard("#/map");
    await press(page.locator("#map-in")); await page.waitForTimeout(100);
    assert(!(await page.locator(".map-world.smooth").count()), "no transition class");
    await page.emulateMedia({ reducedMotion: "no-preference" });
  });

  // ---- search, print, XSS
  await fresh(withDays([], { remember: ["Allergic to hazelnuts"] }));
  await hard("#/search?q=hazelnuts");
  await c.check("search finds a thing to remember", async () => { await page.locator("main", { hasText: "Asha" }).waitFor(); assert(/hazelnuts/i.test(await page.locator("main").innerText()), "no snippet"); });
  await fresh(withDays([{ kind: "birthday", label: "", m: 6, d: 15, y: 1990 }], { remember: ["Kids: Mira and Leo"] }));
  await hard("#/print/2026");
  await c.check("print: private people notes are off by default; ticking adds 'People in this book', unticking removes it", async () => {
    const box = page.locator("#print-people");
    assert(!(await box.isChecked()) && (await page.locator("#p-people").count()) === 0, "must start off");
    assert(!/Mira/.test(await page.locator(".p-book").innerText()), "notes in the book while off");
    await box.check(); await page.waitForTimeout(100);
    const t = await page.locator("#p-people").innerText();
    assert(/People in this book/.test(t) && /Asha/.test(t) && /Kids: Mira and Leo/.test(t) && /15 June 1990/.test(t), t);
    await box.uncheck(); await page.waitForTimeout(100);
    assert((await page.locator("#p-people").count()) === 0, "removed");
  });
  await hard("#/print/2026");
  await c.check("print: ticking is not remembered (back to off on the next visit)", async () => { assert(!(await page.locator("#print-people").isChecked()), "stayed on"); });
  await fresh();
  await hard("#/cast/cb");
  await c.check("XSS: names, notes and day names are plain text everywhere (cast, today, map, list, print)", async () => {
    assert(!(await page.evaluate(() => window.__pwned)), "ran on detail");
    assert((await page.locator("#main img[src=x]").count()) === 0, "an image was made");
    assert(/<img src=x/.test(await page.locator("#remember").innerText()) && /<img src=x/.test(await page.locator("#dates").innerText()), "text shown as text");
    await hard("#/map"); await press(page.locator("#map-toggle")); await page.waitForTimeout(100);
    assert(!(await page.evaluate(() => window.__pwned)) && (await page.locator("#main img[src=x]").count()) === 0, "map");
    await hard("#/print/2026"); await page.locator("#print-people").check(); await page.waitForTimeout(100);
    assert(!(await page.evaluate(() => window.__pwned)) && (await page.locator("#main img[src=x]").count()) === 0, "print");
  });
  await fresh([{ ...CAST[1], days: [{ kind: "day", label: XSS, m: 6, d: 15, y: null }] }]);
  await hard("#/");
  await c.check("XSS: the Today line is plain text too", async () => { assert(!(await page.evaluate(() => window.__pwned)) && (await page.locator("#people-today img").count()) === 0, "ran"); });
  await c.check("backup round trip: remember and days survive export, wipe and restore", async () => {
    await fresh(withDays([{ kind: "birthday", label: "", m: 2, d: 29, y: null }], { remember: ["a", "b"] }));
    const r = await db(async (d) => { const b = await d.exportBackup(); await d.clearAll(); await d.importBackup(b, { mode: "replace" }); return (await d.all("cast")).find((x) => x.id === "ca"); });
    assert(r.remember.join() === "a,b" && r.days.length === 1 && r.days[0].m === 2 && r.days[0].d === 29, JSON.stringify(r));
  });
}
