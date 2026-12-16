// Upgrade lab: a real service worker, a previous release served first, then the current tree under the same origin.
// Checks: update toast -> Reload -> new VERSION active in <= 2 loads, data intact, old caches deleted, offline still works, no errors.
// Also: a 1.0.x book jumps straight to the current version. Run: node kissa/tests/upgrade.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { serve, launch, openPage, boot, quick, settle, makeBook, loadBook, ROOT, tmpdir, reporter, assert } from "./lab.mjs";

const R = reporter("upgrade");
const verOf = (src) => (src.match(/VERSION = "([^"]+)"/) || [])[1];
const CURRENT = verOf(fs.readFileSync(path.join(ROOT, "kissa/sw.js"), "utf8"));
const git = (...a) => execFileSync("git", a, { cwd: ROOT, maxBuffer: 1 << 28 });

/** The newest commit on this branch whose kissa/sw.js has another VERSION (or, with `match`, a VERSION starting with it), extracted to a temp tree. */
function release(match) {
  const commits = git("log", "--format=%h", "--", "kissa/sw.js").toString().trim().split("\n");
  for (const c of commits) {
    let v; try { v = verOf(git("show", `${c}:kissa/sw.js`).toString()); } catch { continue; }
    if (match ? v.startsWith(match) : v !== CURRENT) {
      const dir = tmpdir(`rel-${v}`);
      const tar = git("archive", c, "kissa");
      execFileSync("tar", ["-x", "-C", dir], { input: tar });
      return { dir, version: v, commit: c };
    }
  }
  return null;
}
const PREV = (() => { try { return release(); } catch { return null; } })();
const OLD = (() => { try { return release("1.0."); } catch { return null; } })();

const browser = await launch();

