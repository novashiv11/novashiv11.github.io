// ShivOps Core, part 1 of 2: the data. One adapter that turns what the app has ALREADY loaded into one tree for core.js.
// It asks for nothing new and counts nothing twice: every number comes from the function the old screen itself uses
// (LEWORLD, COCKPIT, MGRTRUTH, MGRPROJ, MGRPLAN, MGRPULSE, MGRDAK, MGRMAP, WALK, MGR, YOU, SOULFORGE, UMBRA, MISSION, MGRCOST).
// Soulforge and the Codex are read by their own loaders, once per page, the same as when he opens those screens.
// Owner = his own data. Demo and visitor = the app's made-up sample. Unknown is said ("Not loaded", "Not checked"), never guessed.
//
// A node: { id, n: name, v: value, w: words, c: colour, g: shape, s: state ("you" | "run" | "bad" | ""), at: read at (ms), max: old after (ms),
//   head: one sentence, rows: [{ t, v, s }], empty: the honest line when there are no rows, link: id of the place it belongs with,
//   act: { l, go }: the existing screen with the full detail, move: one thing that waits on him, kids: [nodes], past(day): what is on record for that day }
(function () {
  "use strict";
  const W = window, D = document;
  const HOUR = 36e5, DAY = 864e5, MAXROWS = 40, MAXKIDS = 10;
  const demo = () => !!(W.DEMO || {}).on;
  const own = () => D.documentElement.classList.contains("owner") && !demo();

  // ---- small words ----
  const ms = x => { const n = typeof x === "number" ? x : x ? Date.parse(x) : 0; return n > 0 ? n : 0; };
  const span = t => { const s = Math.max(0, (Date.now() - t) / 1e3); return s < 90 ? "just now" : s < 5400 ? Math.round(s / 60) + " min ago" : s < 172800 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " days ago"; };
  const ahead = t => { const m = Math.round((t - Date.now()) / 6e4); return m <= 0 ? "now due" : m < 90 ? "in " + m + " min" : m < 2880 ? "in " + Math.round(m / 60) + " h" : "in " + Math.round(m / 1440) + " days"; };
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dayKey = d => d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  const dayWord = d => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d || ""); return m ? +m[3] + " " + MON[m[2] - 1] : ""; };
  const many = (n, one, more) => n + " " + (n === 1 ? one : more || one + "s");
  const cap = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  const short = (t, words, letters) => W.LE.clip(String(t || "").replace(/^sample[:\s·]*/i, ""), words, letters) || W.LE.clip(t, words, letters) || "Item";
  // "2 need you" -> ["2", "need you"]; "Tests fail" -> ["", "Tests fail"]
  const split = t => { const m = /^(\d+%?)\s+(.+)$/.exec(t || ""); return m ? [m[1], m[2]] : ["", t || ""]; };

  // ---- the look of each place: colour and shape. Pink is kept for what needs him, green for what is checked ----
  const LOOK = {
    codex: ["#8FA8FF", "book"], plan: ["#B7E36B", "floors"], pulse: ["#6FD8F2", "radar"], control: ["#5CB8FF", "tower"], ideas: ["#FF9A73", "globe"], road: ["#D9B08C", "arch"],
    quests: ["#CFE6F2", "octa"], walk: ["#F2D27A", "strand"], apps: ["#4FD1BD", "ring"], you: ["#E9C7D6", "house"], soul: ["#A88BFF", "knot"]
  };
  // the ring starts at the top; places that belong together stand side by side
  const ORDER = ["quests", "control", "plan", "road", "walk", "pulse", "ideas", "apps", "you", "soul", "codex"];

  let nodes = new Map();
  const node = (id, n, o) => { const x = Object.assign({ id, n, v: "", w: "", s: "", rows: [], kids: [], head: "", empty: "Nothing here yet." }, o); x.v = x.v == null ? "" : String(x.v); x.rows = x.rows.filter(Boolean);
    if (x.rows.length > MAXROWS) x.rows = x.rows.slice(0, MAXROWS).concat({ t: many(x.rows.length - MAXROWS, "more line") + " on the full screen", v: "" }); return x; };
  // a ring holds at most ten things: the rest go one step deeper, behind "More"
  const fold = (id, kids) => kids.length <= MAXKIDS ? kids : kids.slice(0, MAXKIDS - 1).concat(node(id + "/more", "More", { v: String(kids.length - MAXKIDS + 1), w: "more", g: "ico", kids: fold(id + "/more", kids.slice(MAXKIDS - 1)) }));
  const tab = screen => () => W.TAB(screen); // act.go = the screen; act.then = what opens on it, once it is there
  const sign = w => { const p = W.LEWORLD.places().find(x => x.id === w); return p ? { t: p.value || "", tone: p.tone } : { t: "", tone: "" }; };
  const NOT = { v: "\u2013", w: "not loaded" };

  // ---- every number about every version (vstats.json: written from records only, null = nobody recorded it). Asked for once, when he opens Releases ----
  const VS = { ok: null, err: "", busy: false };
  function loadVersions() {
    if (VS.busy || VS.ok) return; const again = !!VS.err; VS.busy = true; VS.err = "";
    W.MGRDATA("vstats.json", again).then(j => { if (!j || !Array.isArray(j.versions) || !j.versions.length) throw 0; VS.ok = j; }).catch(s => { VS.err = s === 404 ? "They are not in your private notes yet." : "Open this again to retry."; }).then(() => { VS.busy = false; });
  }
  const SAMPLE_WORDS = ["Garden app, first try", "Shelf list added", "Watering days", "Bigger buttons", "Drip line sketch", "Seed box", "Sun map", "Quiet evening colours", "Faster start", "Basil page", "Lunch box list", "Pots picked", "Shopping list template", "Garden app 1.3 live"];
  // made up, for demo and visitor: the first ones have gaps, as real old ones do
  const sampleVersions = () => ({ versions: SAMPLE_WORDS.map((t, i) => { const red = [0, 1, 0, 2][i % 4], old = i < 4; return { v: i + 1, at: new Date(Date.now() - (13 - i) * 31 * HOUR - 18 * 6e4).toISOString(), hours: i ? 31 : null, runs: old ? null : red + 1, red: old ? null : red, wasted: old ? null : 0, flaky: old ? null : i % 3, red_by: [], checks: i < 2 ? null : 40 + i * 9, suites: i < 2 ? null : 3 + i, test_min: old ? null : 4 + i, timed_runs: old ? 0 : red + 1, added: 120 + i * 37 % 300, removed: 20 + i * 11 % 90, files: 3 + i % 5, commits: 1 + i % 4, note: t }; }).reverse() });
  function versions() { const j = own() ? VS.ok : sampleVersions(), l = j.versions.filter(x => x && x.v != null).slice().sort((a, b) => a.v - b.v), counted = l.filter(x => x.runs != null); return { list: l, tried: counted.length, first: counted.filter(x => x.runs === 1).length, lines: l.reduce((a, x) => a + (x.added || 0), 0) }; }

  // ---- HQ ----
  function hq() {
    const C = W.COCKPIT, s = C.src(), st = s.state || {}, F = C.fresh, miss = C.miss(), L = W.MGRTRUTH.limits(), gate = W.MGRTRUTH.gate(), top = sign("hq"), [v, w] = split(top.t);
    const Q = st.queue || {}, qAt = ms(Q.as_of), on = C.now(), P = s.patrol || {}, pAt = ms(P.as_of), by = P.findings_by_severity || {}, events = ((s.pulse || {}).events || []);
    const ships = events.filter(e => e && e.k === "ship" && e.v).slice().reverse(), last = C.lastShip(s), status = (W.MGRQ || {}).status || {};
    const reset = k => { const at = /@(\S+)$/.exec(String(status[k] || "")); return at && ms(at[1]) ? ", resets " + ahead(ms(at[1])) : ""; };
    const lims = [["5-hour limit", "s5h"], ["Week, all models", "wkall"], ["Week, Fable", "wkfable"]].filter(x => L[x[1]] != null), most = lims.length ? Math.max(...lims.map(x => L[x[1]])) : null;
    const alerts = demo() || own() ? W.MISSION.alerts().map(a => ({ t: cap(String(a.t).trim()), v: a.lv === "bad" ? "red" : "look", s: a.lv === "bad" ? "bad" : "" })) : C.sampleAlerts().map(a => ({ t: a[0], v: a[1] }));
    const cost = own() ? W.MGRCOST() : null, T = cost && cost.data ? cost.data.time || {} : null, sc = own() ? null : W.MGRSAMPLE.cost;
    const heard = /^last heard/i.test(top.t);
    return { v: v || "", w, s: top.tone === "red" ? "bad" : top.tone === "blue" ? "run" : "", at: qAt, max: F.queue, kids: [
      node("control/now", "Now", { v: miss || heard ? "\u2013" : on.length, w: miss ? miss.toLowerCase() : heard ? top.t : "running", s: on.length ? "run" : "", g: "ico", at: ms((s.live || {}).at) || qAt, max: F.live * 2, head: on.length ? many(on.length, "job") + " running now" : miss || (heard ? cap(top.t) : "Nothing is running"),
        rows: on.map(r => ({ t: cap(r.full), v: r.at ? span(r.at) : "now", s: "run" })), empty: heard ? "Claude has not been heard from for a while, so nobody can say what runs now." : miss ? "The list of jobs is not loaded yet." : "Claude is not working on anything right now.", link: "control/queue", act: { l: "Open HQ", go: tab("control") } }),
      node("control/queue", "Queue", Object.assign(Q.open == null || !qAt ? Object.assign({}, NOT) : { v: Q.open, w: "waiting" }, { g: "floors", at: qAt, max: F.queue, head: Q.open == null ? "The queue is not loaded" : many(+Q.open, "job") + " wait, " + (+Q.running || 0) + " running",
        rows: (s.jobs || []).slice().sort((a, b) => (b.st === "~") - (a.st === "~")).map(i => ({ t: C.name(i), v: i.st === "~" ? "running" : "waiting", s: i.st === "~" ? "run" : "" })), empty: miss ? "The jobs are not loaded yet." : "No jobs are waiting.", link: "quests", act: { l: "Open the queue", go: tab("control"), then: () => W.COCKPIT.sheet("queue") } })),
      node("control/limits", "Limits", Object.assign(most == null ? Object.assign({}, NOT) : { v: most + "%", w: "most used" }, { g: "strand", s: most >= 90 ? "bad" : "", at: L.at, max: F.limits, head: most == null ? "The limits are not loaded" : most >= 90 ? "One limit is nearly used up" : most >= 70 ? "One limit is getting tight" : "Plenty left",
        rows: lims.map(x => ({ t: x[0] + reset(x[1]), v: L[x[1]] + "%", s: L[x[1]] >= 90 ? "bad" : "" })), empty: "No reading of the limits yet.", link: "control/now", act: { l: "Open limits", go: tab("control"), then: () => W.COCKPIT.sheet("limits") } })),
      node("control/guard", "Guard", Object.assign(!pAt ? Object.assign({}, NOT) : { v: (+by.critical || 0) + (+by.high || 0) + (+by.normal || 0), w: "to look at" }, { g: "octa", s: +by.critical ? "bad" : "", at: pAt, max: F.guard, head: !pAt ? "The guard has not reported yet" : +by.critical ? many(+by.critical, "critical thing") + " to fix" : (P.findings || []).length ? "Nothing critical" : "Nothing found",
        rows: (P.findings || []).map(f => ({ t: f.what || "No words were written down", v: f.severity || "normal", s: f.severity === "critical" ? "bad" : "" })), empty: pAt ? "The last look found nothing." : "The guard has not reported yet.", link: "codex", act: { l: "Open Guard", go: tab("control"), then: () => W.COCKPIT.sheet("guard") } })),
      node("control/ships", "Releases", { stats: own() && !VS.ok ? null : versions(), note: VS.ok || !own() ? "" : VS.err ? "The numbers of each version are not loaded. " + VS.err : "Loading the numbers of each version.", wake: own() && !VS.ok ? loadVersions : null, v: last ? C.version(last.v) : "\u2013", w: last ? "live version" : miss ? "not loaded" : "none yet", g: "ring", at: last ? ms(last.at) : 0, max: F.ship, stamp: "Shipped", head: last ? C.version(last.v) + " is live" : "No release found",
        rows: ships.map(e => ({ t: C.version(e.v) + "  " + W.MGRNEWS(e), v: ms(e.at) ? span(ms(e.at)) : dayWord(e.d) })), empty: miss ? "The releases are not loaded yet." : "No release is written down yet.", link: "pulse/ship", act: { l: "Open Pulse", go: tab("pulse") },
        past: day => { const l = ships.filter(e => dayOf(e) <= day); return l.length ? { v: C.version(l[0].v), w: "was live", rows: l.map(e => ({ t: C.version(e.v) + "  " + W.MGRNEWS(e), v: dayWord(dayOf(e)) })) } : null; } }),
      node("control/tests", "Tests", { v: { ok: "Pass", bad: "Fail", old: "Old", none: "\u2013" }[gate.tone] || "\u2013", w: gate.word, g: "arch", s: gate.tone === "bad" ? "bad" : "", at: gate.at, max: F.gate, head: gate.word,
        rows: gate.at ? [{ t: "Last full test run", v: span(gate.at) }, last ? { t: "Version that is live", v: C.version(last.v) } : null].concat(events.filter(e => e && (e.k === "pass" || e.k === "fail")).slice(-12).reverse().map(e => ({ t: W.MGRNEWS(e), v: e.k === "pass" ? "passed" : "failed", s: e.k === "fail" ? "bad" : "" }))) : [], empty: "No test run is written down for this version.", link: "control/ships", act: { l: "Open HQ", go: tab("control") } }),
      node("control/alerts", "Alerts", { v: alerts.length, w: alerts.length ? "to look at" : "all clear", s: alerts.some(a => a.s) ? "bad" : "", g: "radar", at: qAt, max: F.queue, head: alerts.length ? many(alerts.length, "alert") : "All clear", rows: alerts, empty: "Apps, tests, limits and dates were checked. Nothing is wrong.", link: "control/guard", act: { l: "Open alerts", go: tab("control"), then: () => W.COCKPIT.more(true, "alerts") } }),
      node("control/cost", "Cost", sc ? { v: sc.hours, w: "hours of work", g: "house", head: sc.hours + " hours over " + sc.days + " days", rows: [{ t: "Build time", v: sc.hours + " h" }, { t: "Active days", v: sc.days }, { t: "Releases", v: sc.ships }], link: "control/limits", act: { l: "Open HQ", go: tab("control") } }
        : Object.assign(T && T.hours != null ? { v: T.hours, w: "hours of work" } : Object.assign({}, NOT), { g: "house", head: T && T.hours != null ? T.hours + " hours so far" : "The cost figures are not here", at: T ? ms(cost.data.updated) : 0, max: 7 * DAY,
          rows: T ? [T.hours != null ? { t: "Build time", v: T.hours + " h" } : null, T.active_days != null ? { t: "Active days", v: T.active_days } : null, T.commits != null ? { t: "Saved changes", v: T.commits } : null].concat((cost.data.subscriptions || []).filter(x => x.amount != null).map(x => ({ t: x.plan || x.name || "Plan", v: (x.currency || "\u20ac") + x.amount }))) : [],
          empty: cost && cost.err ? "The cost figures could not be loaded." : "The cost figures are still loading.", link: "control/limits", act: { l: "Open HQ", go: tab("control") } }))] };
  }
  const dayOf = e => String(e.d || String(e.at || "").slice(0, 10));

  // ---- Quests: his moves stand first, each one a tap away from its answer ----
  function quests() {
    const P = W.MGRPROJ, M = P.model(), top = sign("quests"), [v, w] = split(top.t), ok = P.state(), you = M.you, at = ms(M.at), max = W.COCKPIT.fresh.queue, SHOW = 5;
    const move = x => node("quests/" + x.id, short(P.say({ t: x.t, say: x.say, you: true }, 60), 4, 30), { v: "1", w: "needs you", s: "you", g: "octa", move: x, head: W.LE.move(x), at, max, link: "control/queue", act: { l: "Open Quests", go: tab("quests") }, rows: [{ t: x.t, v: "" }].concat(x.note ? [{ t: x.note, v: "" }] : []) });
    const row = word => l => ({ t: P.say(l), v: l.proof ? l.proof : word || (l.st === "park" ? "parked" : l.st === "run" ? "running" : "open"), s: l.st === "run" ? "run" : "" });
    const got = k => k === "side" || k === "done" ? ok.ok : ok.ok || M.you; // running and open also come from the queue
    const group = (k, n, l, words, empty, o) => node("quests/" + k, n, Object.assign(got(k) ? { v: l.length, w: words } : Object.assign({}, NOT), { at, max, head: got(k) ? l.length ? n + ": " + l.length : n + ": none" : n + ": not loaded", rows: l.map(row(k === "done" ? "no proof yet" : "")), empty: got(k) ? empty : "The quest list is not loaded yet.", act: { l: "Open Quests", go: tab("quests") } }, o));
    const mine = you ? you.slice(0, SHOW).map(move) : [];
    if (you && you.length > SHOW) mine.push(node("quests/moves", "More for you", { v: you.length - SHOW, w: "need you", s: "you", kids: fold("quests/moves", you.slice(SHOW).map(move)) }));
    if (!you || !you.length) mine.push(node("quests/moves", "For you", { v: you ? 0 : "\u2013", w: you ? "all clear" : top.t.toLowerCase(), at, max, head: you ? "Nothing waits on you" : "Your list is not loaded", empty: you ? "Claude has the rest." : "Something may wait for you. It tries again by itself.", link: "control/queue", act: { l: "Open Quests", go: tab("quests") } }));
    return { v, w, s: you && you.length ? "you" : "", at, max, kids: mine.concat([
      group("run", "Running", M.run, "running", "No quest is running.", { s: M.run.length ? "run" : "", link: "control/now", g: "tower" }), group("open", "Open", M.open, "to do", "No open quests.", { link: "plan", g: "floors" }),
      group("side", "Side quests", M.side, "ideas", "No side quests.", { link: "ideas", g: "ring" }), group("done", "Done", M.done, "finished", "Nothing is finished yet.", { link: "pulse/ship", g: "arch" })]) };
  }

  // ---- Plan: one thing per floor of the building site ----
  function plan() {
    const A = W.MGRPLAN, p = A.now(); if (!p) return Object.assign({}, NOT, { empty: "The plan is not loaded yet. It tries again by itself." });
    const ph = p.phases || [], all = A.tally([].concat(...ph.map(x => x.items || []))), at = ms(p.updated), rank = { "being built": 0, next: 1, "your step": 2, later: 3, done: 4 };
    return { v: all.pct + "%", w: all.done + " of " + all.n + " steps done", at, max: 7 * DAY, stamp: "Written", kids: fold("plan", ph.map((x, i) => { const n = A.tally(x.items || []);
      return node("plan/" + (x.id || i), short(x.name, 4, 24), { v: n.done, w: "of " + n.n + " done", s: (x.items || []).some(k => A.word(k) === "being built") ? "run" : "", g: ["floors", "house", "tower", "cube"][i % 4], at, max: 7 * DAY, stamp: "Written", head: x.name, sub: x.why || "", empty: "No steps on this floor yet.", link: "quests/open", act: { l: "Open Plan", go: tab("plan") },
        rows: (x.items || []).map(k => ({ t: k.say || k.t, v: A.word(k) })).sort((a, b) => rank[a.v] - rank[b.v]) }); })) };
  }

  // ---- Pulse: the log, one thing per kind. It is dated, so the time slider can look back ----
  function pulse() {
    const P = W.MGRPULSE, miss = { empty: "The log is not loaded yet. Nothing is shown rather than something old." }; if (!P) return Object.assign({}, NOT, miss);
    const row = e => ({ t: P.title(e), v: ms(e.at) ? span(ms(e.at)) : dayWord(P.day(e)) }), then = k => day => { const l = P.list(k).filter(e => P.day(e) <= day); return { v: l.length, w: "by then", rows: l.map(e => ({ t: P.title(e), v: dayWord(P.day(e)) })) }; };
    const G = { idea: "ico", ask: "radar", ship: "tower", pass: "octa", fail: "knot", block: "cube" }, all = P.list("all"), at = all[0] ? ms(all[0].at) || ms(P.day(all[0])) : 0;
    const LINK = { idea: "ideas", ask: "ideas", ship: "control/ships", pass: "control/tests", fail: "control/tests", block: "quests" };
    return { v: P.count("all"), w: P.count("all") === 1 ? "event" : "events", at, max: 2 * DAY, stamp: "Newest", past: then("all"), kids: P.kinds.map(k => node("pulse/" + k, k === "block" ? "Was blocked" : P.name(k), { v: P.count(k), w: P.count(k) === 1 ? "event" : "events", g: G[k], at, max: 2 * DAY, stamp: "Newest in the log", head: P.name(k) + ": " + many(P.count(k), "event"),
      rows: P.list(k).map(row), empty: "No events of this kind.", link: LINK[k], act: { l: "Open Pulse", go: tab("pulse") }, past: then(k) })) };
  }

  // ---- Dak: letters by where they are ----
  function dak() {
    const K = W.MGRDAK, top = sign("dak"), [v, w] = split(top.t), l = K.letters(), at = own() ? ((W.MGRFRESH || {}).at ? W.MGRFRESH.at("dak") : 0) : 0, ok = K.ready();
    const G = [["turn", "Your turn", ["turn"], "radar"], ["sent", "On the way", ["sent", "replied"], "strand"], ["work", "Being done", ["running", "queued"], "tower"], ["answered", "Answered", ["answered"], "globe"], ["shipped", "Done", ["shipped", "shipped-np"], "octa"], ["parked", "Parked", ["parked"], "cube"]];
    const none = { turn: "Every answer has been seen.", sent: "No letter waits to be read.", work: "No letter is being worked on.", answered: "No answered letters.", shipped: "No letter is finished yet.", parked: "Nothing is parked." };
    return { v: v || (/^No new/.test(top.t) ? "0" : ""), w: /^No new/.test(top.t) ? "new letters" : w, at, max: HOUR, kids: G.map(g => { const x = l.filter(i => g[2].includes(i.k)); return node("ideas/" + g[0], g[1], Object.assign(ok ? { v: x.length, w: x.length === 1 ? "letter" : "letters" } : Object.assign({}, NOT), { g: g[3], at, max: HOUR, head: x.length ? many(x.length, "letter") : g[1] + ": none",
      rows: x.map(i => ({ t: i.t, v: i.w + ", " + span(ms(i.at)) })), empty: ok ? none[g[0]] : "Your letters are not loaded yet.", link: g[0] === "work" ? "control/queue" : "pulse/ask", act: { l: "Open Dak", go: tab("ideas") } })); }) };
  }

  // ---- Road: the stages and what is proven on each ----
  function road() {
    const R = W.MGRMAP, S = R.stages(), top = sign("map"), l = S && S.stages; if (!l || !l.length) return Object.assign({}, NOT, { empty: "The stages are not loaded yet." });
    const here = R.here(l), at = own() ? ms(S.as_of) : 0;
    return { v: String(here + 1), w: "of " + l.length + ", stage now", say: top.t, at, max: DAY, kids: fold("road", l.map((x, i) => { const c = R.stat(x); return node("road/" + (x.id || i), short(x.name, 3, 22), { v: c.p + "/" + c.t, w: i === here ? "you are here" : "proven", s: i === here ? "run" : "", g: ["floors", "tower", "radar", "arch", "strand", "house"][i % 6], at, max: DAY, head: x.name + (x.gloss ? ", " + x.gloss : ""), sub: x.meaning || "",
      rows: (x.checks || []).map(k => ({ t: k.text || k.t || "Check", v: k.proven ? "proven" : "open", s: k.proven ? "ok" : "" })), empty: "No checks are written down for this stage.", link: i === here ? "quests/run" : "plan", act: { l: "Open Road", go: tab("road") } }); })) };
  }

  // ---- Path: behind, today, ahead. Dated, so the slider works both ways ----
  function path() {
    const K = W.WALK.read(); if (!K) return Object.assign({}, NOT, { empty: "The path is not loaded yet." });
    const back = K.stops.slice(0, K.past).reverse(), on = K.stops.slice(K.past + 1), due = on.filter(s => s.k === "due"), later = on.filter(s => s.k !== "due"), les = K.stops.filter(s => s.l), go = { l: "Open Path", go: tab("walk") };
    const dues = t => due.filter(s => s.n >= t).map(s => ({ t: s.t + (s.next ? ". Next: " + s.next : ""), v: s.n - t === 0 ? "today" : many(s.n - t, "day"), s: s.n - t <= 1 ? "bad" : "" }));
    return { v: K.past, w: "stops behind you", empty: K.gone || "The path is empty.", kids: [
      node("walk/behind", "Behind", { v: K.past, w: "stops", g: "strand", head: many(K.past, "stop") + " behind you", sub: K.gone, rows: back.map(s => ({ t: s.t, v: s.d || K.word[s.k] })), empty: "Nothing behind you yet.", link: "pulse/ship", act: go }),
      node("walk/today", "Today", { v: due.length ? K.left(due[0].n) : "0", w: due.length ? "to the next date" : "due today", g: "ico", s: "run", head: due.length ? "Next up: " + due[0].t : "Nothing is due", sub: K.gone, rows: due.slice(0, 1).map(s => ({ t: s.next || s.t, v: K.when(s.d) })).concat(back.slice(0, 3).map(s => ({ t: s.t, v: s.d || K.word[s.k] }))), empty: "No dates and no stops yet.", link: "quests", act: go,
        ahead: t => { const l = dues(t); return { v: l.length ? l[0].v : "0", w: l.length ? "to the next date" : "dates left", rows: l }; } }),
      node("walk/ahead", "Dates", { v: due.length, w: due.length === 1 ? "date ahead" : "dates ahead", g: "arch", head: due.length ? many(due.length, "date") + " ahead" : "No dates ahead", sub: K.gone, rows: dues(0), empty: K.gone || "No deadline is written down.", link: "control/alerts", act: go, ahead: t => { const l = dues(t); return { v: l.length, w: "still ahead", rows: l }; } }),
      node("walk/later", "Up ahead", { v: later.length, w: "hopes", g: "house", head: later.length ? many(later.length, "stop") + " still to reach" : "Nothing drawn ahead", rows: later.map(s => ({ t: s.t, v: s.d || "one day" })), empty: "Nothing is drawn further ahead.", link: "road", act: go }),
      node("walk/lessons", "Lessons", { v: les.length, w: "learned", g: "book", head: many(les.length, "lesson"), rows: les.slice().reverse().map(s => ({ t: s.l, v: s.d || "" })), empty: "No lesson is written down yet.", link: "soul/patterns", act: go })] };
  }

  // ---- Apps: the counts over the grid ----
  function apps() {
    const A = W.MGR, c = A.tally(), l = A.list(), chk = A.checked(), at = own() || !demo() ? (chk ? chk.at : 0) : 0, G = [["up", "Live", c.up, "live", "ring"], ["bld", "In build", c.bld, "being built", "tower"], ["pv", "Private", c.pv, "private", "cube"], ["wait", "Not checked", c.wait, "not checked", "radar"], ["down", "Down", c.down, "down", "knot"]], ST = { up: "up", bld: "soon", pv: "private", wait: "", down: "down" };
    const row = word => a => ({ t: a.name, v: a.changed ? "changed " + span(ms(a.changed)) : word }), week = l.filter(a => a.changed && Date.now() - ms(a.changed) < 7 * DAY).sort((a, b) => ms(b.changed) - ms(a.changed)), go = { l: "Open Apps", go: tab("apps") };
    if (!c.all) return Object.assign({}, NOT, { empty: "The list of apps is not loaded yet." });
    return { v: c.up || !c.wait ? c.up : "\u2013", w: c.up || !c.wait ? "live" : "not checked yet", at, max: 10 * 6e4, s: c.down ? "bad" : "", kids: G.filter(g => g[2] || g[0] === "up").map(g => node("apps/" + g[0], g[1], { v: g[2], w: g[3], g: g[4], s: g[0] === "down" ? "bad" : "", at, max: 10 * 6e4, head: many(g[2], "app") + " " + g[3], rows: l.filter(a => a.state === ST[g[0]]).map(row(g[3])), empty: "No app was seen live yet.", link: g[0] === "bld" ? "control/now" : "road", act: go }))
      .concat(node("apps/week", "This week", { v: week.length, w: "changed", g: "strand", at, max: 10 * 6e4, head: many(week.length, "app") + " changed this week", rows: week.map(row("")), empty: "No app has a change from this week on record.", link: "pulse/ship", act: go })) };
  }

  // ---- Home: his values and what the app has learned ----
  const CONF = { high: "sure", med: "likely", low: "a guess" };
  function home() {
    const Y = W.YOU, z = Y.state(), d = z.data, go = { l: "Open Home", go: tab("you") }, b = n => ({ t: Y.bare(n.text), v: CONF[n.conf] || "" });
    const here = [node("you/sync", "Sync", { v: W.MGRSYNC && W.MGRSYNC.lastCheck ? "On" : "\u2013", w: Y.sync(), g: "radar", head: Y.sync(), rows: [{ t: "This device", v: own() ? "unlocked" : "sample only" }, { t: Y.mode(), v: "" }], link: "control/alerts", act: go })];
    if (!d) return { v: "\u2013", w: z.err ? "not loaded" : "loading", empty: z.err || "Still reading what you have taught it.", kids: here };
    const vs = Y.values(d), at = ms(d.digested), o = { at, max: 7 * DAY, stamp: "Learned", act: go };
    return Object.assign({ v: d.nodes.length, w: d.nodes.length === 1 ? "belief" : "beliefs" }, o, { kids: fold("you", [node("you/values", "Values", Object.assign({ v: vs.length, w: "values", g: "octa", head: vs.length ? many(vs.length, "value") + " you hold" : "No values yet", rows: vs.map(b), empty: "No values are written down yet.", link: "soul/decisions" }, o))]
      .concat(Y.books(d).map((k, i) => node("you/" + k.sec.toLowerCase().replace(/[^a-z0-9]+/g, "-"), short(k.sec, 4, 24), Object.assign({ v: k.ns.length, w: k.ns.length === 1 ? "belief" : "beliefs", g: ["book", "ring", "globe", "strand", "knot"][i % 5], head: k.sec, rows: k.ns.map(b), empty: "Nothing here yet.", link: "soul/patterns" }, o))), here)) });
  }

  // ---- Soulforge: his decisions, level, patterns ----
  function soul() {
    const F = W.SOULFORGE, S = F.state, ok = F.read(), go = { l: "Open Soulforge", go: tab("soul") };
    if (ok !== "ok") return { v: "\u2013", w: ok.toLowerCase(), empty: ok === "Loading" ? "Still reading your decisions." : "Your decisions are not loaded. They load by themselves when the connection is back." };
    const ds = S.ds.slice().sort((a, b) => ms(b.at) - ms(a.at)), at = ds[0] ? ms(ds[0].at) : 0, L = S.L, o = { at, max: 14 * DAY, stamp: "Last decision" }, bare = t => cap(String(t || "").replace(/^sample[:\s\u00b7]*/i, ""));
    const row = d => ({ t: bare(d.choice), v: dayWord(d.at) }), sure = { high: 0, med: 1, low: 2 };
    const fac = {}; S.ds.forEach(d => (d.factors || []).forEach(f => { fac[f] = (fac[f] || 0) + 1; }));
    return Object.assign({ v: S.ds.length, w: S.ds.length === 1 ? "decision" : "decisions", past: day => { const l = ds.filter(d => String(d.at || "").slice(0, 10) <= day); return { v: l.length, w: "by then", rows: l.map(row) }; } }, o, { kids: [
      node("soul/decisions", "Decisions", Object.assign({ v: S.ds.length, w: "made", g: "ico", head: many(S.ds.length, "decision") + ". Each one is a star", rows: ds.map(row), empty: "No decision is written down yet.", link: "quests", act: go, past: day => { const l = ds.filter(d => String(d.at || "").slice(0, 10) <= day); return { v: l.length, w: "by then", rows: l.map(row) }; } }, o)),
      node("soul/beliefs", "Beliefs", Object.assign({ v: S.nodes.length, w: "beliefs", g: "globe", head: many(S.nodes.length, "belief") + ", surest first", rows: S.nodes.slice().sort((a, b) => sure[a.conf] - sure[b.conf]).map(n => ({ t: bare(n.text), v: CONF[n.conf] })), empty: "No beliefs yet.", link: "you/values", act: go }, o)),
      node("soul/weighs", "What weighs", Object.assign({ v: Object.keys(fac).length, w: "reasons", g: "strand", head: "What drove your decisions", rows: Object.keys(fac).sort((a, b) => fac[b] - fac[a]).map(f => ({ t: bare(f), v: many(fac[f], "time") })), empty: "No reasons are written down yet.", link: "soul/decisions", act: go }, o)),
      node("soul/patterns", "Patterns", Object.assign({ v: S.ins.length, w: "seen", g: "knot", head: "What it has noticed", rows: S.ins.map(t => ({ t: cap(String(t).replace(/sample:\s*/gi, "")), v: "" })), empty: "Not enough decisions to see a pattern.", link: "you/values", act: go }, o)),
      node("soul/level", "Level", Object.assign({ v: L ? L.n : "\u2013", w: L ? L.name : "", g: "tower", head: L ? "Level " + L.n + ", " + L.name : "No level yet", rows: L ? [{ t: "Weight of your decisions", v: L.w }, L.next ? { t: "Next level, " + L.next, v: "at " + L.need } : { t: "This is the top level", v: "" }] : [], empty: "No level yet.", link: "soul/story", act: go }, o)),
      node("soul/story", "Story", Object.assign({ v: S.tl.length, w: S.tl.length === 1 ? "turn" : "turns", g: "arch", head: "How it grew", rows: S.tl.slice().reverse().map(e => ({ t: bare(e.t), v: dayWord(e.d) })), empty: "No story is written down yet.", link: "walk/behind", act: go }, o))] });
  }

  // ---- Codex: the rules, by branch ----
  function codex() {
    const U = W.UMBRA, M = U.model(), go = { l: "Open Codex", then: () => W.CODEX.open() };
    if (!M) return { v: "\u2013", w: U.state() ? "not loaded" : "tap to read", empty: U.state() ? "Your rules could not be loaded." : "Reading your rules.", wake: () => U.load() };
    const at = own() ? ms(M.as_of) : 0, o = { at, max: 7 * DAY };
    return Object.assign({ v: M.L.length, w: M.L.length === 1 ? "rule" : "rules" }, o, { kids: fold("codex", M.G.map((g, i) => node("codex/" + g.i, short(g.n, 4, 24), Object.assign({ v: g.ns.length, w: g.ns.length === 1 ? "rule" : "rules", g: ["book", "octa", "arch", "cube"][i % 4], head: g.n, rows: g.ns.map(r => ({ t: r.rule, v: U.guard(r) + (r.bn ? ", broken " + r.bn + "x" : ""), s: r.due ? "bad" : "" })), empty: "No rules in this branch.", link: "control/guard", act: go }, o)))) });
  }

  // ---------- the tree ----------
  const READ = { control: hq, quests, plan, pulse, ideas: dak, road, walk: path, apps, you: home, soul, codex };
  function build() {
    nodes = new Map();
    const names = {}; W.LE.PLACES.forEach(p => { names[p.id] = p; });
    const ids = ORDER.filter(id => names[id]).concat(W.LE.PLACES.map(p => p.id).filter(id => !ORDER.includes(id))); // a new place joins the ring by itself
    const kids = ids.map(id => { let x; try { x = READ[id] ? READ[id]() : NOT; } catch (e) { x = Object.assign({}, NOT, { empty: "This part could not be read.", err: String(e && e.message || e) }); }
      const [c, g] = LOOK[id] || ["#CFE6F2", "cube"]; return node(id, names[id].n, Object.assign({ g, act: id === "codex" ? { l: "Open Codex", then: () => W.CODEX.open() } : { l: "Open " + names[id].n, go: tab(id) } }, x, { c, near: names[id].near, link: names[id].near[0] || "control" })); });
    const q = sign("quests"), [v, w] = split(q.t), P = W.MGRPULSE;
    const root = node("", "ShivOps", { v: v || (q.t === "All clear" ? "0" : "\u2013"), w: v ? w : q.t === "All clear" ? "need you, all clear" : q.t.toLowerCase(), g: "ico", c: "#CFE6F2", kids,
      past: day => P ? { v: P.list("all").filter(e => P.day(e) === day).length, w: "events that day" } : null, ahead: t => { const K = W.WALK.read(), n = K ? K.stops.filter(s => s.k === "due" && s.n === t).length : 0; return K ? { v: n, w: n === 1 ? "date that day" : "dates that day" } : null; } });
    (function walk(n, p) { n.p = p; if (!n.c) n.c = p.c; nodes.set(n.id, n); n.kids.forEach(k => walk(k, n)); })(root, null);
    return root;
  }
  // what is known for another day. Only dated things have an answer; for the rest it says so
  function when(n, T) {
    if (!T) return n; const d = new Date(); d.setDate(d.getDate() + T);
    const x = T < 0 ? n.past && n.past(dayKey(d)) : n.ahead && n.ahead(T);
    return Object.assign({}, n, { rows: [], kids: n.kids, s: "", at: 0 }, x || { v: "\u2013", w: T < 0 ? "not on record" : "not known yet", empty: T < 0 ? "Nobody wrote down what this was on that day." : "Nobody knows this yet, so nothing is guessed." });
  }
  // his decisions, for the sky
  function stars() { const F = W.SOULFORGE; return F && F.read() === "ok" ? F.state.ds.map(d => ({ t: cap(String(d.choice).replace(/^sample[:\s\u00b7]*/i, "")), day: String(d.at || "").slice(0, 10), when: dayWord(d.at) })) : []; }
  // the age of a value in words, and whether it is old
  function age(n) {
    if (!own()) return { t: "Made-up sample", old: false };
    if (!n.at) return { t: n.v === "\u2013" ? "Not checked" : "", old: false };
    const old = n.max > 0 && Date.now() - n.at > n.max; return { t: (n.stamp || "Checked") + " " + span(n.at) + (old ? ", old" : ""), old };
  }
  const EVENTS = ["mgr-queue", "mgr-queue-state", "mgr-data", "mgr-truth", "mgr-fresh", "mgr-day", "mgr-apps", "le-letters", "mgr-sync"];
  W.COREDATA = {
    build, when, stars, age, own, demo, get: id => nodes.get(id), all: () => [...nodes.values()], needs: () => [...nodes.values()].filter(n => n.move),
    wake: () => { W.SOULFORGE.load(); W.YOU.load(); if (!own()) W.UMBRA.load(); }, // both readers keep one copy per page: opening the Core and opening the screen ask once between them
    on: fn => { EVENTS.forEach(e => D.addEventListener(e, fn)); W.addEventListener("mgr-world", fn); }, off: fn => { EVENTS.forEach(e => D.removeEventListener(e, fn)); W.removeEventListener("mgr-world", fn); }
  };
})();
