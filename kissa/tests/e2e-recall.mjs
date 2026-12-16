// Kissa 2.2 "Keep what you learn": e2e cases (rules book: promote, add, edit, merge, retire; the "Still true?" card on a mocked clock;
// calibration; the "Second thoughts" kind; search, print and backup of rules). Called by e2e.mjs: recallGroup(c, { APP, assert }).

const PAGES = [
  { id: "p1", title: "Job offer", kind: "decision", date: "2026-05-01", decision: { options: "Go or stay", chose: "Go", why: "Gut", expect: "A bit scary, mostly good", confidence: 80 }, review: { result: "better", what: "Went well.", lesson: "Sleep on big decisions", again: "yes", turned: "yes", at: "2026-06-01T10:00:00.000Z" } },
  { id: "p2", title: "Burnt the toast", kind: "oops", date: "2026-05-05", reframe: "Now it is a story.", review: { result: "mixed", what: "Smoke alarm", lesson: "Watch the toaster", again: "no", at: "2026-06-02T10:00:00.000Z" } },
  { id: "p3", title: "Why is the sea salty?", kind: "question", date: "2026-05-10", answer: { text: "Rivers carry minerals down to it.", at: "2026-05-11T10:00:00.000Z" } },
  { id: "p4", title: "Plain day", kind: "event", date: "2026-06-08" },
];
const DAY = "2026-06-10";

