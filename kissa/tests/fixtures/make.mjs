// Generates the migration fixtures (fake data only): backups as written by Kissa 1.0, 1.3, 1.5 (plain) and 1.6+ (sealed).
// Run: node kissa/tests/fixtures/make.mjs   (writes backup-*.json and expect.json next to this file)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as Seal from "../../js/seal.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PASS = "fixture passphrase 2026";
const T = (d, h = 10) => `${d}T${String(h).padStart(2, "0")}:00:00.000Z`;

// ---- 1.0: thirteen kinds, old areas, no paths/answers/recall. Rows with bad data on purpose.
function v10() {
  const kinds = ["event", "win", "setback", "oops", "fight", "change", "thought", "question", "curiosity", "pattern", "meta", "decision", "note"];
  const entries = kinds.map((kind, i) => {
    const date = `2025-0${1 + (i % 9)}-1${i % 9}`;
    const e = { id: `a${i}`, kind, title: `Old ${kind} page ${i}`, date, size: i % 4 === 0 ? "major" : "minor", feel: (i % 5) - 2, area: ["pets", "growth", "fun", "admin", "work", "home"][i % 6], castIds: i % 3 === 0 ? ["pc0"] : [], body: i % 2 ? "A plain old note." : "", tags: i % 2 ? ["old", "plain"] : [], pros: [], cons: [], createdAt: T(date), updatedAt: T(date) };
    if (kind === "decision") { e.pros = ["cheaper"]; e.cons = ["slower"]; e.decision = { options: "A or B", chose: "A", why: "cheaper", expect: "fine", reviewBy: "2025-09-01" }; e.review = { at: T("2025-09-02"), result: "better", what: "Good", lesson: "Cheap is fine", again: "yes" }; }
    if (kind === "fight") e.fight = { about: "Dishes", myPart: "Left them", resolved: true, howResolved: "Washed up" };
    return e;
  });
  entries.push({ id: "a-bad-date", kind: "event", title: "Page with an impossible date", date: "2025-02-30", createdAt: "not a date" }); // kept, date repaired
  entries.push({ id: "a-bad-kind", kind: "wizard", title: "Page with an unknown kind", date: "2025-03-03", feel: 9 }); // kept as event, feel dropped
  entries.push({ id: "a-empty", kind: "event", title: "   ", date: "2025-03-04" }); // skipped
  entries.push("garbage row"); // skipped
  const cast = [{ id: "pc0", name: "Sam", type: "person", relation: "friend", createdAt: T("2025-01-01") }, { id: "pc1", name: "Pip", type: "pet", relation: "our cat" }, { id: "pc2", name: "Alien", type: "alien" }, { id: "pc3", name: "" }];
  return { file: "backup-1.0.json", obj: { app: "kissa", schema: 1, exportedAt: T("2025-10-01"), entries, cast, settings: [{ key: "theme", value: "dark" }, { key: "seenIntro", value: true }, { key: "mystery", value: 1 }] }, pages: entries.length - 2, cast: 3, skipped: 4 };
}
// ---- 1.3: roads (paths), traits, planned first steps
function v13() {
  const base = v10().obj;
  const entries = base.entries.slice(0, 13);
  entries[11].paths = { offered: [{ id: "r1", text: "Take A", type: "own", traits: { courage: 2, wisdom: 1 } }, { id: "r2", text: "Take B", type: "own", traits: {} }], chosenId: "r1", at: T("2025-09-03") };
  entries[11].traits = { courage: 2 };
  entries.push({ id: "step1", kind: "event", title: "First step on road A", date: "2026-01-10", status: "planned", parentId: "a11", createdAt: T("2025-09-03") });
  entries.push({ id: "a-self", kind: "event", title: "Page that is its own parent", date: "2025-05-05", parentId: "a-self" });
  return { file: "backup-1.3.json", obj: { ...base, exportedAt: T("2026-01-01"), entries, cast: base.cast.slice(0, 3), settings: [{ key: "theme", value: "light" }, { key: "seenIntro", value: true }] }, pages: entries.length, cast: 3, skipped: 0 };
}
// ---- 1.5: answers, recall, reframes, Hindi/Spanish language preference, narrator settings
function v15() {
  const o = v13().obj;
  const entries = o.entries.slice();
  entries.push({ id: "q-ans", kind: "question", title: "Why is the sea salty?", date: "2026-02-02", answer: { text: "Rivers carry minerals down.", at: T("2026-02-03") }, createdAt: T("2026-02-02") });
  entries.push({ id: "oops-r", kind: "oops", title: "Burnt the toast", date: "2026-02-05", reframe: "Now it is a story.", review: { at: T("2026-02-06"), result: "mixed", what: "Smoke alarm", lesson: "Watch the toaster", again: "no" }, recall: { box: 2, due: "2026-03-01", n: 2 }, createdAt: T("2026-02-05") });
  entries.push({ id: "set-r", kind: "setback", title: "Lost a day to a cold", date: "2026-02-10", reframe: "Rest counts.", recall: { box: 99, due: "never", n: -4 }, createdAt: T("2026-02-10") }); // recall repaired
  return { file: "backup-1.5.json", obj: { ...o, exportedAt: T("2026-03-01"), entries, settings: [{ key: "theme", value: "system" }, { key: "lang", value: "es" }, { key: "gender", value: "she" }, { key: "seenIntro", value: true }, { key: "twigLooks", value: 3 }, { key: "lockPin", value: "should-not-come-back" }] }, pages: entries.length, cast: 3, skipped: 1 /* lockPin is not a restorable setting */ };
}
// ---- 2.1: the 1.5 pages and a threads-era book, schema 2 (photos era), no rules yet
function v21() {
  const o = v15().obj;
  const entries = o.entries.slice();
  entries.push({ id: "link-1", kind: "thought", title: "Talking with [[Sam]]", date: "2026-04-04", body: "A line about [[Burnt the toast]]. #kitchen", createdAt: T("2026-04-04") });
  return { file: "backup-2.1.json", obj: { ...o, schema: 2, exportedAt: T("2026-05-01"), entries }, pages: entries.length, cast: 3, skipped: 1, rules: 0 };
}
// ---- 2.2: rules (one hostile, one broken), a Second thoughts page, confidence and "turned out"
function v22() {
  const o = v21().obj;
  const entries = o.entries.slice();
  entries[11] = { ...entries[11], decision: { ...entries[11].decision, confidence: 80 }, review: { ...entries[11].review, turned: "partly" } };
  entries.push({ id: "bel-1", kind: "belief", title: "Cheap is not always fine", date: "2026-06-01", belief: { before: "Cheap is fine", after: "Cheap costs later", ruleId: "ru-2" }, createdAt: T("2026-06-01") });
  const rules = [
    { id: "ru-1", text: "Watch the toaster", sources: [{ id: "oops-r", field: "lesson" }], status: "active", recall: { box: 1, due: "2026-06-20", n: 1 }, createdAt: T("2026-06-02") },
    { id: "ru-2", text: "Cheap is fine", sources: [{ id: "a11", field: "lesson" }], status: "retired", retiredAt: "2026-06-01", changedBy: "bel-1", createdAt: T("2026-05-01") },
    { id: "ru-3", text: "<img src=x onerror=alert(1)> be kind", sources: [{ id: "nope", field: "weird" }, "junk"], status: "wizard", recall: { box: 99, due: "never", n: -3 } },
    { id: "ru-4", text: "   " }, "garbage row",
  ];
  return { file: "backup-2.2.json", obj: { ...o, schema: 3, exportedAt: T("2026-06-10"), entries, rules }, pages: entries.length, cast: 3, skipped: 1 + 2, rules: 3 };
}
// ---- 2.3: schema 4 = the 2.2 book plus voice notes and loose pages (hostile text, a fake image and fake audio that must be refused)
const PNG1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const b64 = (s) => Buffer.from(s).toString("base64");
const WEBM = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from("fake audio for tests, not playable")]).toString("base64");
function v23() {
  const o = v22().obj;
  const voice = [
    { id: "vn-1", entryId: "a0", ms: 83000, mime: "audio/webm", createdAt: T("2026-06-11"), data: WEBM },
    { id: "vn-2", entryId: "a0", ms: 9e12, mime: "audio/webm", createdAt: T("2026-06-12"), data: WEBM },
    { id: "vn-html", entryId: "a0", ms: 1000, mime: "audio/webm", data: b64("<html><script>window.__pwned=1</script></html>") },
    { id: "vn-ghost", entryId: "no-such-page", ms: 1000, data: WEBM },
    { id: "../vn-bad", entryId: "a0", ms: 1000, data: WEBM },
  ];
  const inbox = [
    { id: "lp-1", text: "Remember the spare key code is on the fridge", url: "https://example.com/some/long/path?x=1", src: "share", receivedAt: T("2026-06-09"), images: [] },
    { id: "lp-2", title: "<script>window.__pwned=1</script>", text: "<img src=x onerror=window.__pwned=1> " + "long ".repeat(1200), url: "javascript:window.__pwned=1", src: "share", receivedAt: T("2026-06-10"), notes: { big: 2, extra: 0, cut: true }, images: [{ data: PNG1 }, { data: b64("<svg xmlns='http://www.w3.org/2000/svg' onload='window.__pwned=1'></svg>") }] },
    { id: "lp-3", text: "A quick note typed in", src: "note", receivedAt: T("2026-06-11"), images: [] },
    { id: "lp-empty", text: "   ", images: [] }, "garbage row",
  ];
  return { file: "backup-2.3.json", obj: { ...o, schema: 4, exportedAt: T("2026-06-12"), voice, inbox }, pages: o.entries.length, cast: 3, skipped: 3 + 3 + 3, rules: 3, voice: 2, inbox: 3 };
}
// ---- 2.4: the 2.3 book whose characters gained things to remember and dates (hostile values: repaired or dropped, never run)
function v24() {
  const o = v23().obj;
  const cast = o.cast.map((c) => ({ ...c }));
  cast[0].remember = ["Likes oat milk", "  likes OAT milk  ", "<img src=x onerror=window.__pwned=1>", "x".repeat(400), 42, null, "Kids: Mira and Leo"];
  cast[0].days = [{ kind: "birthday", m: 6, d: 15, y: 1990 }, { kind: "anniversary", m: 2, d: 29 }, { kind: "day", label: "<script>window.__pwned=1</script>", m: 9, d: 3, y: 2019 },
    { kind: "birthday", m: 2, d: 30 }, { kind: "birthday", m: 13, d: 1 }, { kind: "day", m: 5, d: 5 }, { kind: "wizard", label: "Odd kind", m: "7", d: "4", y: "99999" }, "junk", { kind: "birthday", m: 2, d: 29, y: 2001 }];
  cast[1].remember = "one\ntwo\nthree"; // a string is split into lines
  cast[1].days = "not a list";
  cast[2].remember = Array.from({ length: 60 }, (_, i) => `note ${i}`);
  return { file: "backup-2.4.json", obj: { ...o, exportedAt: T("2026-12-17"), cast }, pages: o.entries.length, cast: 3, skipped: 3 + 3 + 3, rules: 3, voice: 2, inbox: 3 };
}
// ---- 1.6+: the 1.5 shape, sealed with a passphrase
async function v16() {
  const f = v15();
  const sealed = await Seal.seal({ ...f.obj, exportedAt: T("2026-04-01") }, PASS, { iter: 20000 });
  return { file: "backup-1.6-sealed.json", raw: sealed, pages: f.pages, cast: f.cast, skipped: f.skipped };
}

