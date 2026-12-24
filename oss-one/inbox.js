// OSS ONE inbox: nobody's question gets lost. An idea gets an answer and can become a change; a request for access gets a yes for 30 days or a no with a reason; Home names the one next thing for your role.
// Made up and in memory only. Rules in the code: only the OSS admin answers, nobody answers their own question, a no always carries a reason.
// window.OSSINBOX(api) gives { ideas, access, next, send, ask, act, count, reset, state }. api = { me(), roles, mods, can(id), ship, estate, forms, tickets, openTicket(id), openForm(id), go(hash), log(t), toast(t), render(), esc(t) }.
window.OSSINBOX = (api) => {
  "use strict";
  const e = api.esc, LATER = ["Another change does this already", "Too little use for the work", "After month 3"];
  const seed = () => ({
    ideas: [
      { id: "ID-57", t: "Remind me when a form waits longer than 2 days", by: "Alex", mod: "Job Billing", more: 4, st: "new" },
      { id: "ID-56", t: "Show open tickets on the site survey", by: "Jordan", mod: "Service Dashboard", more: 1, st: "new" },
      { id: "ID-55", t: "Show the site contact on a ticket", by: "Jordan", mod: "Service Dashboard", more: 6, st: "yes", ch: "CH-214" },
      { id: "ID-52", t: "Print the whole ticket list every morning", by: "Robin", mod: "Service Dashboard", more: 0, st: "no", why: "Too little use for the work" }],
    asks: [{ id: "AR-31", key: "billing", by: "Alex", mod: "service", why: "I need the ticket behind a billing form", st: "new" }] });
  let D = seed(); const boss = () => { const u = api.me(); return !!u && u.key === "admin"; }, name = (id) => (api.mods.find((m) => m.id === id) || {}).name || id;
  const may = (x) => boss() && x.st === "new" && x.by !== api.me().name, num = (l, p) => p + (1 + Math.max(...l.map((x) => +x.id.slice(3))));
  let no = ""; // the question that is waiting for the reason of a no
  const GO = { red: "a check stopped it", run: "is being checked", approval: "waits for approval", ready: "is ready to release", out: "is going out", live: "is live", back: "was taken back" };

  const btns = (x, yes, act) => !may(x) ? "" : no === x.id ? `<div class="in-why"><span>Why not?</span>${LATER.map((w, i) => `<button type="button" data-in="no" data-id="${x.id}" data-w="${i}">${w}</button>`).join("")}</div>`
    : `<div class="in-b"><button type="button" class="pri" data-in="${act}" data-id="${x.id}">${yes}</button><button type="button" data-in="why" data-id="${x.id}">Not now</button></div>`;
  // idea -> answer -> change -> live: what became of it, always in the same four places
  function way(x) { const s = x.ch ? (api.ship.state().find((c) => c.id === x.ch) || {}).st : "", step = x.st === "new" ? 1 : x.st === "no" ? 1 : s === "live" ? 3 : 2; return `<ol class="in-w" aria-label="What became of it">${["Idea", "Answer", "Change", "Live"].map((w, i) => `<li class="${i < step || s === "live" ? "done" : i === step ? (x.st === "no" ? "bad" : "now") : ""}">${w}</li>`).join("")}</ol>
    <p class="in-s">${x.st === "new" ? "Waits for an answer, before tomorrow evening." : x.st === "no" ? "Not now: " + e(x.why.charAt(0).toLowerCase() + x.why.slice(1)) + "." : `Yes. <button type="button" class="in-l" data-in="open" data-id="${x.id}">${x.ch}</button> ${GO[s] || "was made"}.`}</p>`; }
  const row = (x) => `<li class="in-r" data-row="${x.id}"><h3>${e(x.t)}</h3><p class="sub">${x.id}, ${e(x.by)}, ${e(x.mod)}${x.more ? ". " + x.more + " more " + (x.more === 1 ? "person wants" : "people want") + " this" : ""}</p>${way(x)}${btns(x, "Make it a change", "make")}</li>`;
  function ideas() { const n = D.ideas.filter((x) => x.st === "new"), r = D.ideas.filter((x) => x.st !== "new");
    return `<h1>Ideas</h1><p class="sub">Every idea gets an answer, and you can see what became of it.</p>
    <form id="in-f" class="in-f"><label for="in-t">What would make your work easier?</label><div><input id="in-t" required maxlength="90" placeholder="One sentence is enough" autocomplete="off"><button class="pri" type="submit">Send</button></div></form>
    ${n.length ? `<h2>Waiting for an answer</h2><ul class="in-l0">${n.map(row).join("")}</ul>` : ""}${r.length ? `<h2>Answered</h2><ul class="in-l0">${r.map(row).join("")}</ul>` : ""}`; }
  function access() { const u = api.me(), l = D.asks.filter((x) => boss() || x.by === u.name); if (!l.length) return "";
    return `<h2 class="in-h">${boss() ? "Requests" : "Your requests"}</h2><ul class="in-l0">${l.map((x) => `<li class="in-r" data-row="${x.id}"><h3>${e(x.by)} asks for ${e(name(x.mod))}</h3><p class="sub">${x.id}. ${e(x.why)}</p><p class="in-s">${x.st === "new" ? "Waits for the OSS admin." : x.st === "yes" ? "Given for 30 days, then it ends by itself." : "Not now: " + e(x.why2.toLowerCase()) + "."}</p>${btns(x, "Give it for 30 days", "give")}</li>`).join("")}</ul>`; }

  // the one next thing: the most urgent first, only what this role can really do
  function list() { const u = api.me(), L = []; if (!u) return L; const p1 = api.can("service") ? api.tickets.filter((t) => t.pri === "P1" && !t.own && t.st === "New") : [], sub = api.can("chargeable") ? api.forms.filter((f) => f.st === "Submitted" && u.approve) : [], dr = api.can("chargeable") && !u.approve ? api.forms.filter((f) => f.st === "Draft") : [];
    p1.forEach((t) => L.push({ k: "Urgent ticket without an owner", t: t.title, s: t.cust, b: "Open it", f: () => api.openTicket(t.id) }));
    if (boss()) D.asks.filter(may).forEach((x) => L.push({ k: "Somebody can not work yet", t: x.by + " asks for " + name(x.mod), s: x.why, b: "Decide", f: () => api.go("m-access") }));
    api.ship.needs().forEach((c) => L.push({ k: c.st === "red" ? "A check stopped this change" : c.st === "ready" ? "Ready to release" : "Waits for your yes", t: c.title, s: c.id + ", " + c.mod, b: "Look at it", f: () => { api.ship.open(c.id); api.go("delivery"); } }));
    sub.forEach((f) => L.push({ k: "Form waits for approval", t: f.job, s: f.cust, b: "Open it", f: () => api.openForm(f.id) })); dr.forEach((f) => L.push({ k: "Draft, not sent yet", t: f.job, s: f.cust, b: "Finish it", f: () => api.openForm(f.id) }));
    if (boss()) D.ideas.filter(may).forEach((x) => L.push({ k: "Idea without an answer", t: x.t, s: x.by + ", " + x.mod, b: "Answer", f: () => api.go("ideas") }));
    return L; }
  function next() { const L = list(), x = L[0]; return x ? `<section class="nx" aria-label="Next for you"><div><small>${e(x.k)}</small><h2>${e(x.t)}</h2><p>${e(x.s)}</p></div><button type="button" data-in="next">${x.b}</button>${L.length > 1 ? `<p class="nx-m">Then ${L.length - 1} more, the next one shows by itself.</p>` : ""}</section>` : `<section class="nx" aria-label="Next for you"><div><small>Next for you</small><h2>Nothing waits for you</h2><p>Have an idea? Every one gets an answer.</p></div><button type="button" data-in="idea">Send an idea</button></section>`; }

  function send(t) { t = String(t || "").trim().slice(0, 90); const u = api.me(); if (!t || !u) return ""; const id = num(D.ideas, "ID-"), m = api.mods.find((x) => u.mods.includes(x.id)); D.ideas.unshift({ id, t, by: u.name, mod: m ? m.name : "All modules", more: 0, st: "new" }); api.toast(id + " received. You get an answer before tomorrow evening"); api.render(); return id; }
  function ask(mod, why) { const u = api.me(); if (!u) return ""; if (u.mods.includes(mod)) { api.toast("You can open " + name(mod) + " already"); return ""; } if (D.asks.some((x) => x.by === u.name && x.mod === mod && x.st === "new")) { api.toast("You asked for this already"); return ""; }
    const id = num(D.asks, "AR-"); D.asks.unshift({ id, key: u.key, by: u.name, mod, why: String(why).trim().slice(0, 90), st: "new" }); api.toast(id + " sent to the OSS admin"); api.render(); return id; }
  function act(a, id, w) { const u = api.me(); if (!u) return; if (a === "next") { const x = list()[0]; return x && x.f(); } if (a === "idea") return api.go("ideas");
    const x = D.ideas.concat(D.asks).find((y) => y.id === id); if (!x) return; if (a === "open") { api.ship.open(x.ch); return api.go("delivery"); } if (!may(x)) return;
    if (a === "why") { no = no === id ? "" : id; return api.render(); } const idea = D.ideas.includes(x);
    if (a === "no") { const r = LATER[+w]; if (!r) return; x.st = "no"; if (idea) x.why = r; else x.why2 = r; api.toast(id + ": not now, " + r.toLowerCase()); }
    else if (a === "make" && idea) { x.st = "yes"; x.ch = api.ship.add({ title: x.t, mod: x.mod, from: "Idea " + id + " from " + x.by, why: x.more ? x.more + " more people want this." : "Asked by " + x.by + "." }); api.toast(id + " is now " + x.ch); }
    else if (a === "give" && !idea) { x.st = "yes"; const r = api.roles[x.key]; if (r && !r.mods.includes(x.mod)) r.mods.push(x.mod); api.toast(x.by + " can open " + name(x.mod) + " for 30 days"); }
    no = ""; api.render(); }
  document.addEventListener("click", (ev) => { const t = ev.target.closest("[data-in]"); if (t && api.me()) act(t.dataset.in, t.dataset.id, t.dataset.w); });
  document.addEventListener("submit", (ev) => { if (ev.target.id !== "in-f") return; ev.preventDefault(); send(ev.target.querySelector("input").value); });
  return { ideas, access, next, send, ask, act, reset: () => { D = seed(); no = ""; const b = api.roles.billing; if (b) b.mods = b.mods.filter((m) => m !== "service"); }, count: () => boss() ? D.ideas.filter(may).length : 0, asks: () => boss() ? D.asks.filter(may).length : 0,
    state: () => ({ ideas: D.ideas.map((x) => ({ id: x.id, st: x.st, ch: x.ch || "", why: x.why || "" })), asks: D.asks.map((x) => ({ id: x.id, st: x.st })), next: list().map((x) => x.k + ": " + x.t) }) };
};
