// Demo mode (open with ?demo): fills a SEPARATE demo book (js/demo.js redirects storage to "demo:kissa:kissa") with a year
// of a made-up life, so every screen has something to show: a decision due for review, an open question, an
// unresolved fight, a lesson to recall, "on this day", cast, and a full year. Goes through db.importBackup, so every
// row is validated by model.js like a real backup.
import * as db from "./db.js";

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };

export async function seedDemo() {
  const cast = [
    { id: "c-mum", name: "Mum", type: "person", relation: "Family", since: ago(9000), note: "Calls every Sunday. Asks if I'm eating." },
    { id: "c-priya", name: "Priya", type: "person", relation: "Friend", since: ago(2200), note: "Best friend since college." },
    { id: "c-guitar", name: "Guitar", type: "interest", relation: "", since: ago(240), note: "Second-hand acoustic. Six songs so far." },
    { id: "c-job", name: "Northwind (new job)", type: "job", relation: "", since: ago(330) },
  ];
  let n = 0;
  const e = (daysAgo, kind, title, extra = {}) => ({ id: `demo-${++n}`, kind, title, date: ago(daysAgo), size: "minor", feel: 0, castIds: [], tags: [], ...extra,
    createdAt: new Date(Date.now() - daysAgo * 864e5).toISOString() });
  const entries = [
    e(365, "event", "First snow walk by the river", { feel: 2, area: "fun", body: "Hands frozen, didn't care. Promised myself more mornings like this." }),
    e(330, "win", "Got the job at Northwind", { size: "major", feel: 2, area: "work", castIds: ["c-job"], body: "Third interview. Said what I actually think and it worked." }),
    e(300, "event", "Moved into a place of my own", { size: "major", feel: 2, area: "home", body: "Boxes everywhere. First night: toast on the floor." }),
    e(260, "oops", "Booked the flight for the wrong month", { feel: -1, area: "admin", reframe: "Cost €40 to fix. Now I read dates out loud before paying." }),
    e(240, "change", "Bought a second-hand guitar", { feel: 1, area: "growth", castIds: ["c-guitar"] }),
    e(200, "setback", "Failed the first driving test", { feel: -2, area: "growth", reframe: "Two faults short. I know exactly what to practise." }),
    e(150, "event", "Mum visited for two weeks", { size: "major", feel: 2, area: "family", castIds: ["c-mum"], body: "She reorganised my kitchen. I've left it that way." }),
    e(120, "decision", "Said no to the second side project", { area: "work", feel: 1,
      decision: { options: "Take it for the money, or keep my evenings", chose: "Keep my evenings", why: "I was tired every week and it showed", expect: "More sleep, less money, no regrets", reviewBy: ago(90) },
      review: { at: new Date(Date.now() - 85 * 864e5).toISOString(), result: "better", what: "Slept better, started guitar properly.", lesson: "Protect two free evenings a week.", again: "yes" },
      recall: { box: 1, due: ago(0), n: 1 } }),
    e(90, "change", "Started cooking at home on weekdays", { feel: 1, area: "health" }),
    e(75, "win", "Passed the driving test", { size: "major", feel: 2, area: "growth", body: "Same examiner. She smiled this time." }),
    e(60, "thought", "I'm happiest when I make something with my hands", { area: "growth", feel: 1 }),
    e(40, "decision", "Sign up for the evening design course", { area: "growth",
      decision: { options: "Start now, or wait until spring", chose: "Start now", why: "Waiting never makes it easier", expect: "Tired Tuesdays, a portfolio by March", reviewBy: ago(2) } }),
    e(20, "win", "Played a full song on guitar, start to finish", { feel: 2, area: "fun", castIds: ["c-guitar"] }),
    e(14, "pattern", "I say yes to everything in December", { area: "people", feel: -1, body: "Three years running. Plan fewer things, enjoy them more." }),
    e(10, "question", "What would a calm Sunday look like?", { area: "growth" }),
    e(5, "fight", "Snapped at Priya over weekend plans", { area: "people", feel: -1, castIds: ["c-priya"],
      fight: { about: "She changed the plan last minute", myPart: "I was tired and took it out on her", resolved: false } }),
    e(1, "event", "Long call with Mum", { feel: 1, area: "family", castIds: ["c-mum"] }),
  ];
  await db.importBackup({ app: "kissa", schema: 1, entries, cast, settings: [{ key: "seenIntro", value: true }] }, { mode: "replace" });
}
