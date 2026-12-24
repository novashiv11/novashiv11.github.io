// OSS ONE Delivery: every change can be followed from the request to live. Who asked, what was checked, who said yes, what happened after. All of it is made up and lives in memory only.
// The rules are real in the code: nobody approves their own change, high risk needs two people, a red check blocks, the helper suggests and can never approve, errors above the limit take a release back by themselves.
// window.OSSDELIVERY(api) gives { view, act, count, open }. api = { me(), log(text), toast(text), render(), esc(text) }.
window.OSSDELIVERY = (api) => {
  "use strict";
  const e = api.esc, CHECKS = ["Unit tests", "Browser tests, phone and laptop", "Accessibility", "Speed budget", "Secret scan", "Known weaknesses in packages"], STEPS = ["Request", "Change", "Checks", "Approval", "Release", "Live"];
  const all = (v) => CHECKS.map(() => v), quick = matchMedia("(prefers-reduced-motion: reduce)");
  const rules = { two: true, freeze: false, limit: 1 };
  const C = [
    { id: "CH-214", title: "Show the site contact on a ticket", mod: "Service Dashboard", risk: "Low", from: "Service desk, 6 calls in one week", why: "The desk phones billing just to find a name.", by: "Riley", st: "approval", ck: all("ok"), ok: [], v: "4.12", err: .2, plan: "Take back 4.12, no data changes",
      ai: { say: "Small and safe. It only reads one more field.", note: "The contact is personal data. Show it only to people who already see the ticket." } },
    { id: "CH-215", title: "New approval steps for billing forms over €5,000", mod: "Job Billing", risk: "High", from: "Audit finding AF-07", why: "Large forms went out with one signature.", by: "Casey", st: "approval", ck: all("ok"), ok: [], v: "4.13", err: .3, plan: "Switch the new steps off, forms keep their state",
      ai: { say: "It changes who may approve money, so I marked it high risk.", note: "Ask billing for a quiet hour. 3 forms wait right now." } },
    { id: "CH-216", title: "Send quotes straight to the archive", mod: "Quote Calculator", risk: "Medium", from: "Billing team idea", why: "Quotes are saved by hand today.", by: "Riley", st: "red", ck: ["ok", "ok", "ok", "ok", "fail", "ok"], ok: [], v: "4.14", err: .2, plan: "Take back 4.14, the archive keeps its files",
      ai: { say: "The secret scan found something that looks like a password in the code.", note: "Move it to the vault and read it from there. I prepared that change for you to look at.", fix: 4 } },
    { id: "CH-213", title: "Faster search across all modules", mod: "All modules", risk: "Medium", from: "Incident INC-88, slow Mondays", why: "Search took 4 seconds at nine in the morning.", by: "Casey", st: "ready", ck: all("ok"), ok: ["Sam"], v: "4.11", err: 3.8, plan: "Take back 4.11, the old search is still there",
      ai: { say: "Fine in tests. I have no numbers for a Monday morning load.", note: "Start with 10 percent of the people and watch the errors." } },
    { id: "CH-212", title: "One sign-in for Access Requests", mod: "Access Requests", risk: "Low", from: "Launch plan, step 3", why: "It still had its own password.", by: "Riley", st: "live", ck: all("ok"), ok: ["Sam"], v: "4.10", err: .1, pct: 100, plan: "Take back 4.10", ai: { say: "No open remarks.", note: "" } }];
  C.forEach((c) => { c.ev = [["Request", c.from], ["Change", c.by + " built it"]]; if (c.ck.every((x) => x === "ok")) c.ev.push(["Checks", "6 of 6 green"]); c.ok.forEach((n) => c.ev.push(["Approval", n + " said yes"])); if (c.st === "live") c.ev.push(["Live", c.v + " for everybody"]); });
  const first = JSON.parse(JSON.stringify(C)); let sel = "", part = "";
  const by = (id) => C.find((c) => c.id === id), need = (c) => (rules.two && c.risk === "High" ? 2 : 1), WORD = { red: "Check failed", run: "Checking", approval: "Waiting for approval", ready: "Ready to release", out: "Going out", live: "Live", back: "Taken back" };
  const tone = (c) => ({ red: "red", back: "red", approval: "amb", ready: "amb", run: "grey", out: "grey" }[c.st] || "");
  // why this person may not say yes, in words; empty = may
  const barred = (c, u) => u.name === c.by ? "You built this change, so somebody else has to approve it." : c.ok.includes(u.name) ? "You said yes already. A second person is needed." : u.key === "admin" || (u.key === "desk" && c.risk === "High") ? "" : u.key === "desk" ? "The service desk approves high-risk changes only." : "Your role can look, but not approve.";
  const mine = (c, u) => c.st === "approval" ? !barred(c, u) : c.st === "ready" || c.st === "out" ? u.key === "admin" : c.st === "red" ? u.name === c.by || u.key === "admin" : false;
  const at = (c) => ({ red: 2, run: 2, approval: 3, ready: 4, out: 4, back: 4, live: 5 }[c.st]);
  function note(c, step, text) { c.ev.push([step, text]); api.log(c.id + ": " + text); }

  function list(u) { const m = C.filter((c) => mine(c, u)), r = C.filter((c) => !mine(c, u)), row = (c) => `<button type="button" class="dl-c${c.id === sel ? " on" : ""}" data-dl="${c.id}"><b>${e(c.title)}</b><span><i class="tag ${tone(c)}">${WORD[c.st]}</i> ${c.id} · ${e(c.mod)}</span></button>`;
    return `<h2>${m.length ? m.length + " need" + (m.length === 1 ? "s" : "") + " you" : "Nothing needs you"}</h2><div class="dl-l">${m.map(row).join("") || `<p class="sub">Switch role to see what waits for somebody else.</p>`}</div>${r.length ? `<h3>Everything else</h3><div class="dl-l">${r.map(row).join("")}</div>` : ""}`; }
  function proof(c, k) { const said = c.ev.filter((x) => x[0] === STEPS[k]).map((x) => x[1]);
    if (k === 0) return `<p><b>${e(c.from)}</b></p><p>${e(c.why)}</p>`;
    if (k === 1) return `<p><b>${e(c.by)}</b> built it for ${e(c.mod)}. Risk: <b>${c.risk}</b>.</p><p>If it goes wrong: ${e(c.plan)}.</p>`;
    if (k === 2) return `<ul class="dl-k">${CHECKS.map((n, i) => `<li class="${c.ck[i]}"><i></i>${n}<b>${{ ok: "green", fail: "red", run: "running", wait: "waiting" }[c.ck[i]]}</b></li>`).join("")}</ul>`;
    if (k === 3) return `<p><b>${c.ok.length} of ${need(c)}</b> ${need(c) === 1 ? "person" : "people"} said yes${c.ok.length ? ": " + c.ok.map(e).join(", ") : ""}.</p><p>${c.risk === "High" ? "High risk: the OSS admin and the service desk both decide." : "The person who built it can not approve it."}</p>`;
    if (k === 4) return c.st === "out" ? meter(c) : `<p>${said.length ? said.map(e).join("<br>") : "Not released yet. It starts with 10 percent of the people."}</p>`;
    return `<p>${said.length ? said.map(e).join("<br>") : "Not live yet."}</p>`; }
  const meter = (c) => `<p><b>${c.pct} percent</b> of the people have ${c.v}.</p><div class="dl-m" role="img" aria-label="${c.pct} percent"><i style="width:${c.pct}%"></i></div><p>Errors: <b>${c.now.toFixed(1)}%</b>, limit ${rules.limit}%.</p>`;
  function detail(c, u) { const k = part === "" ? at(c) : +part, n = at(c), no = c.st === "approval" ? barred(c, u) : "", b = (a, t, pri) => `<button type="button" class="${pri ? "pri" : ""}" data-dla="${a}">${t}</button>`; let acts = "";
    if (c.st === "red") acts = mine(c, u) ? b("fix", "Use the prepared fix", 1) : `<p class="sub">${e(c.by)} has to repair it.</p>`;
    if (c.st === "approval") acts = no ? `<p class="dl-no">${no}</p>` : b("yes", "Approve", 1) + b("no", "Send back");
    if (c.st === "ready") acts = u.key !== "admin" ? `<p class="dl-no">Only the OSS admin releases.</p>` : rules.freeze ? `<p class="dl-no">Releases are paused by a guard rail.</p>` : b("go", "Release to 10 percent", 1);
    if (c.st === "out") acts = u.key === "admin" ? b("back", "Take it back") : ""; if (c.st === "live") acts = u.key === "admin" ? b("back", "Take it back") : ""; if (c.st === "back") acts = u.key === "admin" || u.name === c.by ? b("again", "Check it again") : "";
    return `<article class="detail dl-d" aria-label="${c.id}"><div class="dl-h"><div><h2>${e(c.title)}</h2><p class="sub">${c.id} · ${e(c.mod)} · ${c.risk} risk</p></div><button type="button" data-dla="close">Close</button></div>
     <div class="dl-s" role="group" aria-label="What came from what">${STEPS.map((s, i) => `<button type="button" class="${i < n || c.st === "live" ? "done" : i === n ? "now" + (c.st === "red" || c.st === "back" ? " bad" : "") : ""}" data-dlp="${i}" aria-pressed="${i === k}"><i></i><b>${s}</b></button>`).join("")}</div>
     <div class="dl-p" aria-live="polite">${proof(c, k)}</div><div class="dl-a">${acts}</div>
     <div class="dl-ai"><b>Helper</b><p>${e(c.ai.say)} ${e(c.ai.note)}</p><small>It suggests. It can not approve or release.</small></div>
     <h3>What happened</h3><ol class="dl-ev">${c.ev.map((x) => `<li><b>${x[0]}</b> ${e(x[1])}</li>`).join("")}</ol></article>`; }
  function rails(u) { if (u.key !== "admin") return ""; const t = (k, on, a, s) => `<label class="dl-r"><input type="checkbox" data-dlr="${k}"${on ? " checked" : ""}><span><b>${a}</b><small>${s}</small></span></label>`;
    return `<h3>Guard rails</h3><div class="dl-g">${t("two", rules.two, "High risk needs two people", "The admin and the service desk")}${t("freeze", rules.freeze, "Pause all releases", "For a holiday or a big day")}</div>`; }
  function view() { const u = api.me(), c = by(sel), live = C.filter((x) => x.st === "live").length, wait = C.filter((x) => x.st === "approval").length, bad = C.filter((x) => x.st === "red" || x.st === "back").length;
    return `<h1>Delivery</h1><p class="sub">Follow any change from the request to live.</p><div class="dl-n"><span><b>${wait}</b>wait for a yes</span><span><b>${bad}</b>stopped by a check</span><span><b>${live}</b>live</span></div>
     <div class="dl${c ? " open" : ""}"><div>${list(u)}${rails(u)}</div>${c ? detail(c, u) : ""}</div>`; }

  const soon = (f, ms) => setTimeout(f, quick.matches ? 0 : ms), show = () => { if (location.hash === "#delivery") api.render(); };
  function check(c) { c.st = "run"; c.ok = []; c.ck = all("wait"); part = ""; let i = 0; const next = () => { if (c.st !== "run") return; if (i) c.ck[i - 1] = "ok"; if (i === CHECKS.length) { c.st = "approval"; note(c, "Checks", "6 of 6 green"); return show(); } c.ck[i++] = "run"; show(); soon(next, 420); }; next(); }
  function out(c) { c.st = "out"; c.pct = 10; c.now = .1; part = ""; note(c, "Release", c.v + " went to 10 percent"); show(); const way = [[10, c.err * .5], [10, c.err], [50, c.err], [100, c.err]]; let i = 0;
    const next = () => { if (c.st !== "out") return; const w = way[i++]; if (!w) { c.st = "live"; note(c, "Live", c.v + " for everybody"); return show(); } c.pct = w[0]; c.now = w[1]; if (c.now > rules.limit) { c.st = "back"; note(c, "Release", "Errors " + c.now.toFixed(1) + "%, over the limit. Taken back by itself at " + c.pct + " percent"); api.toast(c.id + " was taken back by itself"); return show(); } show(); soon(next, 900); }; soon(next, 900); }
  function act(a) { const c = by(sel), u = api.me(); if (!c || !u) return;
    if (a === "close") { sel = ""; part = ""; return api.render(); }
    if (a === "fix" && c.st === "red" && mine(c, u)) { note(c, "Change", u.name + " used the prepared fix: the password moved to the vault"); c.ai = { say: "The code reads it from the vault now.", note: "" }; return check(c); }
    if (a === "yes" && c.st === "approval" && !barred(c, u)) { c.ok.push(u.name); note(c, "Approval", u.name + " said yes"); if (c.ok.length >= need(c)) c.st = "ready"; api.toast(c.id + (c.st === "ready" ? " can be released" : " needs one more yes")); }
    if (a === "no" && c.st === "approval" && !barred(c, u)) { note(c, "Approval", u.name + " sent it back"); c.st = "back"; c.ok = []; }
    if (a === "go" && c.st === "ready" && u.key === "admin" && !rules.freeze) return out(c);
    if (a === "back" && (c.st === "live" || c.st === "out") && u.key === "admin") { c.st = "back"; c.pct = 0; note(c, "Release", u.name + " took " + c.v + " back"); api.toast(c.v + " taken back"); }
    if (a === "again" && c.st === "back" && (u.key === "admin" || u.name === c.by)) { if (c.err > rules.limit) { c.err = .3; note(c, "Change", c.by + " made it lighter"); } return check(c); }
    part = ""; api.render(); }
  document.addEventListener("click", (ev) => { const t = ev.target.closest("[data-dl],[data-dla],[data-dlp]"); if (!t || !api.me()) return; const d = t.dataset;
    if (d.dl) { sel = d.dl; part = ""; api.render(); const p = document.querySelector(".dl-d"); if (p && innerWidth < 900) p.scrollIntoView({ block: "start" }); } else if (d.dlp) { part = d.dlp; api.render(); const b = document.querySelector('[data-dlp="' + d.dlp + '"]'); if (b) b.focus({ preventScroll: true }); } else act(d.dla); });
  document.addEventListener("change", (ev) => { const k = ev.target.dataset && ev.target.dataset.dlr, u = api.me(); if (!k || !u || u.key !== "admin") return; rules[k] = ev.target.checked; api.log("Guard rail " + (k === "two" ? "two people for high risk" : "pause all releases") + (rules[k] ? " on" : " off")); api.render(); });
  // the guided demo can play again: one change goes back to how it was, the audit log keeps what happened
  const reset = (id) => { const c = by(id), f = first.find((x) => x.id === id); if (c && f) { for (const k of Object.keys(c)) delete c[k]; Object.assign(c, JSON.parse(JSON.stringify(f))); } };
  // an idea becomes a change: a new line that starts at its checks, with the idea as its request
  const add = (x) => { const id = "CH-" + (1 + Math.max(...C.map((c) => +c.id.slice(3)))), c = { id, title: x.title, mod: x.mod, risk: "Low", from: x.from, why: x.why, by: "Riley", st: "run", ck: all("wait"), ok: [], v: "4." + (id.slice(3) - 202), err: .2, plan: "Take it back, no data changes", ai: { say: "Small, and it touches one app.", note: "" }, ev: [["Request", x.from], ["Change", "Riley built it"]] }; C.unshift(c); check(c); return id; };
  const needs = () => { const u = api.me(); return u ? C.filter((c) => mine(c, u)).map((c) => ({ id: c.id, title: c.title, mod: c.mod, st: c.st })) : []; };
  return { view, act, add, needs, reset, open: (id) => { sel = id || ""; part = ""; }, count: () => { const u = api.me(); return u ? C.filter((c) => mine(c, u)).length : 0; }, state: () => C.map((c) => ({ id: c.id, st: c.st, ok: c.ok.slice(), pct: c.pct || 0, ev: c.ev.length })) };
};
