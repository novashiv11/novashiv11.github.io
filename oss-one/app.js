// OSS ONE sample: many small legacy operations tools as modules of one app.
// One sign-in (roles decide modules), one search, "ask, don't hunt", one place to patch. All data is made up.
// Nothing is stored on the device: everything lives in memory, and a reload starts fresh.
"use strict";
{
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const eur = (n) => "€" + Number(n).toLocaleString("en-IE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const ago = (n) => iso(new Date(Date.now() - n * 864e5)); // sample dates stay recent whenever you open it
const day = (d) => { const [, m, dd] = d.split("-"); return +dd + " " + MON[+m - 1]; };

const roles = {
  billing: { label: "Billing analyst", name: "Alex", mods: ["chargeable", "ecalc", "access"], approve: false, hint: "Job Billing, Quote Calculator" },
  desk: { label: "Service desk", name: "Jordan", mods: ["service", "ecalc", "access"], approve: false, hint: "Service Dashboard, Quote Calculator" },
  eng: { label: "Engineer", name: "Riley", mods: ["service", "access"], approve: false, hint: "Builds changes, can never approve their own" },
  admin: { label: "OSS admin", name: "Sam", mods: ["chargeable", "service", "ecalc", "access", "survey", "inventory"], approve: true, hint: "Every module, can approve forms" },
};
const mods = [
  { id: "chargeable", name: "Job Billing", live: true },
  { id: "service", name: "Service Dashboard", live: true },
  { id: "ecalc", name: "Quote Calculator", live: true },
  { id: "access", name: "Access Requests", live: true },
  { id: "survey", name: "Site Survey Tracker", live: false, what: "Book and follow site surveys" },
  { id: "inventory", name: "Circuit Inventory", live: false, what: "Look up circuits and where they run" },
];
// Made-up rate card: random and inflated on every load, so no figure can be read as a real price list.
const fake = (base) => Math.round((base * (1.8 + Math.random() * 1.7)) / 5) * 5;
const rates = { "Out-of-hours callout": fake(140), "Cable relocation": fake(95), "Extra cabling": fake(80), "Missed appointment": fake(95), "Site re-visit": fake(110) };

// The whole estate: every legacy app, the stage that moves it, and what it runs on today (all made up).
const APPS = [
  ["Job Billing", "Launch", "chargeable", "OldFrame 3", "Gen-2b server"], ["Service Dashboard", "Orbit", "service", "OldFrame 4", "Gen-3b server"],
  ["Quote Calculator", "Constellation", "ecalc", "OldFrame 2", "Gen-2 server"], ["Access Requests", "Constellation", "access", "OldFrame 5", "Gen-3 server"],
  ["Site Survey Tracker", "Constellation", "", "OldFrame 1", "Gen-1 server"], ["Circuit Inventory", "Constellation", "", "NewFrame 1", "Gen-4 server"],
  ["Fault Reporter", "Constellation", "", "OldFrame 4", "Gen-2b server"], ["Order Tracker", "Constellation", "", "NewFrame 2", "Gen-4 server"],
  ["Number Porting Log", "Constellation", "", "OldFrame 2", "Gen-1 server"], ["Engineer Rota", "Constellation", "", "OldFrame 5", "Gen-3b server"],
  ["Outage Notices", "Constellation", "", "NewFrame 1", "Gen-4 server"], ["Asset Register", "Constellation", "", "OldFrame 3", "Gen-2 server"],
  ["Contract Lookup", "Constellation", "", "OldFrame 4", "Gen-3 server"], ["Spares Stock", "Constellation", "", "OldFrame 2", "Gen-2 server"],
  ["Wayleave Tracker", "Constellation", "", "OldFrame 1", "Gen-1 server"], ["Field Photos", "Constellation", "", "NewFrame 1", "Gen-4 server"],
  ["Customer Contacts", "Constellation", "", "OldFrame 5", "Gen-3b server"], ["Billing Disputes", "Constellation", "", "OldFrame 3", "Gen-2b server"],
  ["KPI Reports", "Constellation", "", "NewFrame 2", "Gen-4 server"], ["Change Calendar", "Constellation", "", "OldFrame 4", "Gen-3 server"],
  ["Supplier Portal", "Constellation", "", "NewFrame 1", "Gen-4 server"], ["Training Records", "Constellation", "", "OldFrame 2", "Gen-2 server"],
].map(([name, stage, mod, fw, os]) => ({ name, stage, mod, fw, os }));

const seed = () => ({
  forms: [
    { id: "JB-1031", cust: "Northgate Logistics", job: "Out-of-hours callout", hrs: 3, st: "Invoiced", d: ago(18), by: "Alex", t: "INC-2198" },
    { id: "JB-1034", cust: "Harbour Foods", job: "Cable relocation", hrs: 6, st: "Approved", d: ago(14), by: "Alex", t: "CR-0774" },
    { id: "JB-1036", cust: "Parkside Retail", job: "Extra cabling", hrs: 8, st: "Approved", d: ago(12), by: "Robin", t: "" },
    { id: "JB-1038", cust: "Riverside Clinic", job: "Missed appointment", hrs: 1, st: "Submitted", d: ago(8), by: "Alex", t: "" },
    { id: "JB-1039", cust: "Coastline Data Centre", job: "Out-of-hours callout", hrs: 4, st: "Submitted", d: ago(7), by: "Robin", t: "INC-2207" },
    { id: "JB-1040", cust: "Hillview Offices", job: "Site re-visit", hrs: 2, st: "Draft", d: ago(6), by: "Alex", t: "" },
    { id: "JB-1041", cust: "Northgate Logistics", job: "Cable relocation", hrs: 5, st: "Submitted", d: ago(5), by: "Alex", t: "CR-0779" },
    { id: "JB-1042", cust: "Harbour Foods", job: "Out-of-hours callout", hrs: 2, st: "Draft", d: ago(4), by: "Robin", t: "INC-2210" },
    { id: "JB-1043", cust: "Parkside Retail", job: "Site re-visit", hrs: 3, st: "Submitted", d: ago(2), by: "Alex", t: "" },
    { id: "JB-1044", cust: "Coastline Data Centre", job: "Extra cabling", hrs: 10, st: "Draft", d: ago(1), by: "Alex", t: "" },
  ],
  tickets: [
    { id: "INC-2198", type: "Incident", title: "Router down at depot", cust: "Northgate Logistics", pri: "P1", st: "Resolved", own: "Jordan", d: ago(19) },
    { id: "CR-0774", type: "Change", title: "Move comms cabinet", cust: "Harbour Foods", pri: "P3", st: "Done", own: "Jordan", d: ago(16) },
    { id: "INC-2207", type: "Incident", title: "Link flapping overnight", cust: "Coastline Data Centre", pri: "P1", st: "In progress", own: "Jordan", d: ago(7) },
    { id: "CR-0779", type: "Change", title: "Relocate patch panel", cust: "Northgate Logistics", pri: "P3", st: "Approved", own: "Casey", d: ago(6) },
    { id: "INC-2210", type: "Incident", title: "Cold-room sensors offline", cust: "Harbour Foods", pri: "P2", st: "In progress", own: "Casey", d: ago(4) },
    { id: "INC-2212", type: "Incident", title: "Exports failing on monthly report", cust: "Internal", pri: "P2", st: "New", own: "", d: ago(3) },
    { id: "CR-0781", type: "Change", title: "Add Regional Lead role", cust: "Internal", pri: "P3", st: "Awaiting approval", own: "Jordan", d: ago(2) },
    { id: "INC-2213", type: "Incident", title: "Slow broadband after storm", cust: "Riverside Clinic", pri: "P1", st: "New", own: "", d: ago(1) },
  ],
  ests: [
    { id: "EST-311", cust: "Hillview Offices", desc: "Floor 2 re-cabling", tot: 2140.2, d: ago(9) },
    { id: "EST-314", cust: "Coastline Data Centre", desc: "Extra rack cabling", tot: 1476, d: ago(3) },
  ],
});
const D = seed();
const save = () => {}; // in memory only, by design
const { forms, tickets, ests } = D;
const amt = (f) => rates[f.job] * f.hrs;
const OPEN = ["New", "In progress", "Approved", "Awaiting approval"];

let user = null;
const estate = OSSESTATE({ apps: APPS, mods, can: (id) => can(id), go: (h) => go(h), ask: (id) => { S.access = id; go("m-access"); }, esc });
const ship = OSSDELIVERY({ me: () => user, log: (t) => log(t), toast: (t) => toast(t), render: () => render(), esc });
const inbox = OSSINBOX({ me: () => user, roles, mods, can: (id) => can(id), ship, forms, tickets, go: (h) => go(h), log: (t) => log(t), toast: (t) => toast(t), render: () => render(), esc,
  openTicket: (id) => { S.gt.sel = id; Object.assign(S.gt, { ty: "All", st: "All", pri: "" }); go("m-service"); }, openForm: (id) => { Object.assign(S.cf, { sel: id, st: "All", q: "", newf: false }); go("m-chargeable"); } });
const S = { cf: { st: "All", q: "", sel: null, newf: false }, gt: { ty: "All", st: "Open", pri: "", sel: null }, q: "", access: "", scan: null };

// Audit trail: every action is recorded here, in memory only (gone on reload, like everything in this sample).
const audit = [];
function log(what) { audit.unshift({ t: new Date().toLocaleTimeString("en-IE", { hour: "2-digit", minute: "2-digit", second: "2-digit" }), who: user ? user.name : "—", what }); if (audit.length > 200) audit.pop(); }
function toast(t) { log(t); const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove("on"), 2600); }
const can = (id) => user && user.mods.includes(id);
function go(h) { if (location.hash === "#" + h) render(); else location.hash = h; }
const stTag = (s) => { const c = { Draft: "grey", Submitted: "amb", New: "red", "In progress": "amb", "Awaiting approval": "amb" }[s] || ""; return `<span class="tag ${c}">${esc(s)}</span>`; };
const priTag = (p) => `<span class="tag ${p === "P1" ? "red" : p === "P2" ? "amb" : "grey"}">${p}</span>`;
function signIn(k) { user = { key: k, ...roles[k] }; log("Signed in once (single sign-on) as " + user.label); }
function signOut() { user = null; render(); }

function signin() {
  return `<section class="signin">
  <div class="art"><canvas aria-hidden="true"></canvas>
   <h1>OSS <span>ONE</span>. Every legacy tool, one app.</h1>
   <p>Today these are separate apps, each with its own login, look and quirks. Here they are modules of one app, with one sign-in, one search and one place to patch.</p>
   <div class="mods">${mods.map((m) => m.live ? `<button type="button" class="mt" data-pm="${m.id}"><span class="kn">${estate.icon(m.name, 1)}${m.name}</span><small>Tap to open after sign-in</small></button>` : `<button type="button" class="mt l" disabled aria-disabled="true"><span class="kn">${estate.icon(m.name)}${m.name}</span><small>Soon</small></button>`).join("")}</div>
   <p style="font-size:14px">Dashed modules (soon) join in Constellation. ${APPS.length} apps in the plan.</p>
  </div>
  <form id="sso">
   <h2>Sign in</h2>
   <p class="sub">Pick a sample role. Your role decides which modules you see and what you can do.</p>
   <div class="roles">${Object.entries(roles).map(([k, r]) => `<label><input type="radio" name="role" value="${k}" ${k === "admin" ? "checked" : ""}><span><b>${r.name} · ${r.label}</b><small>${r.hint}</small></span></label>`).join("")}</div>
   <p class="sub" id="pm" role="status"></p>
   <button class="pri" type="submit">Sign in once</button>
   ${window.DEMO && DEMO.on ? "" : '<a class="story" href="?demo">Or watch the story, under 2 minutes</a>'}
   <p class="sub" style="font-size:14px">In a real setup this is your normal work login (single sign-on), once, for every module.</p>
  </form></section>`;
}

function shell(inner, cur) {
  const counts = { chargeable: forms.filter((f) => f.st === "Submitted").length, service: tickets.filter((t) => OPEN.includes(t.st)).length };
  const PL = { home: "Home", apps: "All apps", delivery: "Delivery", ideas: "Ideas", patch: "Patch once", trust: "Trust & audit" }, at = mods.find((m) => m.id === cur), here = at ? at.name : PL[cur] || "Home";
  const door = (m) => { const ok = can(m.id); return `<a href="#m-${m.id}" class="${cur === m.id ? "on" : ""} ${ok ? "" : "lock"}">${m.name}${!ok ? '<span class="c">locked</span>' : !m.live ? '<span class="c">soon</span>' : counts[m.id] ? `<span class="c">${counts[m.id]}</span>` : ""}</a>`; };
  const set = (t, l) => l.length ? `<div class="h">${t}</div>${l.map(door).join("")}` : "";
  return `<div class="shell"><aside class="side">
   <div class="bar"><a class="brand" href="#home" aria-label="OSS ONE, home"><i>1</i><span>OSS ONE</span></a><button type="button" class="menu" id="menu" aria-expanded="false" aria-controls="nav"><span>${here}</span></button><button type="button" class="find" id="find" aria-expanded="${!!S.find}" aria-label="Search or ask"><svg class="es-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13M15.500 15.500L20 20"/></svg></button></div>
   <nav class="nav" id="nav">
    <a href="#home" class="${cur === "home" ? "on" : ""}">Home</a>
    <a href="#apps" class="${cur === "apps" ? "on" : ""}">All apps<span class="c">${APPS.length}</span></a>
    ${ship ? `<a href="#delivery" class="${cur === "delivery" ? "on" : ""}">Delivery${ship.count() ? `<span class="c">${ship.count()}</span>` : ""}</a>` : ""}
    <a href="#ideas" class="${cur === "ideas" ? "on" : ""}">Ideas${inbox.count() ? `<span class="c">${inbox.count()}</span>` : ""}</a>
    <a href="#patch" class="${cur === "patch" ? "on" : ""}">Patch once</a>
    <a href="#trust" class="${cur === "trust" ? "on" : ""}">Trust &amp; audit<span class="c">${audit.length}</span></a>
    ${set("Your apps", mods.filter((m) => can(m.id) && m.live))}${set("Coming soon", mods.filter((m) => can(m.id) && !m.live))}${set("Not in your role", mods.filter((m) => !can(m.id)))}
   </nav>
   <div class="me"><b>${esc(user.name)}</b>${esc(user.label)}<button id="switch">Switch role</button><button id="restart">Start over</button></div>
  </aside>
  <main>
   <div class="top${S.find || cur === "search" ? " on" : ""}"><form id="ask"><input id="q" value="${esc(S.q)}" placeholder="Search everything, or ask: forms waiting for approval" aria-label="Search or ask" autocomplete="off"><button class="pri" type="submit">Go</button></form></div>
   <div class="pad">${inner}</div>
  </main></div>`;
}

function home() {
  const h = new Date().getHours();
  const sub = forms.filter((f) => f.st === "Submitted"), open = tickets.filter((t) => OPEN.includes(t.st)), p1 = open.filter((t) => t.pri === "P1");
  const feed = [
    ...forms.map((f) => ({ d: f.d, h: `<a href="#" data-cf="${f.id}">${f.id}</a> ${esc(f.job)} · ${esc(f.cust)}`, m: "Job Billing", ok: can("chargeable") })),
    ...tickets.map((t) => ({ d: t.d, h: `<a href="#" data-gt="${t.id}">${t.id}</a> ${esc(t.title)}`, m: "Service Dashboard", ok: can("service") })),
    ...ests.map((e) => ({ d: e.d, h: `<b>${e.id}</b> ${esc(e.desc)} · ${esc(e.cust)}`, m: "Quote Calculator", ok: can("ecalc") })),
  ].filter((x) => x.ok).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 5);
  const k = [], tile = (n, go, num, say) => k.push(`<button class="kpi" data-go="${go}" style="--c:${estate.colour(n)}"><span class="kn">${estate.icon(n)}${n}</span><b>${num}</b><span>${say}</span></button>`);
  if (can("chargeable")) tile("Job Billing", "cf:Submitted", sub.length, "wait for approval");
  if (can("service")) tile("Service Dashboard", "gt:P1", p1.length, `urgent, ${open.length} open`);
  if (can("ecalc")) tile("Quote Calculator", "to:m-ecalc", ests.length, "quotes");
  if (can("access")) inbox.asks() ? tile("Access Requests", "to:m-access", inbox.asks(), "wait for you") : tile("Access Requests", "to:m-access", mods.filter((m) => m.live && can(m.id)).length, "apps you can open");
  if (ship) k.push(`<button class="kpi" data-go="to:delivery" style="--c:#5fe6a8"><span class="kn"><svg class="es-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h4M10 12h4M16 12h4M6 12a2 2 0 1 0 0 .1M12 12a2 2 0 1 0 0 .1M18 12a2 2 0 1 0 0 .1"/></svg>Delivery</span><b>${ship.count()}</b><span>${ship.count() === 1 ? "change needs you" : "changes need you"}</span></button>`);
  { const n = inbox.count(), all = inbox.state().ideas.length; k.push(`<button class="kpi" data-go="to:ideas" style="--c:#ffe08a"><span class="kn"><svg class="es-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.500 1 1.200 1 2.100h5c0-.9.400-1.600 1-2.100A6 6 0 0 0 12 3"/></svg>Ideas</span><b>${n || all}</b><span>${n ? "wait for an answer" : "sent in so far"}</span></button>`); }
  return `<div class="greet"><h1>${h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"}, ${esc(user.name)}</h1></div>
  ${inbox.next()}
  <section class="hub" aria-label="Your apps"><canvas aria-hidden="true"></canvas>
   <button class="esb" data-go="to:apps"><i>1</i><span>${mods.filter((m) => m.live).length} of ${APPS.length} apps inside. See them all</span></button>
   <div class="kpis">${k.join("")}</div></section>
  <div class="cols">
   <div class="box"><h3>Latest across your apps</h3><ul class="feed">${feed.map((x) => `<li><span>${x.h}</span><small>${x.m} · ${day(x.d)}</small></li>`).join("")}</ul></div>
  </div>`;
}

