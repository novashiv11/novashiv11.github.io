// Kissa 2.1 "Threads": e2e cases (links as chips, picker, backlinks, theme page, dossier, universal search, related pages, XSS, index lifecycle).
// Called by e2e.mjs: threadsGroup(c, { APP, assert }).

const ROWS = [
  { id: "e1", title: "Job offer", kind: "decision", date: "2026-10-02", feel: 1, who: ["asha"], body: "Asha and I talked about the new #job. Two roads.", decision: { options: "Go or stay", chose: "Go", why: "Gut feeling about [[Asha]]'s advice" }, review: { result: "better", what: "It went well.", lesson: "Trust the slow yes. #job", again: "yes", at: "2026-11-02T10:00:00.000Z" } },
  { id: "e2", title: "First week at work", kind: "event", date: "2026-11-05", feel: 0, who: ["asha"], body: "Long commute but fine. Followed up from [[Job offer]]. Told [[Nobody Yet]]. #job #commute" },
  { id: "e3", title: "Hard day", kind: "setback", date: "2026-11-20", feel: -2, body: "Everything slipped at the #job. [[Asha]] called." },
  { id: "e4", title: "Garden walk", kind: "win", date: "2026-12-01", feel: 2, body: "A quiet walk by the pier. Thought about the commute and the job." },
  { id: "e5", title: "<img src=x onerror=alert(1)>", kind: "note", date: "2026-12-03", body: "link to [[<script>]] and [[Asha]]" },
  { id: "e6", title: "Pending fork", kind: "decision", date: "2026-12-04", body: "Not decided yet.", decision: { options: "A or B", chose: "", why: "", expect: "" } },
];