const out = {};
const f22 = v22(), f23 = v23(), f24 = v24();
for (const f of [v10(), v13(), v15(), await v16(), v21(), f22, { file: "backup-2.2-sealed.json", raw: await Seal.seal(f22.obj, PASS, { iter: 20000 }), pages: f22.pages, cast: f22.cast, skipped: f22.skipped, rules: f22.rules }, f23, { file: "backup-2.3-sealed.json", raw: await Seal.seal(f23.obj, PASS, { iter: 20000 }), pages: f23.pages, cast: f23.cast, skipped: f23.skipped, rules: f23.rules, voice: f23.voice, inbox: f23.inbox }, f24, { file: "backup-2.4-sealed.json", raw: await Seal.seal(f24.obj, PASS, { iter: 20000 }), pages: f24.pages, cast: f24.cast, skipped: f24.skipped, rules: f24.rules, voice: f24.voice, inbox: f24.inbox }]) {
  fs.writeFileSync(path.join(HERE, f.file), f.raw || JSON.stringify(f.obj, null, 1) + "\n");
  out[f.file] = { pages: f.pages, cast: f.cast, skipped: f.skipped, sealed: !!f.raw, ...(f.rules !== undefined ? { rules: f.rules } : {}), ...(f.voice !== undefined ? { voice: f.voice, inbox: f.inbox } : {}) };
}
fs.writeFileSync(path.join(HERE, "expect.json"), JSON.stringify({ passphrase: PASS, files: out }, null, 1) + "\n");
console.log("fixtures written", out);
