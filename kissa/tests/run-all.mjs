// The ship gate: one command, one scorecard. Exits 1 if any stage fails.
//   node kissa/tests/run-all.mjs                     unit, e2e, textscan, hooks, upgrade, migrate, demo, a11y, monkey (short), soak (90 days), visual (only with --baseline)
//   node kissa/tests/run-all.mjs --full              long monkey (2 min per locale x theme) and a 365-day soak
//   node kissa/tests/run-all.mjs --baseline DIR      also compare screens against the baselines in DIR
//   node kissa/tests/run-all.mjs --only e2e,a11y     run just these stages;  --skip e2e   run all but these;  --seed N   seed for monkey and soak
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { HERE, ROOT, flag, opt, fmtMs } from "./lab.mjs";

const FULL = flag("full"), BASE = opt("baseline", process.env.KISSA_BASELINES || ""), SEED = opt("seed", "1");
const ONLY = opt("only", "").split(",").filter(Boolean), SKIP = opt("skip", "").split(",").filter(Boolean);
const T = (f) => path.join(HERE, f);
const stages = [
  { name: "unit", cmd: ["node", ["--test", ...fs.readdirSync(HERE).filter((f) => f.endsWith(".test.mjs")).map(T)]], count: (o) => ({ pass: +(o.match(/# pass (\d+)/) || [])[1] || 0, fail: +(o.match(/# fail (\d+)/) || [])[1] || 0 }) },
  { name: "e2e", cmd: ["node", [T("e2e.mjs")]] },
  { name: "textscan", cmd: ["node", [T("textscan.mjs")]] },
  { name: "hooks", cmd: ["node", [T("hooks.mjs")]] },
  { name: "upgrade", cmd: ["node", [T("upgrade.mjs")]] },
  { name: "migrate", cmd: ["node", [T("migrate.mjs")]] },
  { name: "demo", cmd: ["node", [T("demo.mjs")]] },
  { name: "a11y", cmd: ["node", [T("a11y.mjs")]] },
  { name: "monkey", cmd: ["node", [T("monkey.mjs"), "--seconds", FULL ? "120" : "10", "--seed", SEED]] },
  { name: "soak", cmd: ["node", [T("soak.mjs"), "--days", FULL ? "365" : "90", "--seed", SEED]] },
  { name: "visual", cmd: BASE ? ["node", [T("visual.mjs"), "--baseline", BASE]] : null, skipWhy: "no --baseline" },
];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kissa-runall-"));
const rows = [];
const t00 = Date.now();
for (const s of stages) {
  if ((ONLY.length && !ONLY.includes(s.name)) || SKIP.includes(s.name) || !s.cmd) { rows.push({ name: s.name, status: "skipped", note: SKIP.includes(s.name) ? "--skip" : ONLY.length ? "not in --only" : s.skipWhy }); continue; }
  process.stdout.write(`\n=== ${s.name} ...`);
  const t0 = Date.now();
  const log = path.join(tmp, `${s.name}.log`), out = fs.createWriteStream(log);
  const code = await new Promise((res) => {
    const p = spawn(s.cmd[0], s.cmd[1], { cwd: ROOT, env: process.env });
    p.stdout.pipe(out, { end: false }); p.stderr.pipe(out, { end: false });
    p.on("close", (c) => { out.end(); res(c); });
  });
  await new Promise((r) => out.on("close", r));
  const text = fs.readFileSync(log, "utf8");
  const m = [...text.matchAll(/(\d+) passed, (\d+) failed/g)].pop();
  const c = s.count ? s.count(text) : m ? { pass: +m[1], fail: +m[2] } : { pass: 0, fail: 0 };
  const ok = code === 0 && c.fail === 0 && (c.pass > 0);
  rows.push({ name: s.name, status: ok ? "PASS" : "FAIL", pass: c.pass, fail: c.fail, ms: Date.now() - t0, log, text });
  console.log(` ${ok ? "PASS" : "FAIL"} (${fmtMs(Date.now() - t0)})`);
  if (!ok) {
    const lines = text.split("\n").filter((l) => /^✗|^not ok|failed|Error|error:/i.test(l)).slice(0, 12);
    console.log(lines.length ? lines.map((l) => `    ${l.slice(0, 300)}`).join("\n") : text.split("\n").slice(-12).join("\n"));
    console.log(`    full log: ${log}`);
  }
}
const w = Math.max(...rows.map((r) => r.name.length));
console.log(`\nSCORECARD${FULL ? " (--full)" : ""}\n${"-".repeat(w + 40)}`);
for (const r of rows) console.log(`${r.name.padEnd(w)}  ${r.status.padEnd(7)} ${r.status === "skipped" ? `(${r.note})` : `${String(r.pass).padStart(4)} passed ${String(r.fail).padStart(3)} failed  ${fmtMs(r.ms).padStart(7)}`}`);
const failed = rows.filter((r) => r.status === "FAIL");
console.log(`${"-".repeat(w + 40)}\n${failed.length ? `FAILED: ${failed.map((r) => r.name).join(", ")}` : "ALL GREEN"}  total ${fmtMs(Date.now() - t00)}`);
if (!failed.length) fs.rmSync(tmp, { recursive: true, force: true });
process.exit(failed.length ? 1 : 0);