export async function threadsGroup(c, { APP, assert }) {
  const { page } = c;
  const dialogs = [];
  page.on("dialog", (d) => { dialogs.push(d.message()); d.dismiss(); });
  const hard = async (hash) => { await page.goto("about:blank"); await page.goto(APP + hash); await page.locator("#main").waitFor(); await page.waitForTimeout(300); };
  await c.fresh();
  await page.evaluate(async (rows) => {
    const db = await import("/kissa/js/db.js");
    const asha = await db.put("cast", { id: "c-asha", name: "Asha", type: "person", relation: "friend", note: "Met in the week of [[Job offer]]. #job" });
    for (const { who, ...r } of rows) await db.put("entries", { ...r, castIds: who ? [asha.id] : [] });
    await db.putPhotos([{ id: "ph1", entryId: "e4", blob: new Blob(["x"]), thumb: new Blob(["x"]), w: 1, h: 1, caption: "sunset on the pier", createdAt: "2026-12-01T10:00:00.000Z" }]);
    await db.put("entries", { ...(await db.get("entries", "e4")), photoIds: ["ph1"] });
  }, ROWS);
  await hard("#/");

  // ---- links as chips
  await c.check("[[page]], [[character]], unresolved and #theme render as chips and navigate", async () => {
    await hard("#/e/e2");
    const body = page.locator(".prose");
    assert((await body.locator("a.ref-page").innerText()) === "Job offer", "page chip");
    assert((await body.locator("span.ref-miss").innerText()) === "Nobody Yet" && !(await body.locator("span.ref-miss").getAttribute("href")), "unresolved is a muted span");
    assert((await body.locator("a.ref-theme").allInnerTexts()).join(" ") === "#job #commute", "theme chips");
    await body.locator("a.ref-theme", { hasText: "#commute" }).click();
    await page.getByRole("heading", { name: "#commute" }).waitFor();
    await hard("#/e/e2"); await page.locator("a.ref-page").click();
    await page.getByRole("heading", { name: "Job offer", level: 1 }).waitFor();
    await hard("#/e/e3"); await page.locator("a.ref-cast").click();
    await page.getByRole("heading", { name: "Asha", level: 1 }).waitFor();
    assert((await page.locator(".prose a.ref-page").innerText()) === "Job offer", "character note shows its [[page]] link");
  });
  await c.check("chips also render in fork answers, epilogue and the stored text stays plain", async () => {
    await hard("#/e/e1");
    assert((await page.locator("dd a.ref-cast", { hasText: "Asha" }).count()) === 1, "chip inside the fork");
    assert((await page.locator(".quote a.ref-theme").innerText()) === "#job", "chip in the moral");
    const raw = await page.evaluate(async () => (await (await import("/kissa/js/db.js")).get("entries", "e2")).body);
    assert(raw.includes("[[Job offer]]") && raw.includes("#job") && !raw.includes("<"), "stored as plain text");
  });

  // ---- picker
  await c.check("picker by keyboard: [[ lists characters and pages, arrows move, Enter inserts, Esc closes", async () => {
    await hard("#/e/e2/edit");
    const ta = page.locator("textarea").first();
    await ta.click(); await page.keyboard.press("Control+End"); await page.keyboard.type(" [[");
    const lb = page.getByRole("listbox", { name: "Suggestions" });
    await lb.waitFor();
    const opts = lb.getByRole("option");
    assert((await opts.count()) >= 3 && /Asha/.test(await opts.first().innerText()), "characters come first");
    assert((await ta.getAttribute("aria-expanded")) === "true" && (await opts.first().getAttribute("aria-selected")) === "true", "aria state");
    await page.keyboard.press("ArrowDown");
    assert((await opts.nth(1).getAttribute("aria-selected")) === "true" && (await ta.getAttribute("aria-activedescendant")) === (await opts.nth(1).getAttribute("id")), "ArrowDown moves");
    await page.keyboard.press("ArrowUp"); await page.keyboard.press("Enter");
    assert((await ta.inputValue()).endsWith(" [[Asha]]"), `inserted: ${await ta.inputValue()}`);
    assert(!(await lb.count()), "closes after choosing");
    await page.keyboard.type(" [[Har");
    await lb.waitFor(); assert(/Hard day/.test(await lb.innerText()) && !/Asha/.test(await lb.innerText()), "filtered by what is typed");
    await page.keyboard.press("Escape");
    assert(!(await lb.count()) && (await page.locator("form").count()) === 1, "Esc closes the list and keeps the form");
  });
  await c.check("picker by tap, and # offers existing themes", async () => {
    await hard("#/e/e2/edit");
    const ta = page.locator("textarea").first();
    await ta.click(); await page.keyboard.press("Control+End"); await page.keyboard.type(" [[Job");
    const lb = page.getByRole("listbox", { name: "Suggestions" });
    await lb.getByRole("option", { name: /Job offer/ }).click();
    assert((await ta.inputValue()).endsWith(" [[Job offer]]") && (await ta.evaluate((e) => document.activeElement === e)), "tap inserts and keeps focus");
    await page.keyboard.type(" #co");
    await lb.getByRole("option", { name: /#commute/ }).waitFor();
    await page.keyboard.press("Enter");
    assert((await ta.inputValue()).endsWith(" #commute "), `theme inserted: ${await ta.inputValue()}`);
    await ta.fill("word #zzz"); await page.waitForTimeout(100);
    assert(!(await lb.count()), "no list when nothing matches");
  });
  await c.check("picker ignores input during IME composition and works in the cast form and the moral field", async () => {
    await hard("#/e/e2/edit");
    const lb = page.getByRole("listbox", { name: "Suggestions" });
    await page.locator("textarea").first().evaluate((el) => {
      el.focus(); el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
      el.value = "x [[As"; el.setSelectionRange(6, 6); el.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true }));
    });
    await page.waitForTimeout(150);
    assert(!(await lb.count()), "list opened during composition");
    await page.locator("textarea").first().evaluate((el) => el.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true })));
    await lb.waitFor();
    await hard("#/cast/c-asha/edit");
    await page.locator("textarea").click(); await page.keyboard.press("Control+End"); await page.keyboard.type(" [[Har");
    await lb.waitFor(); await page.keyboard.press("Enter");
    assert((await page.locator("textarea").inputValue()).endsWith("[[Hard day]]"), "cast note");
    await hard("#/e/e1/review?moral=1");
    await page.locator("#moral").click(); await page.keyboard.press("Control+End"); await page.keyboard.type(" #co");
    await lb.waitFor();
  });
  await c.check("picker in Arabic (RTL): opens, is bidi-safe, inserts the title", async () => {
    await page.evaluate(async () => (await import("/kissa/js/db.js")).setSetting("lang", "ar"));
    await hard("#/e/e2/edit");
    const ta = page.locator("textarea").first();
    await ta.click(); await page.keyboard.press("Control+End"); await page.keyboard.type(" [[Job");
    const lb = page.getByRole("listbox"); await lb.waitFor();
    assert((await lb.getAttribute("dir")) === "auto" && (await page.evaluate(() => document.documentElement.dir)) === "rtl", "rtl list");
    const box = await lb.boundingBox(); assert(box.x >= 0 && box.x + box.width <= 392 + 1, "list inside the screen");
    await page.keyboard.press("Enter");
    assert((await ta.inputValue()).endsWith("[[Job offer]]"), "inserted");
    await page.evaluate(async () => (await import("/kissa/js/db.js")).setSetting("lang", "en"));
    await hard("#/");
  });

  // ---- backlinks
  await c.check("Mentioned in lists linking pages with snippets, newest first; hidden when empty", async () => {
    await hard("#/e/e1");
    const m = page.locator(".mentions");
    assert((await m.getByRole("heading", { name: "Mentioned in" }).count()) === 1, "heading");
    assert((await m.locator("a.mention").first().innerText()).includes("First week at work") && /Job offer/.test(await m.innerText()), "row with snippet");
    await hard("#/e/e4"); assert(!(await page.locator(".mentions").count()), "shown with nothing to show");
    await hard("#/cast/c-asha");
    const rows = await page.locator(".mentions a.mention .m-title").allInnerTexts();
    assert(rows.join("|") === "<img src=x onerror=alert(1)>|Hard day|Job offer", `cast mentions (newest first): ${rows}`);
    await page.locator(".mentions a.mention", { hasText: "Hard day" }).click();
    await page.getByRole("heading", { name: "Hard day", level: 1 }).waitFor();
  });

  // ---- theme page
  await c.check("theme page: count, dates, feel trend, kinds, people, forks, lessons, timeline", async () => {
    await hard("#/t/job");
    await page.getByRole("heading", { name: "#job", level: 1 }).waitFor();
    const head = await page.locator(".detail-head").innerText();
    assert(/3 pages/.test(head) && /2 Oct 2026 to 20 Nov 2026/.test(head), `header ${head}`);
    const sp = page.locator("svg.spark");
    assert((await sp.getAttribute("role")) === "img" && /Feel by month.*Oct 2026.*Nov 2026/.test(await sp.getAttribute("aria-label")), "sparkline label");
    assert((await sp.locator("circle").count()) === 2 && (await sp.locator("polyline").count()) === 1, "sparkline points");
    assert(/Fork in the road · 1/.test(await page.locator(".badge-row").innerText()), "kinds");
    assert((await page.locator(".chip", { hasText: "Asha · 2" }).count()) === 1, "people");
    assert(/Better than expected/.test(await page.locator(".badge[data-result]").innerText()), "decision result");
    assert(/Trust the slow yes/.test(await page.locator(".lesson-list").innerText()), "lessons");
    assert((await page.locator(".mention-list").last().locator("a.mention").count()) === 3, "timeline rows");
    await hard("#/t/%E0%A4"); await page.locator("#main").waitFor(); // a broken address must not break the app
    await hard("#/t/nothing-here");
    await page.getByRole("heading", { name: "No pages carry this thread yet." }).waitFor(); assert((await page.locator("h1").count()) === 1, "one h1");
  });
  await c.check("Threads list is reachable from Story and sorted by count", async () => {
    await hard("#/story");
    await page.getByRole("link", { name: /Threads/ }).click();
    await page.getByRole("heading", { name: "Threads", level: 1 }).waitFor();
    const rows = await page.locator(".mention .m-title").allInnerTexts();
    assert(rows[0] === "#job" && rows.includes("#commute"), `rows ${rows}`);
    await page.locator("a.mention", { hasText: "#job" }).click();
    await page.getByRole("heading", { name: "#job", level: 1 }).waitFor();
  });

  // ---- dossier
  await c.check("dossier: summary, people, threads, lessons, forks, timeline; reachable from search, theme and character", async () => {
    await hard("#/search"); await page.locator("#usq").fill("commute");
    await page.getByRole("link", { name: "Everything about “commute”" }).click();
    await page.getByRole("heading", { name: "What do I know about “commute”?", level: 1 }).waitFor();
    assert(/2 pages mention it, from 5 Nov 2026 to 1 Dec 2026/.test(await page.locator(".narrator").first().innerText()), "summary");
    await hard("#/ask/job");
    const t = await page.locator("main").innerText();
    assert(/People/.test(t) && /Threads/.test(t) && /Lessons/.test(t) && /Forks/.test(t) && /Pages/.test(t), "sections");
    assert((await page.locator(".chip", { hasText: "#commute · 1" }).count()) === 1 && (await page.locator(".chip", { hasText: "Asha" }).count()) === 1, "people and threads chips");
    assert((await page.locator("mark").count()) >= 3, "matches are highlighted in the timeline");
    await page.locator(".mention-list").last().locator("a.mention").first().click();
    await page.getByRole("heading", { level: 1 }).waitFor();
    await hard("#/t/job"); await page.getByRole("link", { name: "Everything about “job”" }).click();
    await page.getByRole("heading", { name: /What do I know about “job”/ }).waitFor();
    await hard("#/cast/c-asha"); await page.getByRole("link", { name: "Everything about “Asha”" }).click();
    assert((await page.locator(".mention-list").last().locator("a.mention").count()) >= 3, "Asha dossier");
    await hard("#/ask/zzzzqq"); await page.getByText("Your kissa has nothing about “zzzzqq” yet.").waitFor();
  });

  // ---- search
  await c.check("search: live results with highlighted matches, characters as results, nothing found", async () => {
    await hard("#/search");
    await page.locator("#usq").fill("commute");
    await page.locator("a.mention").first().waitFor();
    assert((await page.locator('[role=status]').first().innerText()).includes("2 results"), "count");
    assert((await page.locator("a.mention mark").first().innerText()).toLowerCase() === "commute", "highlight");
    await page.locator("#usq").fill("Asha"); await page.waitForTimeout(300);
    assert((await page.locator('a.mention[data-type="cast"]').count()) === 1 && /Character/.test(await page.locator('a.mention[data-type="cast"]').innerText()), "character result");
    await page.locator("#usq").fill("sunset"); await page.waitForTimeout(300);
    assert(/Garden walk/.test(await page.locator("a.mention").first().innerText()), "photo caption is searchable");
    await page.locator("#usq").fill("qqqzzz"); await page.waitForTimeout(300);
    assert(/Nothing found/.test(await page.locator("main").innerText()), "none");
  });
  await c.check("search filters: kind, person, thread, feel, dates, has photo, open loop", async () => {
    await hard("#/search");
    await page.locator("details.filters summary").click();
    const titles = async () => (await page.locator("ul.mention-list a.mention .m-title").allInnerTexts()).sort().join("|");
    const chip = (name) => page.locator("details.filters .chip", { hasText: name }).first();
    await page.locator("#usq").fill("job"); await page.waitForTimeout(300);
    assert((await titles()) === "Asha|First week at work|Garden walk|Hard day|Job offer", `job: ${await titles()}`);
    await chip("Asha").click(); await page.waitForTimeout(100);
    assert((await titles()) === "Asha|First week at work|Job offer", `person: ${await titles()}`);
    assert((await chip("Asha").getAttribute("aria-pressed")) === "true" && /Filters · 1 on/.test(await page.locator("details.filters summary").innerText()), "pressed state and count");
    await chip("#commute").click(); await page.waitForTimeout(100);
    assert((await titles()) === "First week at work", `thread: ${await titles()}`);
    await page.getByRole("button", { name: "Clear filters" }).click(); await page.locator("#usq").fill("");
    await page.getByRole("button", { name: "Great" }).click(); await page.waitForTimeout(200);
    assert((await titles()) === "Garden walk", `feel: ${await titles()}`);
    await page.getByRole("button", { name: "Clear filters" }).click();
    await page.locator("#usd-from").fill("2026-11-10"); await page.waitForTimeout(200);
    assert((await titles()) === "<img src=x onerror=alert(1)>|Garden walk|Hard day|Pending fork", `from: ${await titles()}`);
    await page.locator("#usd-to").fill("2026-11-30"); await page.waitForTimeout(200);
    assert((await titles()) === "Hard day", `to: ${await titles()}`);
    await page.getByRole("button", { name: "Clear filters" }).click();
    await page.getByRole("button", { name: "Has a photo" }).click(); await page.waitForTimeout(200);
    assert((await titles()) === "Garden walk", `photo: ${await titles()}`);
    await page.getByRole("button", { name: "Clear filters" }).click();
    await page.getByRole("button", { name: "Open loops" }).click(); await page.waitForTimeout(200);
    assert((await titles()) === "Pending fork", `open loop: ${await titles()}`);
    await page.getByRole("button", { name: "Clear filters" }).click();
    await page.locator("details.filters .fgroup", { hasText: "Kind" }).locator(".chip").first().click(); await page.waitForTimeout(200);
    assert((await page.locator("ul.mention-list a.mention").count()) >= 1, "kind filter lists pages");
  });
  await c.check("recent searches (last 8, as a string setting) and saved searches", async () => {
    await hard("#/search");
    for (const w of ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "commute"]) { await page.locator("#usq").fill(w); await page.locator("#usq").press("Enter"); await page.waitForTimeout(60); }
    const stored = await page.evaluate(async () => (await import("/kissa/js/db.js")).getSetting("recentSearches"));
    assert(typeof stored === "string" && JSON.parse(stored).length === 8 && JSON.parse(stored)[0] === "commute", `recent ${stored}`);
    await hard("#/search");
    const recent = page.locator("section", { has: page.getByRole("heading", { name: "Recent searches" }) }).locator(".chip");
    const chips = await recent.allInnerTexts();
    assert(chips[0] === "commute" && chips.length === 8 && !chips.includes("alpha"), `recent chips ${chips}`);
    await recent.filter({ hasText: "commute" }).click();
    assert((await page.locator("#usq").inputValue()) === "commute" && (await page.locator("a.mention").count()) === 2, "a recent search runs again");
    await page.getByRole("button", { name: "Save this search" }).click();
    await page.getByText("Search saved").waitFor();
    assert(typeof (await page.evaluate(async () => (await import("/kissa/js/db.js")).getSetting("savedSearches"))) === "string", "saved as a string");
    await hard("#/search");
    await page.locator(".saved .chip", { hasText: "commute" }).click();
    assert((await page.locator("#usq").inputValue()) === "commute" && (await page.locator("a.mention").count()) === 2, "a saved search restores");
    await hard("#/search");
    await page.getByRole("button", { name: "Remove “commute”" }).click();
    await page.locator(".saved").waitFor({ state: "detached" });
  });

  // ---- related
  await c.check("related pages: up to 5, with the reason", async () => {
    await hard("#/e/e2");
    const rel = page.locator(".related");
    await rel.getByRole("heading", { name: "Related pages" }).waitFor();
    const n = await rel.locator("a.mention").count();
    assert(n >= 1 && n <= 5, `count ${n}`);
    const first = await rel.locator("a.mention").first().innerText();
    assert(/Shares Asha, #job/.test(first), `reason: ${first}`);
    await rel.locator("a.mention").first().click();
    await page.getByRole("heading", { level: 1 }).waitFor();
  });

  // ---- XSS
  await c.check("XSS: a title <img onerror> and a [[<script>]] ref stay inert text everywhere", async () => {
    for (const h of ["#/e/e5", "#/story", "#/cast/c-asha", "#/search", "#/ask/script", "#/ask/img", "#/t/script", "#/print/2026", "#/e/e5/edit"]) {
      await hard(h);
      if (h === "#/search") { await page.locator("#usq").fill("script"); await page.waitForTimeout(300); }
      assert(!(await page.locator('main [onerror], main script, main img[src="x"]').count()), `element created on ${h}`);
      assert(!(await page.evaluate(() => window.__pwned)), "script ran");
    }
    await hard("#/e/e5");
    assert((await page.locator("h1").innerText()) === "<img src=x onerror=alert(1)>", "title as text");
    const miss = page.locator("span.ref-miss"); assert((await miss.innerText()) === "<script>", "the ref label as text");
    assert(!dialogs.length, `a dialog opened: ${dialogs}`);
    await hard("#/search"); await page.locator("#usq").fill("img"); await page.waitForTimeout(300);
    assert((await page.locator("a.mention mark").count()) >= 1 && !(await page.locator('main [onerror], main img[src="x"]').count()), "highlight of hostile text is inert");
  });

  // ---- index lifecycle
  await c.check("the search index is cached, and rebuilt after a page, character or photo-caption write", async () => {
    const r = await page.evaluate(async () => {
      const k = await import("/kissa/js/knowledge.js"), db = await import("/kissa/js/db.js"), core = await import("/kissa/js/core.js"), S = await import("/kissa/js/search.js");
      const find = async (q) => S.query(await k.searchIndex(), q).length;
      const a = await k.searchIndex(), same = a === (await k.searchIndex());
      const out = { same, before: await find("zebra") };
      await core.saveEntry({ title: "Zoo", kind: "event", date: "2026-12-05", body: "saw a zebra" });
      out.page = await find("zebra");
      await core.saveCast({ name: "Zebulon", type: "person" });
      out.cast = await find("zebulon");
      await db.putPhotos([{ id: "ph2", entryId: "e3", blob: new Blob(["x"]), thumb: new Blob(["x"]), w: 1, h: 1, caption: "quokka selfie", createdAt: "2026-12-01T10:00:00.000Z" }]);
      out.photo = await find("quokka");
      await db.del("entries", "e3"); core.store.entries = core.store.entries.filter((e) => e.id !== "e3");
      out.gone = await find("quokka");
      return out;
    });
    assert(r.same && r.before === 0 && r.page === 1 && r.cast === 1 && r.photo === 1 && r.gone === 0, JSON.stringify(r));
  });
}

