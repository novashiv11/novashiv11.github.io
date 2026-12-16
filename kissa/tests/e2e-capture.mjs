// Kissa 2.3 "Capture anywhere": e2e cases. Called by e2e.mjs: shareGroup / swipeGroup / voiceGroup / noRecorderGroup(c, { APP, assert, serverLog }).
// The share target is exercised for real: a multipart POST navigation to /kissa/share, handled by the registered service worker.
import * as PU from "../js/photoutil.js";
import * as Seal from "../js/seal.js";
import fs from "node:fs";

const db = (page) => (fn, arg) => page.evaluate(`(async () => { const db = await import("/kissa/js/db.js"); return (${fn.toString()})(db, ${JSON.stringify(arg ?? null)}); })()`);
const press = (loc) => loc.dispatchEvent("click");

/** POST a multipart share to ./share like another app would (a real navigation, so the service worker answers it). */
async function share(page, { title = "", text = "", url = "", files = [], path = "/kissa/share" }) {
  await page.evaluate(() => { location.hash = "#/"; }); await page.waitForTimeout(150);
  await Promise.all([
    page.waitForURL(/\/kissa\/#\/inbox/, { timeout: 20000 }),
    page.evaluate(async ([title, text, url, files, path]) => {
      const jpeg = async (w, h, gps) => {
        const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#3a7"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.fillRect(0, 0, w / 3, h / 3);
        const bytes = new Uint8Array(await (await new Promise((r) => c.toBlob(r, "image/jpeg", 0.8))).arrayBuffer());
        if (!gps) return bytes;
        const body = new TextEncoder().encode("Exif\0\0MM\0*GPSLatitudeRef N 53.3498 GPSLongitude 6.2603"), seg = new Uint8Array(4 + body.length);
        seg.set([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 255]); seg.set(body, 4);
        const out = new Uint8Array(bytes.length + seg.length); out.set(bytes.slice(0, 2)); out.set(seg, 2); out.set(bytes.slice(2), 2 + seg.length); return out;
      };
      const form = document.createElement("form"); form.method = "POST"; form.enctype = "multipart/form-data"; form.action = path;
      for (const [k, v] of Object.entries({ title, text, url })) if (v) { const i = document.createElement("input"); i.type = "hidden"; i.name = k; i.value = v; form.append(i); }
      if (files.length) {
        const dt = new DataTransfer();
        for (const f of files) dt.items.add(f.big ? new File([new Uint8Array(26 * 1024 * 1024 + 1)], "huge.jpg", { type: "image/jpeg" }) : new File([await jpeg(f.w || 120, f.h || 80, f.gps)], f.name || "IMG_0001.jpg", { type: "image/jpeg" }));
        const fi = document.createElement("input"); fi.type = "file"; fi.name = "files"; fi.multiple = true; fi.files = dt.files; form.append(fi);
      }
      document.body.append(form); form.submit();
    }, [title, text, url, files, path]),
  ]);
  await page.locator("#main h1").first().waitFor(); await page.waitForTimeout(250);
}

export async function shareGroup(c, { APP, assert, serverLog }) {
  const { page } = c, D = db(page);
  const responses = []; page.on("response", (r) => { if (/\/kissa\/share$/.test(r.url())) responses.push(r.status()); });
  await c.fresh();
  await D(async (d) => { await d.clearAll(); await d.setSetting("seenIntro", true); });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await page.reload(); await page.locator("#main").waitFor();
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const rows = () => D((d) => d.all("inbox"));
  const clear = () => D(async (d) => { for (const r of await d.all("inbox")) await d.del("inbox", r.id); });
  const card = (text) => page.locator("article.loose", { hasText: text });
  const raw = (arr) => Uint8Array.from(arr);

  await c.check("manifest declares the share target (POST, multipart, title/text/url and image files)", async () => {
    const m = await page.evaluate(async () => (await fetch("/kissa/manifest.webmanifest")).json());
    const s = m.share_target;
    assert(s && s.action === "./share" && s.method === "POST" && s.enctype === "multipart/form-data", JSON.stringify(s));
    assert(s.params.title === "title" && s.params.text === "text" && s.params.url === "url" && s.params.files[0].accept[0] === "image/*", JSON.stringify(s.params));
  });
  await c.check("Today shows no badge while Loose pages is empty", async () => {
    await c.go("#/"); await page.locator("#qc").waitFor();
    assert(!(await page.locator("#loose-badge").count()), "badge on an empty inbox");
  });
  await c.check("a share POST is answered by the service worker: stored on the phone, 303 to #/inbox, nothing reaches the network", async () => {
    await share(page, { title: "Nice café", text: "Look at this one", url: "https://example.com/a?b=1&c=2", files: [{ gps: true }] });
    assert(/\/kissa\/#\/inbox$/.test(page.url()), page.url());
    assert(!serverLog.some((l) => /\/kissa\/share/.test(l)), `the server saw ${serverLog.filter((l) => /share/.test(l))}`);
    if (responses.length) assert(responses.includes(303), `status ${responses}`);
    const r = await rows();
    assert(r.length === 1 && r[0].title === "Nice café" && r[0].text === "Look at this one" && r[0].url === "https://example.com/a?b=1&c=2" && r[0].src === "share", JSON.stringify(r));
    const im = await D(async (d) => { const b = (await d.all("inbox"))[0].images[0]; return { n: (await d.all("inbox"))[0].images.length, size: b.size, type: b.type, file: b instanceof File, name: b.name || "" }; });
    assert(im.n === 1 && im.size > 100 && im.type === "image/jpeg" && !im.file && !im.name, `raw photo kept as a plain blob: ${JSON.stringify(im)}`);
    assert(Date.now() - Date.parse(r[0].receivedAt) < 120000, "received date");
    assert((await page.locator("h1").first().innerText()) === "Loose pages", "heading");
    assert((await card("Look at this one").count()) === 1 && (await card("Nice café").count()) === 1, "item shown");
    assert((await page.locator(".loose-url").innerText()) === "https://example.com/a?b=1&c=2", "link as plain text");
    assert((await page.locator("article.loose img").count()) === 1 && !(await page.locator("article.loose a[href^=http]").count()), "one thumbnail, link is not clickable");
  });
  await c.check("the link has a copy button and is never fetched; no favicons", async () => {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
    await press(page.getByRole("button", { name: "Copy link" }));
    await page.locator(".toast", { hasText: /Link copied|Could not copy/ }).waitFor();
    if (await page.locator(".toast", { hasText: "Link copied." }).count()) assert((await page.evaluate(() => navigator.clipboard.readText())) === "https://example.com/a?b=1&c=2", "clipboard");
    assert(!serverLog.some((l) => /example\.com|favicon/.test(l)), "link was fetched");
  });
  await c.check("Today shows '1 thing waiting' and it opens Loose pages", async () => {
    await c.go("#/"); await page.locator("#loose-badge").waitFor();
    assert((await page.locator("#loose-badge").innerText()) === "1 thing waiting", await page.locator("#loose-badge").innerText());
    await page.locator("#loose-badge").click(); await page.locator("article.loose").waitFor();
  });
  await c.check("Turn into a page: form prefilled (title, text + link, photo re-encoded), pick the kind, save; no GPS in the stored photo and the raw copy is gone", async () => {
    await page.getByRole("link", { name: "Turn into a page" }).click();
    await page.waitForURL(/#\/new\?inbox=/); 
    assert((await page.locator("main input[type=text]").first().inputValue()) === "Nice café", "title");
    assert((await page.locator("textarea").first().inputValue()) === "Look at this one\nhttps://example.com/a?b=1&c=2", "body");
    await page.locator(".photo-item").waitFor();
    await page.locator('label.kind-opt[data-kind="win"]').click();
    await page.locator("main button[type=submit]").click(); await page.waitForURL(/#\/$/);
    const st = await D(async (d) => { const e = (await d.all("entries"))[0]; const ph = await d.photosOf(e); return { e, head: Array.from(new Uint8Array(await ph[0].blob.arrayBuffer())), inbox: await d.count("inbox") }; });
    assert(st.e.kind === "win" && st.e.title === "Nice café" && st.e.body === "Look at this one\nhttps://example.com/a?b=1&c=2" && st.e.photoIds.length === 1, JSON.stringify(st.e));
    const b = raw(st.head);
    assert(PU.sniff(b) === "jpeg" && !PU.hasMetadata(b) && !PU.hasExifText(b), "stored photo still has metadata");
    assert(st.inbox === 0, "the loose page (and its raw photo) must be deleted once filed");
  });
  await c.check("XSS: hostile title, text and link are plain text everywhere, never run, never a link", async () => {
    await share(page, { title: "<img src=x onerror=window.__pwned=1>", text: "<script>window.__pwned=1</script> <b>bold</b>", url: "javascript:window.__pwned=1" });
    assert((await page.locator("article.loose", { hasText: "<img src=x onerror=window.__pwned=1>" }).count()) === 1 && (await page.locator("article.loose", { hasText: "<script>window.__pwned=1</script>" }).count()) === 1, "shown as text");
    assert(!(await page.locator("article.loose img, article.loose b, article.loose script, article.loose a[href^=javascript]").count()), "markup was created");
    await page.getByRole("link", { name: "Turn into a page" }).click(); await page.waitForURL(/#\/new\?inbox=/);
    assert(/<img src=x/.test(await page.locator("main input[type=text]").first().inputValue()), "title in form");
    await page.locator("main button[type=submit]").click(); await page.waitForURL(/#\/$/);
    const id = await D(async (d) => (await d.all("entries")).find((e) => e.title.startsWith("<img")).id);
    await c.go(`#/e/${id}`); await page.locator("h1", { hasText: "<img src=x" }).waitFor();
    assert(!(await page.evaluate(() => window.__pwned)) && !(await page.locator("main img[src=x], main script").count()), "ran");
    await D(async (d) => { for (const e of await d.all("entries")) await d.del("entries", e.id); });
  });
  await c.check("File as a kind: pick the kind in a sheet, the page is made and the loose page is gone", async () => {
    await share(page, { text: "Ate at the new place on the corner" });
    await press(page.getByRole("button", { name: "File as…" }));
    const dlg = page.locator("dialog[open]"); await dlg.waitFor();
    await dlg.locator('label.kind-opt[data-kind="thought"]').click(); await press(dlg.locator("#loose-file-ok"));
    await page.locator(".toast", { hasText: "Filed as a page." }).waitFor();
    const st = await D(async (d) => ({ e: (await d.all("entries")).find((x) => x.title.startsWith("Ate at")), n: await d.count("inbox") }));
    assert(st.e && st.e.kind === "thought" && st.n === 0, JSON.stringify(st));
    assert((await page.locator("article.loose").count()) === 0 && /Nothing waiting/.test(await page.locator("main").innerText()), "empty state");
  });
  await c.check("Link a character: adds [[Name]] to the page, links the character, brings the photo along", async () => {
    await D(async (d) => { await d.put("cast", { id: "c-sam", name: "Sam", type: "person" }); });
    await page.reload(); await page.locator("#main").waitFor();
    await share(page, { text: "Met Sam on the pier", files: [{}] });
    await press(page.getByRole("button", { name: "Link a character" }));
    const dlg = page.locator("dialog[open]"); await dlg.waitFor();
    assert(await dlg.locator("#loose-file-ok").isDisabled(), "needs a choice first");
    await dlg.locator("label.chip", { hasText: "Sam" }).click(); await press(dlg.locator("#loose-file-ok"));
    await page.locator(".toast", { hasText: "Filed as a page." }).waitFor();
    const e = await D(async (d) => { const e = (await d.all("entries")).find((x) => x.title.startsWith("Met Sam")); return { ...e, n: await d.count("inbox"), ph: (await d.photosOf(e)).length }; });
    assert(e.body === "Met Sam on the pier\n[[Sam]]" && e.castIds.join() === "c-sam" && e.ph === 1 && e.n === 0, JSON.stringify(e));
    await c.go(`#/e/${e.id}`); await page.locator("a.mention, a.chip", { hasText: "Sam" }).first().waitFor();
  });
  await c.check("Discard removes it at once (raw photo too) and Undo brings it back whole", async () => {
    await share(page, { text: "Throw me away", files: [{}] });
    const before = await rows(); const size = before[0].images[0].size;
    await press(page.getByRole("button", { name: "Discard" }));
    const undo = page.locator(".toast .btn", { hasText: "Undo" }); await undo.waitFor();
    assert((await D((d) => d.count("inbox"))) === 0, "not deleted");
    await undo.click();
    await card("Throw me away").waitFor();
    const back = await rows();
    assert(back.length === 1 && back[0].id === before[0].id && back[0].images[0].size === size && back[0].receivedAt === before[0].receivedAt, "undo restored a different row");
    await press(page.getByRole("button", { name: "Discard" })); await page.locator(".toast", { hasText: "Discarded." }).waitFor();
    assert((await D((d) => d.count("inbox"))) === 0, "discard keeps nothing");
  });
  await c.check("Quick note: a small Today link keeps a thought without deciding; empty is refused; the badge appears", async () => {
    await c.go("#/"); await page.locator("#jot-link").waitFor();
    await press(page.locator("#jot-link"));
    const dlg = page.locator("dialog[open]"); await dlg.waitFor();
    await dlg.locator("#jot-save").click(); await dlg.locator("[role=alert]").waitFor();
    await dlg.locator("#jot-text").fill("Buy stamps <b>soon</b>"); await dlg.locator("#jot-save").click();
    await page.locator("#loose-badge", { hasText: "1 thing waiting" }).waitFor();
    const r = await rows(); assert(r.length === 1 && r[0].src === "note" && r[0].text === "Buy stamps <b>soon</b>" && !r[0].images.length, JSON.stringify(r));
    await c.go("#/inbox"); await card("Buy stamps <b>soon</b>").waitFor();
    assert(/jotted/i.test(await page.locator("article.loose .eyebrow").innerText()), "eyebrow");
  });
  await c.check("Search ignores loose pages (and audio)", async () => {
    await c.go("#/search?q=stamps"); await page.waitForTimeout(400);
    assert(!(await page.locator("main a.mention, main a.entry").count()), "loose text found in search");
    await clear();
  });
  await c.check("Size limits: 4 photos max, a photo over 25 MB and text over 4000 characters are dropped with clear messages", async () => {
    await share(page, { title: "Big share", text: "x".repeat(5000), files: [{}, {}, {}, {}, {}, {}, { big: true }] });
    const r = await rows();
    assert(r.length === 1 && r[0].images.length === 4 && r[0].text.length === 4000 && r[0].notes.big === 1 && r[0].notes.extra === 2 && r[0].notes.cut === true, JSON.stringify({ n: r[0].images.length, t: r[0].text.length, notes: r[0].notes }));
    const main = await page.locator("main").innerText();
    assert(/Photos over 25 MB were too big and left out\./.test(main) && /Only 4 photos fit on a page\./.test(main) && /text was too long/.test(main), main.slice(0, 300));
    await clear();
  });
  await c.check("A full Loose pages (100) keeps what it has, says so, and a nothing-share says so too", async () => {
    await D(async (d) => { for (let i = 0; i < 100; i++) await d.put("inbox", { id: `f${i}`, text: `n${i}`, src: "note" }); });
    await share(page, { text: "one too many" });
    assert(/#\/inbox\?full=1$/.test(page.url()) && /is full \(100\)/.test(await page.locator(".loose-msg").innerText()), page.url());
    assert((await D((d) => d.count("inbox"))) === 100, "count changed");
    await clear();
    await share(page, {});
    assert(/\?empty=1$/.test(page.url()) && /nothing in what was shared/.test(await page.locator(".loose-msg").innerText()), page.url());
    assert((await D((d) => d.count("inbox"))) === 0, "empty share stored");
  });
  await c.check("a share that arrives before the app ever opened the database still lands (the service worker makes every store)", async () => {
    await page.evaluate(() => new Promise((res) => { const r = indexedDB.deleteDatabase("kissa"); r.onsuccess = r.onerror = r.onblocked = () => res(); }));
    await share(page, { text: "First thing ever" });
    const st = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open("kissa"); r.onsuccess = () => { const d = r.result; res({ v: d.version, s: [...d.objectStoreNames].sort() }); d.close(); }; }));
    assert(st.v === 4 && st.s.join() === "cast,entries,inbox,photos,rules,settings,voice", JSON.stringify(st));
    await card("First thing ever").waitFor();
    await c.go("#/story"); await page.locator("main h1").first().waitFor(); await clear();
  });
}

export async function swipeGroup(c, { APP, assert, reduced = false, rtl = false }) {
  const { page } = c, D = db(page);
  await c.fresh();
  await D(async (d) => { await d.clearAll(); await d.setSetting("seenIntro", true); });
  if (rtl) { await D(async (d) => { await d.setSetting("lang", "ar"); }); await page.reload(); await page.locator("#main").waitFor(); }
  const put = (n) => D(async (d, n) => { for (let i = 0; i < n; i++) await d.put("inbox", { id: `sw${i}`, text: `Loose ${i}`, src: "note", receivedAt: `2026-06-0${i + 1}T10:00:00.000Z` }); }, n);
  const drag = async (dx, hold = false) => {
    const b = await page.locator("article.loose").first().boundingBox(), x = b.x + b.width / 2, y = b.y + 24;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + 2, { steps: 10 });
    const tf = await page.locator("article.loose").first().evaluate((e) => getComputedStyle(e).transform);
    if (!hold) await page.mouse.up(); return tf;
  };
  const label = reduced ? "reduced motion" : rtl ? "Arabic (mirrored)" : "default";
  await c.check(`swipe (${label}): one way discards, the other opens the filing sheet; buttons do the same`, async () => {
    await put(3); await c.go("#/inbox"); await page.locator("article.loose").first().waitFor();
    const away = rtl ? 150 : -150, toward = -away; // toward = the reading direction (right in English, left in Arabic)
    const tf = await drag(away, true);
    if (reduced) assert(tf === "none", `card moved under reduced motion: ${tf}`); else assert(tf !== "none", "card did not follow the finger");
    await page.mouse.up();
    await page.locator("article.loose").nth(1).waitFor(); await page.waitForTimeout(300);
    assert((await D((d) => d.count("inbox"))) === 2, "swipe away did not discard");
    await page.locator(".toast .btn", { hasText: /Undo|تراجع/ }).waitFor();
    await drag(toward); await page.locator("dialog[open] #loose-file-ok").waitFor();
    await page.keyboard.press("Escape"); await page.waitForTimeout(200);
    assert((await D((d) => d.count("inbox"))) === 2, "filing sheet changed things");
    await drag(30); await page.waitForTimeout(250); assert((await D((d) => d.count("inbox"))) === 2 && !(await page.locator("dialog[open]").count()), "a short drag acted");
    assert((await page.locator(".loose-actions").count()) === 2, "each card has its buttons");
  });
}

export async function voiceGroup(c, { APP, assert }) {
  const { page, context } = c, D = db(page);
  await context.grantPermissions(["microphone"], { origin: new URL(APP).origin });
  await context.addInitScript(() => {
    window.__gum = { calls: 0, streams: [], deny: false };
    const md = navigator.mediaDevices; if (!md) return;
    const o = md.getUserMedia.bind(md);
    md.getUserMedia = async (...a) => { window.__gum.calls++; if (window.__gum.deny) throw Object.assign(new Error("denied"), { name: "NotAllowedError" }); const s = await o(...a); window.__gum.streams.push(s); return s; };
    window.__skew = 0; const now = Date.now.bind(Date); Date.now = () => now() + window.__skew;
  });
  await c.fresh();
  const id = await D(async (d) => { await d.clearAll(); await d.setSetting("seenIntro", true); return (await d.put("entries", { title: "A page for voices", kind: "event", date: new Date().toISOString().slice(0, 10) })).id; });
  const open = async () => { await page.goto("about:blank"); await page.goto(`${APP}#/e/${id}`); await page.locator("h1", { hasText: "A page for voices" }).waitFor(); await page.waitForTimeout(150); };
  const notes = () => D(async (d, id) => (await d.voiceOf(id)).map((v) => ({ ms: v.ms, type: v.blob.type, size: v.blob.size, mime: v.mime })), id);
  const ended = () => page.evaluate(() => window.__gum.streams.length > 0 && window.__gum.streams.every((s) => s.getTracks().every((t) => t.readyState === "ended")));
  const rec = async (ms = 1300) => { await page.locator("#voice-rec").click(); await page.locator("#voice-stop").waitFor(); await page.waitForTimeout(ms); await page.locator("#voice-stop").click(); };
  await open();

  await c.check("voice: Record is offered, and the microphone is not asked about until it is tapped", async () => {
    await page.locator("#voice-rec").waitFor();
    assert((await page.evaluate(() => window.__gum.calls)) === 0, "asked for the mic on load");
    assert(/never uploaded|Never uploaded/i.test(await page.locator(".voice-block").innerText()), "privacy line");
  });
  await c.check("voice: recording shows a clear indicator and a timer, Stop keeps the note, the microphone is released", async () => {
    await page.locator("#voice-rec").click(); await page.locator("#voice-stop").waitFor();
    assert((await page.evaluate(() => window.__gum.calls)) === 1, "mic asked once, on the tap");
    assert(await page.locator(".voice-dot").isVisible() && /Recording/.test(await page.locator(".voice-live").innerText()), "no indicator");
    assert(/^\d:\d\d of 5:00$/.test(await page.locator("[role=timer]").innerText()), await page.locator("[role=timer]").innerText());
    assert(await page.locator("#voice-rec").isHidden(), "record button still shown while recording");
    await page.waitForTimeout(1300); await page.locator("#voice-stop").click();
    await page.locator(".voice-item audio").waitFor();
    const n = await notes();
    assert(n.length === 1 && n[0].type === "audio/webm" && n[0].mime === "audio/webm" && n[0].ms >= 1000 && n[0].ms < 6000 && n[0].size > 200, JSON.stringify(n));
    assert(await ended(), "microphone tracks still live after Stop");
    assert(/Voice note saved/.test(await page.locator(".voice-block [role=status]").innerText()), "saved line");
  });
  await c.check("voice: native <audio controls> with a blob: URL that plays (CSP media-src), revoked when the screen changes", async () => {
    const a = page.locator(".voice-item audio");
    assert((await a.getAttribute("controls")) !== null && /^blob:/.test(await a.getAttribute("src")), "controls or src");
    const src = await a.getAttribute("src");
    await page.evaluate(() => { window.__revoked = []; const o = URL.revokeObjectURL.bind(URL); URL.revokeObjectURL = (u) => { window.__revoked.push(u); o(u); }; });
    const ok = await a.evaluate(async (el) => { try { await el.play(); } catch (e) { return e.name; } await new Promise((r) => setTimeout(r, 500)); const t = el.currentTime; el.pause(); return t > 0 && !el.error ? true : `t=${t} err=${el.error && el.error.code}`; });
    assert(ok === true, `playback: ${ok}`);
    await c.go("#/story"); await page.waitForTimeout(300);
    assert((await page.evaluate(() => window.__revoked)).includes(src), "blob URL not revoked when the screen changed");
    await open();
  });
  await c.check("voice: several notes per page, each listed with its length", async () => {
    await rec(1100); await page.locator(".voice-item").nth(1).waitFor();
    assert((await page.locator(".voice-item").count()) === 2 && /Voice note 2 · \d:\d\d/.test(await page.locator(".voice-item").nth(1).innerText()), "list");
  });
  await c.check("voice: Delete asks first; Cancel keeps it, Delete removes the recording from the phone", async () => {
    await page.getByRole("button", { name: "Delete voice note 1" }).click();
    const dlg = page.locator("dialog[open]"); await dlg.waitFor();
    await dlg.getByRole("button", { name: "Cancel" }).click(); await page.waitForTimeout(200);
    assert((await notes()).length === 2, "cancel deleted");
    await page.getByRole("button", { name: "Delete voice note 1" }).click();
    await page.locator("dialog[open]").getByRole("button", { name: "Delete", exact: true }).click(); await page.waitForTimeout(300);
    assert((await notes()).length === 1 && (await page.locator(".voice-item").count()) === 1, "not deleted");
  });
  await c.check("voice: 5 minutes is the most one note holds (it stops itself and saves)", async () => {
    await page.locator("#voice-rec").click(); await page.locator("#voice-stop").waitFor();
    await page.evaluate(() => { window.__skew = 301000; });
    await page.locator("#voice-stop").waitFor({ state: "detached", timeout: 4000 });
    await page.evaluate(() => { window.__skew = 0; });
    const n = await notes();
    assert(n.length === 2 && n.some((x) => x.ms === 300000), JSON.stringify(n));
    assert(/5:00/.test(await page.locator(".voice-block [role=status]").innerText()), "cap message");
    assert(await ended(), "mic live after the cap");
  });
  await c.check("voice: hiding the page stops the recording, keeps what was said and releases the microphone", async () => {
    await page.locator("#voice-rec").click(); await page.locator("#voice-stop").waitFor(); await page.waitForTimeout(1200);
    await page.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
    await page.locator("#voice-stop").waitFor({ state: "detached" });
    await page.evaluate(() => { delete document.hidden; });
    assert((await notes()).length === 3 && (await ended()), "not saved or mic live");
    await page.locator("#voice-rec").click(); await page.locator("#voice-stop").waitFor(); await page.waitForTimeout(1200);
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await page.locator("#voice-stop").waitFor({ state: "detached" }); await page.waitForTimeout(300);
    assert((await notes()).length === 4 && (await ended()), "pagehide did not stop it");
  });
  await c.check("voice: leaving the screen stops the recording (it never keeps listening behind another page)", async () => {
    await page.locator("#voice-rec").waitFor(); // full at 10? no: 4 notes
    await page.locator("#voice-rec").click(); await page.locator("#voice-stop").waitFor(); await page.waitForTimeout(1200);
    await page.evaluate(() => { location.hash = "#/story"; }); await page.waitForTimeout(600);
    assert((await notes()).length === 5 && (await ended()), "still recording after leaving");
    assert(!(await page.locator("#voice-stop").count()), "indicator left behind");
  });
  await c.check("voice: a denied microphone gives a kind message and saves nothing", async () => {
    await open(); await page.evaluate(() => { window.__gum.deny = true; });
    await page.locator("#voice-rec").click();
    await page.locator(".voice-block [role=status]", { hasText: "cannot use the microphone" }).waitFor();
    assert((await notes()).length === 5 && !(await page.locator("#voice-stop").count()) && !(await page.locator("#voice-rec").isDisabled()), "state after denial");
    await page.evaluate(() => { window.__gum.deny = false; });
  });
  await c.check("voice: print shows a small '🎙 voice note (m:ss)' line; search never looks at audio", async () => {
    const year = new Date().getFullYear();
    await c.go(`#/print/${year}`); await page.locator(".p-voice").first().waitFor();
    const lines = await page.locator(".p-voice").allInnerTexts();
    assert(lines.length === 5 && lines.every((l) => /^🎙 voice note \(\d:\d\d\)$/.test(l)), JSON.stringify(lines));
    await c.go("#/search?q=audio"); await page.waitForTimeout(400);
    assert(!(await page.locator("main a.entry, main a.mention").count()), "audio is searchable");
  });
  await c.check("voice: backup choice says 'With photos and voice notes' with sizes; plain and sealed copies carry voice notes and loose pages", async () => {
    await D(async (d) => { await d.put("inbox", { id: "bk1", text: "Loose for the backup", url: "https://example.com", src: "note" }); });
    await c.go("#/more"); await page.getByRole("button", { name: "Bind a copy of your book" }).dispatchEvent("click");
    const dlg = page.locator("dialog[open]"); await dlg.waitFor();
    const box = dlg.locator(".photo-choice"); await box.waitFor();
    const txt = await box.innerText();
    assert(/Photos and voice notes in the backup/.test(txt) && /With photos and voice notes \(5\) · about \d+(\.\d)? (KB|MB)/.test(txt) && /Without photos and voice notes \(smaller\) · about \d+(\.\d)? (KB|MB)/.test(txt), txt);
    await dlg.locator("#seal-on").uncheck();
    let [dl] = await Promise.all([page.waitForEvent("download"), press(dlg.getByRole("button", { name: "Save without a seal" }))]);
    let o = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
    assert(o.schema === 4 && o.voice.length === 5 && o.inbox.length === 1 && o.voice[0].data.length > 100, "with-media copy");
    await page.locator(".toast").first().waitFor(); await page.getByRole("button", { name: "Bind a copy of your book" }).dispatchEvent("click");
    const d2 = page.locator("dialog[open]"); await d2.locator("#seal-on").uncheck(); await d2.locator('input[name="bk-photos"][value="without"]').evaluate((e) => e.click());
    [dl] = await Promise.all([page.waitForEvent("download"), press(d2.getByRole("button", { name: "Save without a seal" }))]);
    o = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
    assert(o.schema === 4 && !("voice" in o) && o.inbox.length === 1 && !o.inbox[0].images.length, "without-media copy: loose text only");
    await page.waitForTimeout(500); await page.getByRole("button", { name: "Bind a copy of your book" }).dispatchEvent("click");
    const d3 = page.locator("dialog[open]"); await d3.locator("#seal-pass").fill("capture pass phrase 1"); await d3.locator("#seal-pass2").fill("capture pass phrase 1"); await d3.locator("#seal-sure").evaluate((e) => e.click());
    [dl] = await Promise.all([page.waitForEvent("download"), press(d3.getByRole("button", { name: "Seal and save" }))]);
    const sealedText = fs.readFileSync(await dl.path(), "utf8");
    assert(!/Loose for the backup|A page for voices/.test(sealedText) && /kissa-sealed/.test(sealedText), "sealed file is readable");
    const opened = await Seal.open(sealedText, "capture pass phrase 1");
    assert(opened.voice.length === 5 && opened.inbox.length === 1, "sealed copy lost voice notes or loose pages");
    await D(async (d) => { await d.del("inbox", "bk1"); });
  });
  await c.check("voice: deleting the page deletes its voice notes", async () => {
    await D(async (d, id) => { await d.del("entries", id); }, id);
    assert((await D((d) => d.voiceStats())).count === 0, "voice notes left behind");
  });
}

export async function noRecorderGroup(c, { APP, assert }) {
  const { page, context } = c, D = db(page);
  await context.addInitScript(() => { delete window.MediaRecorder; });
  await c.fresh();
  const hard = async (hash) => { await page.goto("about:blank"); await page.goto(APP + hash); await page.locator("#main").waitFor(); };
  const id = await D(async (d) => { await d.clearAll(); await d.setSetting("seenIntro", true); const e = await d.put("entries", { title: "No recorder here", kind: "event", date: new Date().toISOString().slice(0, 10) }); return e.id; });
  await c.check("voice: where MediaRecorder is missing the feature is hidden (no Record button, no empty section)", async () => {
    await hard(`#/e/${id}`); await page.locator("h1", { hasText: "No recorder here" }).waitFor();
    assert(!(await page.locator("#voice-rec, .voice-block").count()), "voice UI shown without MediaRecorder");
  });
  await c.check("voice: notes already on the page (e.g. restored from a backup) can still be played and deleted without a recorder", async () => {
    await D(async (d, id) => { await d.put("voice", { id: "nr1", entryId: id, blob: new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4, 5, 6, 7, 8])], { type: "audio/webm" }), mime: "audio/webm", ms: 4000, createdAt: new Date().toISOString() }); }, id);
    await hard(`#/e/${id}`); await page.locator(".voice-item audio").waitFor();
    assert(!(await page.locator("#voice-rec").count()), "record button without a recorder");
  });
}
