// Accessibility lab (no axe): names, ids, landmarks, h1, lang/dir, keyboard focus visible, tap targets >= 44px, image alt.
// Run: node kissa/tests/a11y.mjs [--min 44]
import { serve, launch, openPage, boot, makeBook, loadBook, setSetting, innerRoutes, ROUTES, settle, opt, optNum, reporter } from "./lab.mjs";

const MIN = optNum("min", 44);
const R = reporter("a11y");
const srv = await serve();
const browser = await launch();

/** Runs inside the page. Returns {category: [messages]} for what is wrong right now. */
function audit(min) {
  const out = { names: [], ids: [], landmarks: [], images: [], targets: [], dialogs: [] };
  const vis = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && !el.closest("[hidden],[aria-hidden=true],.sr-only"); };
  const desc = (el) => `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/)[0] : ""}`;
  const nameOf = (el) => {
    const aria = (el.getAttribute("aria-label") || "").trim(); if (aria) return aria;
    const lb = el.getAttribute("aria-labelledby"); if (lb) { const t = lb.split(/\s+/).map((i) => (document.getElementById(i) || {}).textContent || "").join(" ").trim(); if (t) return t; }
    if (el.labels && [...el.labels].some((l) => l.textContent.trim())) return "label";
    if (el.tagName === "INPUT" && ["button", "submit", "reset"].includes(el.type) && el.value) return el.value;
    const txt = (el.innerText || el.textContent || "").trim(); if (txt && !/^[×›‹→←+✕✓]$/.test(txt)) return txt;
    const img = el.querySelector("img[alt]:not([alt=''])"); if (img) return img.alt;
    const svgt = el.querySelector("svg[aria-label], svg title"); if (svgt) return "svg";
    return (el.getAttribute("title") || "").trim();
  };
  for (const el of document.querySelectorAll("a[href], button, input, select, textarea, summary, [role=button], [role=link], [role=tab], [role=checkbox], [role=switch]")) {
    if (el.type === "hidden" || !vis(el) && !(el.closest("label") && vis(el.closest("label")))) continue;
    if (!nameOf(el)) out.names.push(`${desc(el)} has no accessible name`);
  }
  const seen = new Map();
  for (const el of document.querySelectorAll("[id]")) seen.set(el.id, (seen.get(el.id) || 0) + 1);
  for (const [id, n] of seen) if (n > 1) out.ids.push(`duplicate id "${id}" x${n}`);
  if (!document.querySelector("main")) out.landmarks.push("no <main>");
  if (!document.querySelector("nav")) out.landmarks.push("no <nav>");
  if (!document.querySelector("header")) out.landmarks.push("no <header>");
  const h1s = [...document.querySelectorAll("h1")].filter(vis);
  if (h1s.length !== 1 && !document.querySelector(".year-story[role=region][aria-label]")) out.landmarks.push(`${h1s.length} visible <h1>`);
  for (const el of document.querySelectorAll("img")) if (!el.hasAttribute("alt") && el.getAttribute("role") !== "presentation") out.images.push(`img ${el.src.slice(-30)} without alt`);
  for (const el of document.querySelectorAll("svg")) if (vis(el) && !el.closest("[aria-hidden=true]") && !el.getAttribute("aria-hidden") && !["img", "group"].includes(el.getAttribute("role")) && !el.closest("button,a")) out.images.push(`svg.${(el.getAttribute("class") || "").slice(0, 20)} neither role=img nor aria-hidden`);
  for (const el of document.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button]")) {
    if (!vis(el)) { const lab = el.closest("label"); if (!(lab && vis(lab) && el.matches("input[type=checkbox],input[type=radio]"))) continue; }
    let box = el.getBoundingClientRect();
    const lab = el.closest("label") || (el.labels && el.labels[0]); if (lab && el.matches("input[type=checkbox],input[type=radio]")) box = lab.getBoundingClientRect();
    const af = getComputedStyle(el, "::after"); // an invisible ::after that grows the hit area counts
    if (af.content !== "none" && af.position === "absolute") { const px = (v) => (parseFloat(v) < 0 ? -parseFloat(v) : 0); box = { width: box.width + px(af.left) + px(af.right), height: box.height + px(af.top) + px(af.bottom) }; }
    if (["A", "BUTTON"].includes(el.tagName) && getComputedStyle(el).display === "inline" && el.closest("p, li, span.grow, h2, h3") && el.parentElement.textContent.trim() !== el.textContent.trim()) continue; // inline text link or glossary term
    if (el.matches("input[type=range]")) continue;
    if (box.width + 0.5 < min || box.height + 0.5 < min) out.targets.push(`${desc(el)} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}" is ${Math.round(box.width)}x${Math.round(box.height)}`);
  }
  for (const d of document.querySelectorAll("dialog[open]")) if (!(d.getAttribute("aria-label") || d.getAttribute("aria-labelledby") || d.querySelector("h1,h2"))) out.dialogs.push("dialog without a name");
  return out;
}