function cfView() {
  const c = S.cf, q = c.q.toLowerCase();
  const rows = forms.filter((f) => (c.st === "All" || f.st === c.st) && (!q || (f.id + f.cust + f.job).toLowerCase().includes(q)));
  const sel = forms.find((f) => f.id === c.sel);
  return `<div class="bar"><h2>Job Billing</h2><input id="cfq" value="${esc(c.q)}" placeholder="Filter by customer, job or ID" aria-label="Filter forms" style="flex:0 1 280px"><button id="cf-new">New form</button><button id="cf-csv">Copy as CSV</button></div>
  <div class="chips">${["All", "Draft", "Submitted", "Approved", "Invoiced"].map((s) => `<button data-cfst="${s}" class="${c.st === s ? "on" : ""}">${s} · ${s === "All" ? forms.length : forms.filter((f) => f.st === s).length}</button>`).join("")}</div>
  ${c.newf ? cfForm() : ""}
  <div class="split ${sel ? "sel" : ""}"><div class="scroll">${rows.length ? `<table class="stack two cf"><thead><tr><th>Form</th><th>Customer</th><th>Job</th><th>Raised</th><th>Status</th><th>Amount</th></tr></thead><tbody>${rows.map((f) => `<tr data-cf="${f.id}" class="${f.id === c.sel ? "on" : ""}"><td><b>${f.id}</b></td><td>${esc(f.cust)}</td><td>${esc(f.job)}</td><td>${day(f.d)}</td><td>${stTag(f.st)}</td><td class="n">${eur(amt(f))}</td></tr>`).join("")}</tbody></table>` : '<div class="empty">No forms match.</div>'}</div>
  ${sel ? cfDetail(sel) : ""}</div>`;
}
function cfForm() {
  return `<form class="panel" id="cf-form">
   <label>Customer<input id="cf-cust" required placeholder="Customer name"></label>
   <label>Job type<select id="cf-job">${Object.keys(rates).map((j) => `<option>${j}</option>`).join("")}</select></label>
   <label>Hours<input id="cf-hrs" type="number" min="0.5" step="0.5" value="2"></label>
   <div class="act"><button class="pri" type="submit">Save as draft</button><button type="button" id="cf-cancel">Cancel</button></div>
  </form>`;
}
function cfDetail(f) {
  const t = tickets.find((x) => x.id === f.t);
  const tl = [`Raised by ${esc(f.by)} · ${day(f.d)}`];
  if (f.st !== "Draft") tl.push("Submitted for approval");
  if (f.st === "Approved" || f.st === "Invoiced") tl.push("Approved");
  if (f.st === "Invoiced") tl.push("Invoiced");
  let acts = "";
  if (f.st === "Draft") acts = `<button class="pri" data-act="submit">Submit for approval</button>`;
  if (f.st === "Submitted") acts = user.approve ? `<button class="pri" data-act="approve">Approve</button><button data-act="reject">Send back</button>` : `<button disabled>Approve (needs approver role)</button>`;
  if (f.st === "Approved") acts = `<button class="pri" data-act="invoice">Mark invoiced</button>`;
  return `<div class="detail"><div class="bar" style="margin:0"><h3>${f.id}</h3>${stTag(f.st)}</div>
  <dl><dt>Customer</dt><dd>${esc(f.cust)}</dd><dt>Job</dt><dd>${esc(f.job)}</dd><dt>Hours</dt><dd>${f.hrs} × ${eur(rates[f.job])}</dd><dt>Amount</dt><dd>${eur(amt(f))}</dd></dl>
  <h3 style="font-size:15px">History</h3><ul class="tl">${tl.map((x) => `<li>${x}</li>`).join("")}</ul>
  ${t ? (can("service") ? `<a class="link" href="#" data-gt="${t.id}">Linked ticket: <b>${t.id}</b> ${esc(t.title)} →</a>` : `<div class="link">Linked ticket ${t.id} (your role can’t open the Service Dashboard)</div>`) : ""}
  <div class="acts">${acts}<button data-act="close">Close</button></div></div>`;
}