/** 2000 pages: the index builds once, queries and related stay fast, no sideways scroll. */
export async function threadsPerfGroup(c, { assert, book }) {
  const { page } = c;
  await c.fresh();
  await page.evaluate(async (b) => { const db = await import("/kissa/js/db.js"); await db.importBackup(b, { mode: "replace" }); }, book);
  await page.reload(); await page.locator("#main").waitFor();
  await c.check("2000 pages: index build, query and related stay within budget", async () => {
    const r = await page.evaluate(async () => {
      const k = await import("/kissa/js/knowledge.js"), L = await import("/kissa/js/links.js"), S = await import("/kissa/js/search.js"), C = await import("/kissa/js/core.js");
      const ms = (f) => { const t = performance.now(); f(); return performance.now() - t; };
      const t0 = performance.now(); const idx = await k.searchIndex(); const build = performance.now() - t0;
      let q = 0; for (const w of ["d", "de", "det", "deta", "detai", "detail"]) q = Math.max(q, ms(() => S.query(idx, w, null, 31)));
      return { n: C.store.entries.length, build, q, g: ms(() => k.graph()), rel: ms(() => L.related(C.store.entries[7].id, C.store.entries, C.store.cast, 5)), again: ms(() => k.graph()) };
    });
    assert(r.n >= 2000 && r.build < 1500 && r.q < 120 && r.g < 600 && r.rel < 400 && r.again < 5, JSON.stringify(r));
    const t = Date.now(); await page.goto((await page.url()).split("#")[0] + "#/search"); await page.locator("#usq").fill("details"); await page.locator("a.mention").first().waitFor();
    assert(Date.now() - t < 2500, `search screen ${Date.now() - t}ms`);
  });
}