/** Tab through the page: every stop must show a visible focus indicator and stay on screen. */
async function focusAudit(page, stops = 14) {
  const bad = [];
  await page.evaluate(() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
  const seen = new Set();
  for (let i = 0; i < stops; i++) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => {
      const el = document.activeElement; if (!el || el === document.body) return null;
      const s = getComputedStyle(el), r = el.getBoundingClientRect();
      const outline = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 && s.outlineColor !== "rgba(0, 0, 0, 0)";
      const shadow = s.boxShadow && s.boxShadow !== "none";
      // inputs hidden inside a styled label (chips, segments): the label shows the ring
      const lab = el.closest("label"), ls = lab ? getComputedStyle(lab) : null, sib = el.nextElementSibling ? getComputedStyle(el.nextElementSibling) : null;
      const viaLabel = !!(ls && ((ls.outlineStyle !== "none" && parseFloat(ls.outlineWidth) > 0) || ls.boxShadow !== "none")) || !!(sib && ((sib.outlineStyle !== "none" && parseFloat(sib.outlineWidth) > 0) || sib.boxShadow !== "none"));
      const parent = el.closest("[class]") && getComputedStyle(el.parentElement);
      const viaParent = !!(parent && (parent.boxShadow !== "none" || (parent.outlineStyle !== "none" && parseFloat(parent.outlineWidth) > 0)));
      return { key: el.tagName + (el.id || el.className || el.textContent.slice(0, 12)) + r.top, tag: `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : "." + String(el.className).split(" ")[0]}`, ok: outline || shadow || viaLabel || viaParent, onScreen: r.bottom > 0 && r.top < innerHeight + 2, matchesVisible: el.matches(":focus-visible") };
    });
    if (!r) continue;
    if (seen.has(r.key)) break; seen.add(r.key);
    if (!r.ok) bad.push(`${r.tag}: no visible focus indicator`);
    if (!r.onScreen) bad.push(`${r.tag}: focused but scrolled off screen`);
  }
  return bad;
}

const { context, page } = await openPage(browser, srv.origin, { day: "2026-06-15", seed: 4 });
await boot(page, srv.app);
await loadBook(page, makeBook({ pages: 40, seed: 13, endDay: "2026-06-15", links: true, keep: true, people: true }));
const screens = [...ROUTES.filter((r) => r !== "#/new"), "#/new?open=1", "#/year/2025", "#/print/2025", "#/new?inbox=lp-a", "#/e/e-0000", "#/e/e-0008", "#/cast/c-p0", ...await innerRoutes(page, srv.app)];

for (const r of screens) {
  const name = `${r.replace(/e-\d+|c-[a-z0-9]+/g, "·")}`;
  try {
    await page.goto(srv.app + r); await page.waitForTimeout(300); await settle(page);
    if (r === "#/more") await page.evaluate(() => document.querySelectorAll("details.group").forEach((d) => { d.open = true; }));
    const a = await page.evaluate(audit, MIN);
    const f = await focusAudit(page);
    const all = { ...a, focus: f };
    const bad = Object.entries(all).filter(([, v]) => v.length);
    if (bad.length) R.bad(`${name}`, bad.map(([k, v]) => `${k}: ${v[0]}${v.length > 1 ? ` (+${v.length - 1})` : ""}`).join(" | "));
    else R.ok(`${name}: names, ids, landmarks, images, focus, tap targets >= ${MIN}px`);
  } catch (e) { R.bad(name, e.message); }
}