function gtView() {
  const g = S.gt;
  const rows = tickets.filter((t) => (g.ty === "All" || t.type === g.ty) && (g.st === "All" || OPEN.includes(t.st)) && (!g.pri || t.pri === g.pri));
  const sel = tickets.find((t) => t.id === g.sel);
  return `<div class="bar"><h2>Service Dashboard</h2><span class="sub">Incidents, changes and outage notices</span><button id="gt-csv">Copy as CSV</button></div>
  <div class="chips">${["All", "Incident", "Change"].map((s) => `<button data-gty="${s}" class="${g.ty === s ? "on" : ""}">${s === "All" ? "All types" : s === "Change" ? "Changes" : "Incidents"}</button>`).join("")}
  ${["Open", "All"].map((s) => `<button data-gst="${s}" class="${g.st === s ? "on" : ""}">${s === "Open" ? "Open only" : "Include closed"}</button>`).join("")}
  <button data-gpri="P1" class="${g.pri === "P1" ? "on" : ""}">P1 only</button></div>
  <div class="split ${sel ? "sel" : ""}"><div class="scroll">${rows.length ? `<table class="stack two gt"><thead><tr><th>ID</th><th>Title</th><th>Customer</th><th>Priority</th><th>Status</th><th>Owner</th></tr></thead><tbody>${rows.map((t) => `<tr data-gt="${t.id}" class="${t.id === g.sel ? "on" : ""}"><td><b>${t.id}</b></td><td>${esc(t.title)}</td><td>${esc(t.cust)}</td><td>${priTag(t.pri)}</td><td>${stTag(t.st)}</td><td>${esc(t.own || "Unassigned")}</td></tr>`).join("")}</tbody></table>` : '<div class="empty">No tickets match.</div>'}</div>
  ${sel ? gtDetail(sel) : ""}</div>`;
}
function gtDetail(t) {
  const f = forms.find((x) => x.t === t.id);
  return `<div class="detail"><div class="bar" style="margin:0"><h3>${t.id}</h3>${priTag(t.pri)}${stTag(t.st)}</div>
  <dl><dt>Title</dt><dd>${esc(t.title)}</dd><dt>Type</dt><dd>${t.type}</dd><dt>Customer</dt><dd>${esc(t.cust)}</dd><dt>Owner</dt><dd>${esc(t.own || "Unassigned")}</dd><dt>Opened</dt><dd>${day(t.d)}</dd></dl>
  ${f ? (can("chargeable") ? `<a class="link" href="#" data-cf="${f.id}">Billing form: <b>${f.id}</b> ${eur(amt(f))} · ${esc(f.st)} →</a>` : `<div class="link">Billing form ${f.id} raised (your role can’t open billing)</div>`) : ""}
  <div class="acts">${OPEN.includes(t.st) ? `${t.own !== user.name ? `<button data-act="assign">Assign to me</button>` : ""}<button class="pri" data-act="resolve">Resolve</button>` : ""}${!f && t.cust !== "Internal" && can("chargeable") ? `<button data-act="charge">Raise billing form</button>` : ""}<button data-act="close">Close</button></div></div>`;
}