async function scenario(label, rel, mode) {
  if (!rel) { R.bad(`${label}: previous release available from git`, "git history missing (shallow clone?)"); return; }
  const srv = await serve(rel.dir);
  const { context, page, issues } = await openPage(browser, srv.origin, { sw: "allow", day: "2026-06-15", seed: 2 });
  let loads = 0;
  const hookLoads = (p) => p.on("load", () => { loads++; }); hookLoads(page);
  const title = (s) => `${label} (${rel.version} -> ${CURRENT}): ${s}`;
  try {
    await boot(page, srv.app);
    await quick(page, "Written on the old version");
    await quick(page, "Should I stay or go?");
    await loadBook(page, makeBook({ pages: 12, seed: 4, endDay: "2026-06-14" }), { reload: false }).catch(() => {}); // a 1.0 importer has no mode/normalize differences that matter
    await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); await db.put("entries", { title: "Written on the old version", kind: "event", date: "2026-06-15" }); });
    const before = await page.evaluate(async () => { const db = await import("/kissa/js/db.js"); return (await db.all("entries")).map((e) => e.title).sort(); });
    assert(before.length >= 3, `seed failed (${before.length})`);
    await page.reload(); await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 10000 });
    const oldVer = await page.evaluate(async () => (await import("/kissa/js/changelog.js")).VERSION);
    assert(oldVer === rel.version, `old tree reports ${oldVer}`);
    // offline on the old version
    await context.setOffline(true); await page.reload(); await page.locator("#main").waitFor(); await context.setOffline(false);
    R.ok(title("old release installed, offline works"));

    // swap the server to the current tree, count loads until the new version is active
    srv.setRoot(ROOT); loads = 0; issues.length = 0;
    let p = page;
    await p.reload(); // load 1: the browser finds the new sw.js, installs it, offers the update
    if (mode === "toast") {
      await p.locator(".toast button", { hasText: "Reload" }).waitFor({ timeout: 15000 });
      const nav = p.waitForEvent("load", { timeout: 15000 });
      await p.locator(".toast button", { hasText: "Reload" }).click();
      await nav; // load 2: controllerchange -> reload
    } else { // close the tab, open a new one
      await p.locator(".toast button", { hasText: "Reload" }).waitFor({ timeout: 15000 });
      await p.close(); await new Promise((r) => setTimeout(r, 1200));
      p = await context.newPage(); hookLoads(p);
      p.on("pageerror", (e) => issues.push(`page error: ${e.message}`)); p.on("console", (m) => { if (m.type() === "error") issues.push(`console error: ${m.text()}`); });
      await p.goto(srv.app); // load 2
    }
    await p.locator("#main").waitFor();
    const active = async () => p.evaluate(async () => ({ v: (await import("/kissa/js/changelog.js")).VERSION, caches: await caches.keys() }));
    let st = await active();
    for (let i = 0; i < 20 && st.caches.some((k) => k !== `kissa-${CURRENT}`); i++) { await p.waitForTimeout(250); st = await active(); }
    assert(st.v === CURRENT, `page runs ${st.v} after ${loads} loads`);
    assert(loads <= 2, `needed ${loads} loads`);
    assert(st.caches.length === 1 && st.caches[0] === `kissa-${CURRENT}`, `caches: ${st.caches.join(",")}`);
    R.ok(title(`new version active in ${loads} load(s), only kissa-${CURRENT} cache left`));

    const after = await p.evaluate(async () => { const db = await import("/kissa/js/db.js"); return (await db.all("entries")).map((e) => e.title).sort(); });
    assert(JSON.stringify(after) === JSON.stringify(before), `data changed: ${before.length} -> ${after.length}`);
    R.ok(title(`data intact (${after.length} pages)`));

    // DB v1 -> v2: photos store + entryId index exist, and a photo can be added to an old page
    const v2 = await p.evaluate(async () => {
      const db = await import("/kissa/js/db.js");
      const d = await new Promise((res, rej) => { const r = indexedDB.open("kissa"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const info = { version: d.version, rulesStore: d.objectStoreNames.contains("rules"), inboxStore: d.objectStoreNames.contains("inbox"), voiceStore: d.objectStoreNames.contains("voice"), voiceIdx: d.objectStoreNames.contains("voice") ? [...d.transaction("voice").objectStore("voice").indexNames] : [], hasStore: d.objectStoreNames.contains("photos"), idx: d.objectStoreNames.contains("photos") ? [...d.transaction("photos").objectStore("photos").indexNames] : [] };
      d.close();
      const e = await db.put("entries", { title: "Throwaway", kind: "event", date: "2026-06-01" });
      const c = document.createElement("canvas"); c.width = 40; c.height = 30; c.getContext("2d").fillRect(0, 0, 40, 30);
      const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.8));
      await db.putPhotos([{ id: "up1", entryId: e.id, blob, thumb: blob, w: 40, h: 30, caption: "", createdAt: new Date().toISOString() }]);
      await db.put("entries", { ...e, photoIds: ["up1"] });
      info.got = (await db.photosOf(await db.get("entries", e.id))).length;
      await db.del("entries", e.id);
      info.left = (await db.photoStats()).count;
      const rule = await db.put("rules", { text: "Keep the old pages", sources: [], status: "active" });
      info.rule = (await db.all("rules")).length; await db.del("rules", rule.id); info.ruleGone = (await db.all("rules")).length;
      info.oldPages = (await db.all("entries")).length;
      // v4: a voice note and a loose page can be added; deleting the page takes its voice note with it
      const pg = await db.put("entries", { title: "Voice host", kind: "event", date: "2026-06-02" });
      await db.put("voice", { id: "up-v", entryId: pg.id, blob: new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4, 5, 6, 7, 8, 9])], { type: "audio/webm" }), mime: "audio/webm", ms: 5000, createdAt: new Date().toISOString() });
      await db.put("inbox", { id: "up-l", text: "A loose page after the upgrade", src: "note" });
      info.voice = (await db.voiceOf(pg.id)).length; info.loose = await db.count("inbox");
      await db.del("entries", pg.id); await db.del("inbox", "up-l");
      info.voiceLeft = (await db.voiceStats()).count; info.looseLeft = await db.count("inbox");
      return info;
    });
    assert(v2.version === 4 && v2.inboxStore && v2.voiceStore && v2.voiceIdx.includes("entryId") && v2.voice === 1 && v2.loose === 1 && v2.voiceLeft === 0 && v2.looseLeft === 0 && v2.rulesStore && v2.rule === 1 && v2.ruleGone === 0 && v2.oldPages >= 1 && v2.hasStore && v2.idx.includes("entryId"), `db v2 shape: ${JSON.stringify(v2)}`);
    assert(v2.got === 1 && v2.left === 0, `photo add/delete after upgrade: ${JSON.stringify(v2)}`);
    R.ok(title("db upgraded to v4: photos, rules, inbox and voice stores (with indexes), add/delete works, deleting a page removes its photo and voice notes"));

    // every screen renders on the upgraded book, and offline still works on the new version
    for (const r of ["#/", "#/story", "#/cast", "#/you", "#/more", "#/inbox"]) {
      await p.goto(srv.app + r); await p.locator("main h1").waitFor(); await settle(p);
    }
    await context.setOffline(true); await p.reload(); await p.locator("#main").waitFor(); await p.goto(srv.app + "#/story");
    await p.getByText("Written on the old version").first().waitFor(); await context.setOffline(false);
    assert(!issues.length, issues[0]);
    R.ok(title("screens render, offline reload works, no errors"));
  } catch (e) { R.bad(title("failed"), e.message + (issues.length ? ` | ${issues[0]}` : "")); }
  await context.close(); await srv.close();
}

await scenario("N-1 via update toast", PREV, "toast");
await scenario("N-1 via close and reopen", PREV, "reopen");
await scenario("1.0.x jumps to current", OLD, "toast");
await browser.close();
process.exit(R.done());