// Sheets and dialogs
for (const [name, open] of [["close-the-book sheet", async () => { await page.goto(srv.app + "#/more"); await page.evaluate(() => document.querySelectorAll("details.group").forEach((d) => { d.open = true; })); await page.getByRole("button", { name: "Close the book for good" }).dispatchEvent("click"); }], ["bind-a-copy sheet", async () => { await page.goto(srv.app + "#/more"); await page.evaluate(() => document.querySelectorAll("details.group").forEach((d) => { d.open = true; })); await page.getByRole("button", { name: "Bind a copy of your book" }).dispatchEvent("click"); }], ["suggestion list (picker) open", async () => { await page.goto(srv.app + "#/new?open=1"); await page.locator("textarea").first().click(); await page.keyboard.type("see [["); await page.locator("[role=listbox]").waitFor(); }], ["filters open on search", async () => { await page.goto("about:blank"); await page.goto(srv.app + "#/search?q=work"); await page.locator("details.filters summary").click(); await page.locator("a.mention").first().waitFor(); }], ["quick note sheet", async () => { await page.goto(srv.app + "#/inbox"); await page.locator("#jot-open").dispatchEvent("click"); }], ["file-as sheet on a loose page", async () => { await page.goto(srv.app + "#/inbox"); await page.locator(".loose-actions button").first().dispatchEvent("click"); }], ["link-a-character sheet", async () => { await page.goto(srv.app + "#/inbox"); await page.locator(".loose-actions button").nth(1).dispatchEvent("click"); }], ["ask the narrator sheet", async () => { await page.goto(srv.app + "#/"); await page.locator(".ask-open").dispatchEvent("click"); }]]) {
  try {
    await open(); if (!/picker|filters/.test(name)) await page.locator("dialog[open]").waitFor();
    const a = await page.evaluate(audit, MIN);
    const bad = Object.entries(a).filter(([, v]) => v.length);
    if (bad.length) R.bad(name, bad.map(([k, v]) => `${k}: ${v[0]}`).join(" | ")); else R.ok(`${name}: names, ids, dialog name, tap targets`);
    await page.keyboard.press("Escape");
  } catch (e) { R.bad(name, e.message); }
}

// lang / dir per locale
for (const [lang, want] of [["en", ["en", "ltr"]], ["hi", ["hi", "ltr"]], ["hinglish", ["hi", "ltr"]], ["es", ["es", "ltr"]], ["ar", ["ar", "rtl"]]]) {
  try {
    await setSetting(page, "lang", lang); await page.goto(srv.app + "#/"); await page.reload(); await page.waitForTimeout(400);
    const got = await page.evaluate(() => [document.documentElement.lang, document.documentElement.dir || "ltr"]);
    const l = got[0].split("-")[0];
    if (l === want[0] && got[1] === want[1]) R.ok(`lang/dir for ${lang}: ${got.join("/")}`); else R.bad(`lang/dir for ${lang}`, `expected ${want.join("/")}, got ${got.join("/")}`);
    for (const r of ["#/", "#/story", "#/new"]) {
      await page.goto(srv.app + r); await page.waitForTimeout(250); await settle(page);
      const a = await page.evaluate(audit, MIN); const bad = Object.entries(a).filter(([k, v]) => v.length && k !== "targets");
      if (bad.length) R.bad(`${lang} ${r}`, bad.map(([k, v]) => `${k}: ${v[0]}`).join(" | ")); else R.ok(`${lang} ${r}: names, ids, landmarks`);
    }
  } catch (e) { R.bad(`lang ${lang}`, e.message); }
}
await context.close(); await browser.close(); await srv.close();
process.exit(R.done());