function ecView() {
  const custs = [...new Set(forms.map((f) => f.cust))].sort();
  return `<div class="bar"><h2>Quote Calculator</h2><span class="sub">Cost estimates</span></div>
  <form class="panel" id="ec">
   <label>Customer<select id="e-c">${custs.map((c) => `<option>${esc(c)}</option>`).join("")}</select></label>
   <label>Job type<select id="e-j">${Object.keys(rates).map((j) => `<option>${j}</option>`).join("")}</select></label>
   <label>Hours<input id="e-h" type="number" min="0.5" step="0.5" value="4"></label>
   <label>Materials (€)<input id="e-m" type="number" min="0" step="1" value="120"></label>
   <label>VAT<select id="e-v"><option value="0.23">23%</option><option value="0.135">13.5%</option><option value="0">None</option></select></label>
  </form>
  <div class="box" id="ebox"><span class="sub">Estimate including VAT</span><div class="total" id="e-out"></div><p class="sub" id="e-split"></p>
  <div class="bar" style="margin:14px 0 0"><button id="e-save">Save estimate</button>${can("chargeable") ? `<button class="pri" id="e-cf">Turn into a billing form</button>` : ""}</div></div>
  <div class="box" style="margin-top:16px"><h3>Saved estimates</h3><div class="scroll"><table class="stack"><thead><tr><th>ID</th><th>Customer</th><th>Work</th><th>Date</th><th>Total</th></tr></thead><tbody>${ests.map((e) => `<tr><td><b>${e.id}</b></td><td>${esc(e.cust)}</td><td>${esc(e.desc)}</td><td>${day(e.d)}</td><td class="n">${eur(e.tot)}</td></tr>`).join("")}</tbody></table></div></div>`;
}
function accView() {
  return `<div class="bar"><h2>Access Requests</h2></div>
  <form class="panel" id="ar"><label>Module<select id="ar-m">${mods.filter((m) => m.id !== "access").map((m) => `<option value="${m.id}" ${m.id === S.access ? "selected" : ""}>${m.name}</option>`).join("")}</select></label>
  <label>Reason<input id="ar-w" required placeholder="Why you need it"></label><div class="act"><button class="pri" type="submit">Send request</button></div></form>
  <p class="sub">One request form for every module, because roles live in one place. Today each app keeps its own user table.</p>${inbox.access()}`;
}
function legacyView(m) {
  const a = APPS.find((x) => x.name === m.name);
  return `<div class="bar"><h2>${m.name}</h2><span class="tag grey">Joins in Constellation</span></div>
  <div class="box"><h3>${m.what}</h3><ul style="margin:10px 0 0;padding-left:20px">
   <li>Today it’s a separate app on ${esc(a.fw)}, running on a ${esc(a.os)}.</li>
   <li>In Constellation it gets mapped, rebuilt on the shared platform and added here as a module.</li>
   <li>After that: same sign-in, same search, same look as Job Billing.</li></ul></div>`;
}
function yours() { const l = mods.filter((x) => x.live && can(x.id)); return l.length ? `<p class="sub" style="margin:22px 0 8px">Open now in your role</p><div class="yours">${l.map((x) => `<a href="#m-${x.id}">${estate.icon(x.name, 1)}${x.name}</a>`).join("")}</div>` : ""; }
function lockedView(m) {
  S.access = m.id;
  return `<div class="box locked"><h2>${m.name} isn’t in your role</h2><p class="sub" style="margin:8px 0 14px">One sign-in doesn’t mean everyone sees everything. Roles decide which modules appear, and what you can do in them.</p><button class="pri" data-go="acc">Request access</button>${yours()}</div>`;
}