export async function recallGroup(c, { APP, assert }) {
  const { page } = c;
  page.on("dialog", (d) => d.dismiss());
  const hard = async (hash, day = DAY) => { await page.clock.setFixedTime(new Date(`${day}T10:00:00`)); await page.goto("about:blank"); await page.goto(APP + hash); await page.locator("#main h1").first().waitFor(); await page.waitForTimeout(300); };
  const db = (fn, arg) => page.evaluate(`(async () => { const db = await import("/kissa/js/db.js"); return (${fn.toString()})(db, ${JSON.stringify(arg ?? null)}); })()`);
  const rules = () => db((d) => d.all("rules"));
  const press = (loc) => loc.dispatchEvent("click");
  const fresh = async (rows = PAGES, rs = []) => {
    await page.clock.setFixedTime(new Date(`${DAY}T10:00:00`));
    await c.fresh();
    await db(async (d, [es, rs]) => { await d.clearAll(); await d.setSetting("seenIntro", true); for (const e of es) await d.put("entries", e); for (const r of rs) await d.put("rules", r); }, [rows, rs]);
  };
  const R = (id, text, due, extra = {}) => ({ id, text, sources: [], status: "active", recall: { box: 0, due, n: 0 }, ...extra });

  // ---- promote
  await fresh();
  await hard("#/e/p1");
  await c.check("promote: one tap on a moral makes it a rule, and the page then links to it", async () => {
    await press(page.getByRole("button", { name: "Make it a rule" }));
    await page.locator(".toast", { hasText: "Added to your rules." }).waitFor();
    await page.getByRole("link", { name: "In your rules" }).waitFor();
    const rs = await rules();
    assert(rs.length === 1 && rs[0].text === "Sleep on big decisions" && rs[0].status === "active", JSON.stringify(rs));
    assert(JSON.stringify(rs[0].sources) === JSON.stringify([{ id: "p1", field: "lesson" }]), "source page");
    assert(rs[0].recall.due === "2026-06-11" && rs[0].recall.box === 0, `first card is tomorrow: ${JSON.stringify(rs[0].recall)}`);
    await hard("#/e/p1");
    assert((await page.getByRole("button", { name: "Make it a rule" }).count()) === 0 && (await page.getByRole("link", { name: "In your rules" }).count()) >= 1, "promoted state survives a reload");
    assert(/Rules from this page/i.test(await page.locator("main").innerText()), "rules from this page block");
  });
  await c.check("promote: the reframe on another page can become a rule too, and shows where it came from", async () => {
    await hard("#/e/p2");
    await press(page.getByRole("button", { name: "Make it a rule" }).first());
    await page.locator(".toast", { hasText: "Added to your rules." }).waitFor();
    await hard("#/rules");
    const cards = page.locator("li.rule:not(.retired)");
    assert((await cards.count()) === 2, "two rules");
    const mine = cards.filter({ hasText: "Sleep on big decisions" });
    assert((await mine.locator("a.mention", { hasText: "Job offer" }).count()) === 1, "came-from row links the page");
    await mine.locator("a.mention").click();
    await page.getByRole("heading", { name: "Job offer", level: 1 }).waitFor();
  });

  // ---- add, edit, delete
  await fresh();
  await hard("#/rules");
  await c.check("add: a rule by hand; empty text is refused kindly; it appears with 'Written by hand'", async () => {
    assert(/No rules yet/.test(await page.locator("main").innerText()), "empty state");
    await press(page.locator("#rule-add"));
    const dlg = page.locator("dialog[open]");
    await dlg.getByRole("button", { name: "Save" }).click();
    await dlg.getByText("Write the rule first.").waitFor();
    await dlg.locator("#rule-text").fill("Call Mum on Sundays <img src=x onerror=window.__pwned=1>");
    await dlg.getByRole("button", { name: "Save" }).click();
    await page.locator("li.rule").waitFor();
    assert((await page.locator("li.rule .quote").innerText()).startsWith("Call Mum on Sundays <img"), "text shown as text");
    assert(!(await page.evaluate(() => window.__pwned)) && (await page.locator("li.rule img").count()) === 0, "no html from rule text");
    assert(/Written by hand/.test(await page.locator("li.rule").innerText()) && /Comes back on/.test(await page.locator("li.rule").innerText()), "byhand and next card");
  });
  await c.check("edit: the text changes, the schedule and sources stay", async () => {
    const before = (await rules())[0];
    await press(page.locator("li.rule").getByRole("button", { name: "Edit" }));
    await page.locator("dialog[open] #rule-text").fill("Call Mum on Saturdays");
    await page.locator("dialog[open]").getByRole("button", { name: "Save" }).click();
    await page.locator("li.rule .quote", { hasText: "Saturdays" }).waitFor();
    const after = (await rules())[0];
    assert(after.id === before.id && after.text === "Call Mum on Saturdays" && JSON.stringify(after.recall) === JSON.stringify(before.recall), JSON.stringify(after));
  });
  await c.check("remove: asks first, and the pages it came from stay", async () => {
    await press(page.locator("li.rule").getByRole("button", { name: "Remove" }));
    await page.locator("dialog[open]").getByRole("heading", { name: "Remove this rule?" }).waitFor();
    await press(page.locator("dialog[open]").getByRole("button", { name: "Remove" }));
    await page.locator(".empty", { hasText: "No rules yet" }).waitFor();
    assert((await rules()).length === 0, "rule gone");
  });

  // ---- merge
  await fresh(PAGES, [R("ra", "Sleep on big decisions", "2026-06-20", { sources: [{ id: "p1", field: "lesson" }], createdAt: "2026-06-01T10:00:00.000Z" }), R("rb", "Watch the toaster", "2026-06-25", { sources: [{ id: "p2", field: "lesson" }, { id: "p1", field: "lesson" }], createdAt: "2026-06-02T10:00:00.000Z" })]);
  await hard("#/rules");
  await c.check("merge: two rules become one with both source pages kept; the other is gone", async () => {
    await press(page.locator("li.rule", { hasText: "Sleep on big decisions" }).getByRole("button", { name: "Merge" }));
    const dlg = page.locator("dialog[open]");
    await dlg.getByRole("heading", { name: "Merge two rules" }).waitFor();
    assert(await dlg.getByRole("radio").first().isChecked() && /Watch the toaster/.test(await dlg.innerText()), "other rule preselected");
    await dlg.locator("#merge-text").fill("Sleep on it, and watch the toaster");
    await dlg.getByRole("button", { name: "Merge", exact: true }).click();
    await page.locator("li.rule").filter({ hasText: "and watch the toaster" }).waitFor();
    const rs = await rules();
    assert(rs.length === 1 && rs[0].id === "ra" && rs[0].text === "Sleep on it, and watch the toaster", JSON.stringify(rs));
    assert(JSON.stringify(rs[0].sources) === JSON.stringify([{ id: "p1", field: "lesson" }, { id: "p2", field: "lesson" }]), `sources ${JSON.stringify(rs[0].sources)}`);
    assert((await page.locator("li.rule a.mention").count()) === 2, "both source pages listed");
  });

  // ---- retire
  await fresh(PAGES, [R("ra", "Sleep on big decisions", "2026-06-20", { sources: [{ id: "p1", field: "lesson" }] }), R("rb", "Always take the early train", "2026-06-25")]);
  await hard("#/rules");
  await c.check("retire: 'Changed my mind' with the page that changed it moves the rule to 'Rules I outgrew' and links the page", async () => {
    await press(page.locator("li.rule", { hasText: "Always take the early train" }).getByRole("button", { name: "Changed my mind" }));
    const dlg = page.locator("dialog[open]");
    await dlg.getByRole("heading", { name: "Changed your mind?" }).waitFor();
    await dlg.locator("select").selectOption("p4");
    await dlg.getByRole("button", { name: "Just retire it" }).click();
    const out = page.locator(".outgrew");
    await out.getByRole("heading", { name: "Rules I outgrew" }).waitFor();
    assert(/Always take the early train/.test(await out.innerText()) && /Changed my mind on/.test(await out.innerText()), "listed with its date");
    assert((await out.locator("a.mention", { hasText: "Plain day" }).count()) === 1, "links the page that changed it");
    const r = (await rules()).find((x) => x.id === "rb");
    assert(r.status === "retired" && r.changedBy === "p4" && r.retiredAt === DAY && !r.recall, JSON.stringify(r));
    assert((await page.locator("li.rule:not(.retired)").count()) === 1, "one rule left in the book");
  });
  await c.check("retire: 'Write it down' opens a Second thoughts page with the rule as 'before'; saving it retires the rule", async () => {
    await press(page.locator("li.rule", { hasText: "Sleep on big decisions" }).getByRole("button", { name: "Changed my mind" }));
    await page.locator("dialog[open]").getByRole("link", { name: "Write it down" }).click();
    await page.getByRole("heading", { name: "Write a page" }).waitFor();
    assert((await page.locator('input[name^="kind"][value="belief"]').isChecked()), "kind is Second thoughts");
    const before = page.getByLabel("I used to think…");
    assert((await before.inputValue()) === "Sleep on big decisions", "before is prefilled");
    assert((await page.getByLabel("A rule this retires", { exact: false }).locator("option:checked").innerText()) === "Sleep on big decisions", "rule is linked");
    await page.locator("main input[type=text]").first().fill("Some decisions are better quick");
    await page.getByLabel("Now I think…").fill("Small ones should not wait a night");
    await press(page.getByRole("button", { name: "Save" }));
    await page.waitForFunction(() => location.hash === "#/");
    const rs = await rules(), bp = await db((d) => d.all("entries").then((a) => a.find((e) => e.kind === "belief")));
    await hard(`#/e/${bp.id}`);
    const r = rs.find((x) => x.id === "ra");
    assert(r.status === "retired" && r.changedBy === bp.id, JSON.stringify(r));
    assert(bp.belief.before === "Sleep on big decisions" && bp.belief.after === "Small ones should not wait a night" && bp.belief.ruleId === "ra", JSON.stringify(bp.belief));
    const text = await page.locator("main").innerText();
    assert(/I used to think/i.test(text) && /Now I think/i.test(text) && /Retires the rule/i.test(text), "page shows before, after and the rule");
    assert(/🧭/.test(await page.locator(".detail-head .badge").first().innerText()), "kind badge");
    await hard("#/rules");
    const out = page.locator(".outgrew");
    assert((await out.locator("li.rule").count()) === 2 && (await out.locator("a.mention", { hasText: "Some decisions are better quick" }).count()) === 1, "both outgrown rules, the new one links its page");
  });

  // ---- the "Still true?" card on a mocked clock
  const due = (id, text, day, extra = {}) => R(id, text, day, extra);
  await fresh([PAGES[3]], [due("r1", "Sleep on big decisions", "2026-06-10", { sources: [{ id: "p1", field: "lesson" }], createdAt: "2026-06-01T10:00:00.000Z" }), due("r2", "Drink water first", "2026-06-10", { createdAt: "2026-06-02T10:00:00.000Z" }), due("r3", "Not due yet", "2026-06-30")]);
  await c.check("resurfacing: nothing due, nothing shown", async () => {
    await hard("#/", "2026-06-09");
    assert((await page.locator(".recall-card").count()) === 0, "a card with nothing due");
  });
  await c.check("resurfacing: one card, no guilt words, Yes moves the rule up a step and the card goes", async () => {
    await hard("#/");
    const card = page.locator(".recall-card");
    assert((await card.count()) === 1, "exactly one card");
    const txt = await card.innerText();
    assert(/Still true\?/.test(txt) && /Sleep on big decisions|Drink water first/.test(txt), txt);
    assert(!/streak|missed|overdue|behind|guilt|late|catch up|don't break/i.test(txt), `guilt wording: ${txt}`);
    for (const b of ["Yes", "Changed my mind", "Not sure", "Not today"]) assert((await card.getByRole("button", { name: b }).count()) === 1, `button ${b}`);
    const id = await card.evaluate(() => 1) && (await rules()).find((r) => txt.includes(r.text)).id;
    await press(card.locator("#recall-yes"));
    await page.waitForFunction(() => !document.querySelector(".recall-card"));
    const r = (await rules()).find((x) => x.id === id);
    assert(r.recall.box === 1 && r.recall.due === "2026-06-13" && r.recall.n === 1, JSON.stringify(r.recall));
  });
  await c.check("resurfacing: one a day. The other due rule waits until tomorrow, even after a reload", async () => {
    await hard("#/");
    assert((await page.locator(".recall-card").count()) === 0, "second card on the same day");
    await hard("#/", "2026-06-11");
    assert((await page.locator(".recall-card").count()) === 1, "tomorrow's card");
  });
  await c.check("resurfacing: Not sure repeats the same step; Not today only skips (the schedule is untouched)", async () => {
    const card = page.locator(".recall-card");
    await press(card.locator("#recall-unsure"));
    await page.waitForFunction(() => !document.querySelector(".recall-card"));
    const rs = await rules();
    const touched = rs.filter((r) => r.recall && r.recall.due === "2026-06-12" && r.recall.box === 0);
    assert(touched.length === 1, `same step again (1 day): ${JSON.stringify(rs.map((r) => r.recall))}`);
    await hard("#/", "2026-06-12");
    assert((await page.locator(".recall-card").count()) === 1, "next day card");
    const snap = JSON.stringify(await rules());
    await press(page.locator("#recall-skip"));
    await page.waitForFunction(() => !document.querySelector(".recall-card"));
    assert(JSON.stringify(await rules()) === snap, "skip changed the schedule");
    await hard("#/", "2026-06-12");
    assert((await page.locator(".recall-card").count()) === 0, "skipped card came back the same day");
    assert((await db((d) => d.getSetting("recallDay"))) === "2026-06-12", "the day is remembered");
  });
  await c.check("resurfacing: a solved mystery comes back; Changed my mind opens a Second thoughts page with the answer as 'before'", async () => {
    await fresh([PAGES[2], PAGES[3]], []);
    await hard("#/", "2026-06-12"); // the answer was written on 2026-05-11: due long ago
    const card = page.locator(".recall-card");
    assert((await card.count()) === 1 && /Why is the sea salty\?|Rivers carry minerals/.test(await card.innerText()), "mystery card");
    await press(card.locator("#recall-changed"));
    await page.getByRole("heading", { name: "Write a page" }).waitFor();
    assert((await page.getByLabel("I used to think…").inputValue()) === "Rivers carry minerals down to it.", "before = the answer");
    const q = await db((d) => d.get("entries", "p3"));
    assert(q.recall.box === 0 && q.recall.due === "2026-06-13", `restarts: ${JSON.stringify(q.recall)}`);
    await hard("#/", "2026-06-12");
    assert((await page.locator(".recall-card").count()) === 0, "answered cards do not come back the same day");
  });
  await c.check("resurfacing: Changed my mind on a rule offers the choice; Just retire counts as today's card", async () => {
    await fresh([PAGES[3]], [due("r1", "Sleep on big decisions", "2026-06-10")]);
    await hard("#/");
    await press(page.locator("#recall-changed"));
    const dlg = page.locator("dialog[open]");
    await dlg.getByRole("heading", { name: "Changed your mind?" }).waitFor();
    await dlg.getByRole("button", { name: "Just retire it" }).click();
    await page.waitForFunction(() => !document.querySelector(".recall-card"));
    assert((await rules())[0].status === "retired", "retired");
    assert((await db((d) => d.getSetting("recallDay"))) === DAY, "day remembered");
  });

  // ---- calibration
  await fresh([
    ...[["y1", "yes"], ["y2", "yes"], ["y3", "yes"], ["n1", "no"]].map(([id, turned]) => ({ id: `c${id}`, title: `Fork ${id}`, kind: "decision", date: "2026-05-01", decision: { confidence: 80 }, review: { result: "better", turned, at: "2026-05-20T10:00:00.000Z" } })),
    { id: "cp", title: "Fork partly", kind: "decision", date: "2026-05-02", decision: { confidence: 60 }, review: { result: "mixed", turned: "partly", at: "2026-05-20T10:00:00.000Z" } },
    { id: "cu", title: "Fork unanswered", kind: "decision", date: "2026-05-02", decision: { confidence: 70 } },
    { id: "cx", title: "Fork no confidence", kind: "decision", date: "2026-05-02", review: { result: "better", turned: "yes", at: "2026-05-20T10:00:00.000Z" } },
  ], []);
  await c.check("calibration: a sentence per confidence level, 'partly' counts half, levels with no answers are hidden", async () => {
    await hard("#/calibration");
    const lines = await page.locator(".cal-lines li").allInnerTexts();
    assert(JSON.stringify(lines) === JSON.stringify(["When you're 60% sure you're right 0.5 of 1 time.", "When you're 80% sure you're right 3 of 4 times."]), JSON.stringify(lines));
    assert((await page.locator(".cal-bars li").count()) === 2 && !/70%/.test(await page.locator("main").innerText()), "70% bucket hidden");
    assert((await page.locator(".cal-bars").getAttribute("aria-hidden")) === "true" && /A “Partly” counts as half/.test(await page.locator("main").innerText()), "text equivalent and the rule for partly");
    const w = await page.locator(".cal-bars li").nth(1).evaluate((li) => getComputedStyle(li).getPropertyValue("--v"));
    assert(w.trim() === "0.75", `bar value ${w}`);
  });
  await fresh([], []);
  await c.check("calibration: an encouraging empty state", async () => {
    await hard("#/calibration");
    const txt = await page.locator("main").innerText();
    assert(/Nothing to compare yet/.test(txt) && /Your first answer starts the picture/.test(txt) && !/\b0%|NaN/.test(txt), txt);
  });
  await c.check("forks take a prediction and a confidence, and the epilogue asks 'Did it turn out as you expected?'", async () => {
    await hard("#/new?kind=decision");
    await page.locator("main input[type=text]").first().fill("Take the other road?");
    await page.getByLabel("I expect…").fill("A longer walk, a nicer view");
    await press(page.locator('input[name="confidence"][value="90"]'));
    await press(page.getByRole("button", { name: "Save" }));
    await page.waitForFunction(() => location.hash === "#/");
    const e = await db((d) => d.all("entries").then((a) => a.find((x) => x.title === "Take the other road?")));
    assert(e.decision.expect === "A longer walk, a nicer view" && e.decision.confidence === 90, JSON.stringify(e.decision));
    await hard(`#/e/${e.id}`);
    assert(/How sure I was/i.test(await page.locator("main").innerText()) && /90%/.test(await page.locator("main").innerText()), "page shows how sure");
    await hard(`#/e/${e.id}/review`);
    await page.getByText("Did it turn out as you expected?").waitFor();
    await press(page.locator('input[name="turned"][value="partly"]'));
    await press(page.getByRole("button", { name: "Save" }));
    await page.locator("main h1", { hasText: "Take the other road?" }).waitFor();
    assert((await db((d, id) => d.get("entries", id).then((x) => x.review.turned), e.id)) === "partly", "turned saved");
    assert(/Did it turn out as you expected\? Partly/.test(await page.locator("main").innerText()), "shown on the page");
    await hard("#/calibration");
    assert(/When you're 90% sure you're right 0.5 of 1 time\./.test(await page.locator("main").innerText()), "counted");
  });

  // ---- the Second thoughts kind, search, print, backup
  await fresh(PAGES, [R("ra", "Sleep on big decisions", "2026-06-20", { sources: [{ id: "p1", field: "lesson" }] }), R("rb", "Always take the early train", "2026-06-25", { status: "retired", retiredAt: "2026-06-05", changedBy: "p4", recall: undefined })]);
  await c.check("the kind picker offers Second thoughts in 'In your head', with its own hint", async () => {
    await hard("#/new");
    const opt = page.locator('.kind-opt[data-kind="belief"]');
    assert((await opt.count()) === 1 && /🧭/.test(await opt.innerText()) && /Second thoughts/.test(await opt.innerText()), "option");
    assert((await page.locator('.kgroup[data-group="mind"] .kind-opt[data-kind="belief"]').count()) === 1, "in the mind group");
    await press(opt.locator("input"));
    assert(/what you used to think/i.test(await page.locator(".hint").first().innerText()), "hint");
  });
  await c.check("search finds rules (current and outgrown) and opens the rules book at that rule", async () => {
    await hard("#/search?q=train");
    const row = page.locator("a.mention[data-type=rule]");
    assert((await row.count()) === 1 && /Rule/.test(await row.innerText()), "rule row");
    await row.click();
    await page.getByRole("heading", { name: "Rules I live by" }).waitFor();
    assert((await page.locator('li.rule[data-focus="true"]').count()) === 1, "the rule is highlighted");
  });
  await c.check("print: 'Rules I live by' and 'Rules I outgrew' are the last pages of the book", async () => {
    await hard("#/print/2026");
    const heads = await page.locator(".p-book > section > h2, .p-book .p-rules h2").allInnerTexts();
    const last = await page.locator(".p-book > :last-child").getAttribute("class");
    assert(last === "p-rules" && /Rules I live by/.test(await page.locator(".p-rules").innerText()) && /Rules I outgrew/.test(await page.locator(".p-rules").innerText()), `last section ${last} / ${heads}`);
    assert(/Sleep on big decisions/.test(await page.locator(".p-rules ol").first().innerText()) && /Job offer/.test(await page.locator(".p-rules ol").first().innerText()), "rule with its pages");
  });
  await c.check("backup: rules are in the file (schema 3), survive Replace, and an older file without rules still restores", async () => {
    await hard("#/");
    const r = await db(async (d) => {
      const out = await d.exportBackup();
      const plain = await d.exportBackup({ photos: true });
      await d.clearAll();
      await d.importBackup(out, { mode: "replace" });
      const back = await d.all("rules");
      const old = { app: "kissa", schema: 1, entries: out.entries, cast: [], settings: [] };
      const res = await d.importBackup(old, { mode: "merge" });
      return { schema: out.schema, photoSchema: plain.schema, n: out.rules.length, back: back.map((x) => `${x.id}:${x.status}:${x.changedBy || ""}`).sort(), kept: (await d.all("rules")).length, res };
    });
    assert(r.schema === 3 && r.photoSchema === 3 && r.n === 2 && r.back.join() === "ra:active:,rb:retired:p4" && r.kept === 2 && r.res.rules === 0, JSON.stringify(r));
    const none = await db(async (d) => { await d.clearAll(); return (await d.exportBackup()).schema; });
    assert(none === 1, `no rules: the old file format exactly (schema ${none})`);
  });
  await fresh();
  await c.check("the Protagonist tab links to the rules and to calibration", async () => {
    await hard("#/you");
    await page.locator("#rules-card").getByRole("link", { name: "Open" }).click();
    await page.getByRole("heading", { name: "Rules I live by", level: 1 }).waitFor();
    await page.getByRole("link", { name: "How sure was I?" }).click();
    await page.getByRole("heading", { name: "How sure was I?", level: 1 }).waitFor();
  });
}