const appsView = () => estate.view();

// One control point: the next CVE is one check across the estate, not days of checking app by app.
const affected = (a) => /^OldFrame [1-5]$/.test(a.fw); // made-up rule for a made-up CVE
function patchView() {
  const sc = S.scan, done = sc ? sc.n : 0, inOne = (a) => mods.some((m) => m.id === a.mod && m.live);
  const lights = APPS.map((a, i) => { const one = inOne(a), hit = affected(a), on = i < done; return `<li class="${!on ? "" : one ? "one" : hit ? "hit" : "ok"}${sc && i === done - 1 && done < APPS.length ? " at" : ""}" title="${esc(a.fw)}, ${esc(a.os)}"><b>${esc(a.name)}</b><small>${!on ? "" : one ? "fixed once for all" : hit ? "needs a fix" : "not affected"}</small></li>`; }).join("");
  const fin = sc && done >= APPS.length, mod = APPS.filter(inOne).length, need = APPS.filter((a) => !inOne(a) && affected(a)).length;
  return `<div class="bar"><h2>Patch once</h2><span class="sub">A new weakness is found. One button checks every app.</span></div>
  <div class="pw"><button class="pri" id="scan" ${sc && !fin ? "disabled" : ""}>${fin ? "Check again" : sc ? "Checking…" : `Check all ${APPS.length} apps`}</button>
  <div class="prog"><i style="width:${Math.round((done / APPS.length) * 100)}%"></i></div></div>
  ${fin ? `<div class="scanres"><div class="kpi"><span>Apps checked</span><b>${APPS.length}</b><span>in ${(sc.ms / 1000).toFixed(1)} seconds</span></div><div class="kpi"><span>Modules in OSS ONE</span><b>${mod}</b><span>fixed by one platform patch</span></div><div class="kpi"><span>Legacy apps still exposed</span><b>${need}</b><span>until Constellation moves them</span></div></div>` : ""}
  <ul class="pl">${lights}</ul>`;
}
function scan() { log("Ran the patch scan across all " + APPS.length + " apps");
  if (S.scan && S.scan.n < APPS.length) return;
  S.scan = { n: 0, t0: Date.now(), ms: 0 };
  const tick = () => { if (!S.scan) return; S.scan.n++; S.scan.ms = Date.now() - S.scan.t0; if (location.hash === "#patch") render(); if (S.scan.n < APPS.length) setTimeout(tick, 70); };
  tick();
}

function searchView() {
  const q = S.q.toLowerCase().trim();
  const fr = can("chargeable") ? forms.filter((f) => (f.id + " " + f.cust + " " + f.job).toLowerCase().includes(q)) : [];
  const tr = can("service") ? tickets.filter((t) => (t.id + " " + t.cust + " " + t.title).toLowerCase().includes(q)) : [];
  const er = can("ecalc") ? ests.filter((e) => (e.id + " " + e.cust + " " + e.desc).toLowerCase().includes(q)) : [];
  const ar = APPS.filter((a) => a.name.toLowerCase().includes(q));
  const n = fr.length + tr.length + er.length + ar.length;
  return `<div class="results"><div class="bar"><h2>Results for “${esc(S.q)}”</h2><span class="sub">${n} across ${[fr, tr, er, ar].filter((x) => x.length).length} places</span></div>
  ${n ? "" : '<div class="empty">Nothing found. Try a customer such as Harbour Foods, or ask: forms waiting for approval.</div>'}
  ${fr.length ? `<div class="group"><h3>Job Billing</h3><ul class="feed box">${fr.map((f) => `<li><a href="#" data-cf="${f.id}">${f.id}</a> ${esc(f.job)} · ${esc(f.cust)} ${stTag(f.st)}<small>${eur(amt(f))}</small></li>`).join("")}</ul></div>` : ""}
  ${tr.length ? `<div class="group"><h3>Service Dashboard</h3><ul class="feed box">${tr.map((t) => `<li><a href="#" data-gt="${t.id}">${t.id}</a> ${esc(t.title)} ${priTag(t.pri)}<small>${esc(t.st)}</small></li>`).join("")}</ul></div>` : ""}
  ${er.length ? `<div class="group"><h3>Quote Calculator</h3><ul class="feed box">${er.map((e) => `<li><b>${e.id}</b> ${esc(e.desc)} · ${esc(e.cust)}<small>${eur(e.tot)}</small></li>`).join("")}</ul></div>` : ""}
  ${ar.length ? `<div class="group"><h3>Apps</h3><ul class="feed box">${ar.map((a) => `<li><a href="#apps" data-app="${esc(a.name)}">${esc(a.name)}</a><small>${a.stage}</small></li>`).join("")}</ul></div>` : ""}</div>`;
}

// "Ask, don't hunt": plain words land on the right module with the right filter.
function route(q) {
  const t = q.toLowerCase().trim(); if (!t) return;
  S.q = q;
  const deny = (id) => { toast(`Your role can’t open ${mods.find((m) => m.id === id).name}. Request access.`); S.access = id; go("m-access"); };
  const cf = (st) => { if (!can("chargeable")) return deny("chargeable"); Object.assign(S.cf, { st, q: "", sel: null, newf: false }); go("m-chargeable"); };
  const gt = (o) => { if (!can("service")) return deny("service"); Object.assign(S.gt, { ty: "All", st: "Open", pri: "", sel: null }, o); go("m-service"); };
  if (/approv|waiting|pending/.test(t)) return cf("Submitted");
  if (ship && /release|deploy|deliver|pipeline|roll ?back|\bch-\d+/.test(t)) { const m = t.match(/ch-\d+/); ship.open(m ? m[0].toUpperCase() : ""); return go("delivery"); }
  if (/\bideas?\b|suggest/.test(t)) return go("ideas");
  if (/draft/.test(t)) return cf("Draft");
  if (/invoiced|billed/.test(t)) return cf("Invoiced");
  if (/new form|raise|charge/.test(t)) { if (!can("chargeable")) return deny("chargeable"); Object.assign(S.cf, { st: "All", sel: null, newf: true }); return go("m-chargeable"); }
  if (/\bp1\b|urgent|critical/.test(t)) return gt({ pri: "P1" });
  if (/incident|outage|fault|down/.test(t)) return gt({ ty: "Incident" });
  if (/change/.test(t)) return gt({ ty: "Change" });
  if (/ticket|service/.test(t)) return gt({});
  if (/estimate|quote|cost|calc/.test(t)) { if (!can("ecalc")) return deny("ecalc"); return go("m-ecalc"); }
  if (/cve|patch|vulnerab/.test(t)) return go("patch");
  if (/access|permission|role/.test(t)) return go("m-access");
  go("search");
}

function trustView() {
  const ok = user.key === "admin";
  const checks = [["One sign-in", "Single sign-on for every module: one password, one place to switch it off when someone leaves."],
    ["Least privilege", "Your role decides what you see. Billing can't open Access Requests; the desk can't approve forms."],
    ["Every action audited", "Who did what, and when, in one log. Below, live from this session."],
    ["Patch once", "Old apps each needed their own fix. On the platform, one fix covers every module."],
    ["Data stays in-house", "Runs inside the company network. This public sample uses made-up data and stores nothing."]];
  return `<h1>Trust &amp; audit</h1><p class="sub">What a security or architecture review asks first, answered on one screen.</p>
  <div class="trust">${checks.map((c) => `<div class="tc"><b>✓ ${c[0]}</b><span>${c[1]}</span></div>`).join("")}</div>
  <h2>Audit log <span class="sub">(this session)</span></h2>
  ${ok ? (audit.length ? `<table class="tbl"><thead><tr><th>Time</th><th>Who</th><th>What</th></tr></thead><tbody>${audit.map((a) => `<tr><td>${a.t}</td><td>${esc(a.who)}</td><td>${esc(a.what)}</td></tr>`).join("")}</tbody></table>` : '<p class="sub">Nothing yet. Approve a form or run a scan, then come back.</p>')
    : '<p class="locked">Only the OSS admin role can read the audit log. That is least privilege at work. Switch role to see it.</p>'}`;
}

function render() {
  const app = $("#app");
  if (!user) { app.innerHTML = signin(); bind(); estate.mini(app.querySelector(".art canvas")); return; }
  const h = (location.hash || "#home").slice(1);
  let inner, cur = "home";
  if (h === "search") { cur = "search"; inner = searchView(); }
  else if (h === "apps") { cur = "apps"; inner = appsView(); }
  else if (h === "delivery" && ship) { cur = "delivery"; inner = ship.view(); }
  else if (h === "ideas") { cur = "ideas"; inner = inbox.ideas(); }
  else if (h === "patch") { cur = "patch"; inner = patchView(); }
  else if (h === "trust") { cur = "trust"; inner = trustView(); }
  else if (h.startsWith("m-")) {
    const m = mods.find((x) => x.id === h.slice(2)); cur = m ? m.id : "home";
    inner = !m ? home() : !can(m.id) ? lockedView(m) : m.id === "chargeable" ? cfView() : m.id === "service" ? gtView() : m.id === "ecalc" ? ecView() : m.id === "access" ? accView() : legacyView(m);
  } else inner = home();
  app.innerHTML = shell(inner, cur);
  bind(); estate.mount(app); const hb = app.querySelector(".hub"); if (hb) estate.hub(hb);
}

const csv = (rows, keys) => [keys.join(","), ...rows.map((r) => keys.map((k) => `"${String(r[k] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
async function copy(t, n) { try { await navigator.clipboard.writeText(t); toast(`Copied ${n} rows as CSV`); } catch (e) { toast("Copy is blocked here"); } }
const nextCf = () => "JB-" + (1 + Math.max(...forms.map((f) => +f.id.slice(3))));

function bind() {
  const sso = $("#sso");
  let pend = null;
  for (const t of document.querySelectorAll("[data-pm]")) t.addEventListener("click", () => { pend = t.dataset.pm; const nm = mods.find((m) => m.id === pend).name; $("#pm").textContent = `You will open ${nm} after sign-in.`; $("#sso button[type=submit]").focus(); });
  if (sso) sso.addEventListener("submit", (e) => { e.preventDefault(); signIn(sso.querySelector("input:checked").value); toast(`Signed in once as ${user.name}`); go(pend && can(pend) ? "m-" + pend : "home"); });
  const ask = $("#ask"); if (ask) ask.addEventListener("submit", (e) => { e.preventDefault(); route($("#q").value); });
  const sw = $("#switch"); if (sw) sw.addEventListener("click", signOut);
  const fi = $("#find"); if (fi) fi.addEventListener("click", () => { S.find = !S.find; const t = document.querySelector(".top"); t.classList.toggle("on", S.find); fi.setAttribute("aria-expanded", String(S.find)); if (S.find) $("#q").focus(); });
  const rs = $("#restart"); if (rs) rs.addEventListener("click", () => location.reload());
  const cfq = $("#cfq"); if (cfq) cfq.addEventListener("input", () => { S.cf.q = cfq.value; const p = cfq.selectionStart; render(); const n = $("#cfq"); n.focus(); n.setSelectionRange(p, p); });
  const nw = $("#cf-new"); if (nw) nw.addEventListener("click", () => { S.cf.newf = !S.cf.newf; render(); $("#cf-cust")?.focus(); });
  const cn = $("#cf-cancel"); if (cn) cn.addEventListener("click", () => { S.cf.newf = false; render(); });
  const ff = $("#cf-form");
  if (ff) {
    if (S.cf.pre) { $("#cf-cust").value = S.cf.pre; S.cf.pre = ""; }
    ff.addEventListener("submit", (e) => { e.preventDefault(); const id = nextCf(); forms.push({ id, cust: $("#cf-cust").value.trim(), job: $("#cf-job").value, hrs: +$("#cf-hrs").value || 1, st: "Draft", d: iso(new Date()), by: user.name, t: S.cf.link || "" }); save(); Object.assign(S.cf, { newf: false, st: "All", q: "", sel: id, link: "" }); toast(`${id} saved as draft`); render(); });
  }
  const cc = $("#cf-csv"); if (cc) cc.addEventListener("click", () => { const r = forms.filter((f) => S.cf.st === "All" || f.st === S.cf.st).map((f) => ({ ...f, amount: amt(f) })); copy(csv(r, ["id", "cust", "job", "hrs", "amount", "st", "d"]), r.length); });
  const gc = $("#gt-csv"); if (gc) gc.addEventListener("click", () => copy(csv(tickets, ["id", "type", "title", "cust", "pri", "st", "own", "d"]), tickets.length));
  const sb = $("#scan"); if (sb) sb.addEventListener("click", scan);
  const ec = $("#ec");
  if (ec) {
    const calc = () => { const lab = rates[$("#e-j").value] * (+$("#e-h").value || 0), mat = +$("#e-m").value || 0, v = +$("#e-v").value, net = lab + mat; return { lab, mat, vat: net * v, tot: net * (1 + v) }; };
    const upd = () => { const c = calc(); $("#e-out").textContent = eur(c.tot); $("#e-split").textContent = `Labour ${eur(c.lab)} + materials ${eur(c.mat)} + VAT ${eur(c.vat)}`; };
    ec.addEventListener("input", upd); upd();
    $("#e-save").addEventListener("click", () => { const id = "EST-" + (1 + Math.max(...ests.map((e) => +e.id.slice(4)))); ests.unshift({ id, cust: $("#e-c").value, desc: $("#e-j").value, tot: calc().tot, d: iso(new Date()) }); save(); toast(`${id} saved`); render(); });
    const ecf = $("#e-cf"); if (ecf) ecf.addEventListener("click", () => { const id = nextCf(); forms.push({ id, cust: $("#e-c").value, job: $("#e-j").value, hrs: +$("#e-h").value || 1, st: "Draft", d: iso(new Date()), by: user.name, t: "" }); save(); Object.assign(S.cf, { st: "All", q: "", sel: id, newf: false }); toast(`Estimate became ${id} in Job Billing`); go("m-chargeable"); });
  }
  const ar = $("#ar"); if (ar) ar.addEventListener("submit", (e) => { e.preventDefault(); inbox.ask($("#ar-m").value, $("#ar-w").value); });
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-app],[data-cf],[data-gt],[data-cfst],[data-gty],[data-gst],[data-gpri],[data-go],[data-act]");
  if (!el) return;
  const d = el.dataset;
  if (el.tagName === "A") e.preventDefault();
  if (d.app) { estate.open(d.app); go("apps"); return; }
  if (d.cf) { if (!can("chargeable")) return; S.cf.sel = d.cf; if (!forms.find((f) => f.id === d.cf && (S.cf.st === "All" || f.st === S.cf.st))) S.cf.st = "All"; S.cf.q = ""; go("m-chargeable"); return; }
  if (d.gt) { if (!can("service")) return; S.gt.sel = d.gt; Object.assign(S.gt, { ty: "All", st: "All", pri: "" }); go("m-service"); return; }
  if (d.cfst) { S.cf.st = d.cfst; S.cf.sel = null; render(); return; }
  if (d.gty) { S.gt.ty = d.gty; S.gt.sel = null; render(); return; }
  if (d.gst) { S.gt.st = d.gst; S.gt.sel = null; render(); return; }
  if (d.gpri) { S.gt.pri = S.gt.pri ? "" : "P1"; S.gt.sel = null; render(); return; }
  if (d.go) { const [w, v] = d.go.split(":"); if (w === "to") { if (v === "apps") estate.open(""); go(v); } else if (w === "cf") { Object.assign(S.cf, { st: v, sel: null, q: "" }); go("m-chargeable"); } else if (w === "gt") { Object.assign(S.gt, v === "P1" ? { ty: "All", st: "Open", pri: "P1", sel: null } : { ty: "All", st: "Open", pri: "", sel: null }); go("m-service"); } else if (w === "acc") go("m-access"); return; }
  if (d.act) {
    const a = d.act;
    if (a === "close") { S.cf.sel = null; S.gt.sel = null; render(); return; }
    const f = forms.find((x) => x.id === S.cf.sel), t = tickets.find((x) => x.id === S.gt.sel);
    if (location.hash === "#m-chargeable" && f) {
      if (a === "submit") { f.st = "Submitted"; toast(`${f.id} submitted for approval`); }
      if (a === "approve") { f.st = "Approved"; toast(`${f.id} approved`); }
      if (a === "reject") { f.st = "Draft"; toast(`${f.id} sent back to draft`); }
      if (a === "invoice") { f.st = "Invoiced"; toast(`${f.id} marked invoiced`); }
    } else if (t) {
      if (a === "assign") { t.own = user.name; if (t.st === "New") t.st = "In progress"; toast(`${t.id} assigned to you`); }
      if (a === "resolve") { t.st = t.type === "Change" ? "Done" : "Resolved"; toast(`${t.id} closed`); }
      if (a === "charge") { Object.assign(S.cf, { st: "All", sel: null, newf: true, link: t.id, pre: t.cust }); go("m-chargeable"); return; }
    }
    save(); render();
  }
});
// Small screens: each table cell carries its column name, so rows read as cards.
new MutationObserver(() => { for (const c of document.querySelectorAll(".stack td:not([data-l])")) { let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan; c.dataset.l = c.closest("table").rows[0].cells[i]?.textContent || ""; } }).observe(document.body, { childList: true, subtree: true });
// phone: one button says where you are and opens every place at once, so nothing has to be slid back and forth (C254)
function menu(on) { const s = document.querySelector("aside.side"), b = $("#menu"); if (!s || !b) return; s.classList.toggle("open", on); b.setAttribute("aria-expanded", String(on)); }
document.addEventListener("click", (e) => { const s = document.querySelector("aside.side"); if (!s) return; if (e.target.closest("#menu")) return menu(!s.classList.contains("open")); if (s.classList.contains("open") && (e.target.closest(".nav a") || !e.target.closest("aside.side"))) menu(false); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && document.querySelector("aside.side.open")) { menu(false); $("#menu").focus(); } });
addEventListener("hashchange", () => { render(); if (innerWidth <= 800) scrollTo(0, 0); });

// Hooks for the demo tour (demo-tour.js).
window.OSS = {
  signIn(k) { signIn(k); S.q = ""; go("home"); },
  signOut, ask(q) { if (!user) signIn("admin"); S.q = q; route(q); },
  open(id) { if (!user) signIn("admin"); const f = forms.find((x) => x.id === id); if (f && f.st !== "Submitted") f.st = "Submitted"; S.cf.sel = id; S.cf.st = "All"; S.cf.q = ""; go("m-chargeable"); }, // replay-safe: the form is waiting again
  change(k, id) { if (!user || user.key !== k) signIn(k); ship.open(id); go("delivery"); },
  estate: () => estate.state(),
  inbox: () => inbox.state(),
  story(k, h) { inbox.reset(); this.as(k, h); if (location.hash === "#" + h) render(); },
  picture(n, s) { if (!user) signIn("admin"); estate.open(n, s); go("apps"); },
  replay(k, id) { ship.reset(id); this.change(k, id); },
  delivery: () => ship && ship.state(),
  as(k, h) { if (!user || user.key !== k) signIn(k); go(h); },
};
render();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}
