// Thought map: what Soulforge knows, as floating lights he can fly through. A full-screen layer (#thoughts), asked for only when it is opened (shell.js).
// All thoughts, in groups -> one group -> one thought in full, with what it hangs together with -> two thoughts joined. The last tap always shows his own words.
// It reads what Soulforge may already read (soul/SOUL.md and soul/decisions.jsonl through owner.js MGRSOUL), keeps nothing and sends nothing. Visitors and the demo get a made-up person.
// A link is never a guess. Two thoughts hang together when he said both in the same message, when two choices were weighed on the same thing, or, weakest, when both use the same word. The screen says which, and never more than that.
// The page says where everything stands (real buttons); the canvas behind it only paints the lights at those places. So big text, a keyboard and a screen reader work, also with no lights at all.
(function () {
  "use strict";
  const W = window, D = document, root = D.documentElement, TAU = Math.PI * 2, motion = W.matchMedia("(prefers-reduced-motion: reduce)");
  const own = () => root.classList.contains("owner") && !(W.DEMO || {}).on;
  const el = (tag, cls, kids, at) => { const e = D.createElement(tag); if (cls) e.className = cls; [].concat(kids == null ? [] : kids).forEach(k => k != null && e.append(k)); for (const k in at || {}) e.setAttribute(k, at[k]); return e; };
  const many = (n, w) => n + " " + w + (n === 1 ? "" : "s");

  // ---------- 1. the thoughts ----------
  const SAMPLE = { md: [["Values", ["Water the plants first [high] 2026-03-02 u:1 u:4", "Always carry an umbrella [high] 2026-03-05 u:2", "Soup on Sundays, whatever happens [med] 2026-03-09 u:3", "Fix it before you buy it [high] 2026-04-01 u:5 u:6"]], ["How she works", ["Best ideas come while walking [med] 2026-03-02 u:1", "One list, never two [high] 2026-04-03 u:7", "Tidies the desk before a hard job [low] 2026-04-08 u:8", "Reads the rain forecast before the news [low] 2026-03-05 u:2"]],
    ["What delights her", ["A full shelf of jars [med] 2026-05-02 u:9 u:3", "The smell of rain on warm stones [med] 2026-03-05 u:2", "A tool that fits the hand [low] 2026-04-01 u:5"]], ["What wears her out", ["Two lists that disagree [high] 2026-04-03 u:7", "Buying the same thing twice [med] 2026-04-01 u:6", "Plans with no free evening [med] 2026-05-04 u:10"]], ["Goals", ["A garden that waters itself [high] 2026-03-02 u:4", "Every shelf in the house straight [low] 2026-05-02 u:9", "One quiet evening a week [med] 2026-05-04 u:10"]]]
    .map(s => "## " + s[0] + "\n" + s[1].map(t => "- " + t).join("\n")).join("\n"), ds: [["Repair the drip line", ["Repair the drip line", "Buy a new one"], ["cost", "garden"], 3], ["Oak for the top shelf", ["Oak", "Pine"], ["shelf", "quality"], 2], ["Walk to work on dry days", ["Walk", "Take the bus"], ["rain", "quiet"], 1], ["Keep Thursday free", ["Keep Thursday free", "Join the choir"], ["evening", "quiet"], 2], ["Second-hand jars", ["Second-hand jars", "New jars"], ["cost", "shelf"], 1]].map((d, i) => ({ at: "2026-0" + (4 + i) + "-11", choice: d[0], options: d[1], factors: d[2], weight: d[3] })) };
  // time: every day on which something new was said is one step. till = the day he looks at ("" = today). What has no day is only there today
  let DAYS = [], till = "", play = 0; const here = n => !till || !!n.born && n.born <= till;
  let N = [], BY = {}, G = [], word = "", sample = false, asked = false;
  const day = s => { const d = new Date(s + "T12:00:00Z"); return isNaN(d) ? "" : d.getUTCDate() + " " + "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[d.getUTCMonth()]; };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  // a name for a light: the first part of the sentence, whole words only. The whole sentence is one tap further
  function brief(t, max) { const s = String(t).replace(/\s*\([^)]*\)/g, "").split(/[:;.!?](?:\s|$)|, (?=\w+ \w+ \w+)/)[0].trim(); if (s.length <= max) return cap(s); const w = s.split(/\s+/); let o = ""; while (w.length && (o + " " + w[0]).length <= max) o = (o + " " + w.shift()).trim(); return cap(o.replace(/(?:[\s,]+(?:a|an|the|of|to|with|and|or|like|into|in|on|for|from|by|its?|is|as|at|little|very|so|not))+$/i, "") || s.slice(0, max)) + " …"; }
  // the notes are written about him; on his own screen they speak to him
  const mine = s => sample ? s : s.replace(/\bHow he works\b/, "How you work").replace(/\b(delights|drives|drains|moves) him\b/, "$1 you").replace(/\bhis\b/g, "your");
  function read(md, ds) {
    const SF = W.SOULFORGE || {}; N = []; G = [];
    const group = (id, n) => G.find(g => g.id === id) || (G.push({ id, n, L: [] }), G[G.length - 1]);
    (SF.parseSoul ? SF.parseSoul(md) : []).forEach((b, i) => { const ev = String(b.ev || ""), nm = cap(b.sec.split(/\s*[\/(]/)[0].replace(/^Further /, "")), g = group(nm, mine(nm)), days = [...new Set(ev.match(/\d{4}-\d{2}-\d{2}/g) || [])].sort();
      const n = { id: "b" + i, g, text: b.text.replace(/\s+/g, " ").trim(), conf: b.conf, days, said: new Set(ev.match(/u:[\w-]+(?::\d+)?/g) || []), w: { high: 3, med: 2, low: 1 }[b.conf] || 1, links: [] }; g.L.push(n); N.push(n); });
    const c = (Array.isArray(ds) ? ds : []); if (c.length) { const g = group("choices", "Choices made"); c.forEach((d, i) => { const n = { id: "c" + i, g, choice: true, text: cap(String(d.choice)), over: (d.options || []).map(String).filter(o => o !== String(d.choice)), why: (d.factors || []).map(f => String(f).trim()).filter(Boolean), days: d.at ? [String(d.at).slice(0, 10)] : [], said: new Set(), w: Math.max(1, Math.min(3, +d.weight || 1)), links: [] }; g.L.push(n); N.push(n); }); }
    N.forEach(n => { n.name = brief(n.text, 54); n.born = n.days[0] || ""; BY[n.id] = n; }); DAYS = [...new Set(N.map(n => n.born).filter(Boolean))].sort(); link(); G.forEach(g => g.L.sort((a, b) => b.w - a.w || b.links.length - a.links.length));
  }
  function link() {
    const tie = (a, b, why, s) => { a.links.push({ to: b, why, s }); b.links.push({ to: a, why, s }); }, low = N.map(n => " " + n.text.toLowerCase().replace(/[^a-z0-9]+/g, " ") + " ");
    // a word that is in very many thoughts says nothing about two of them
    const uses = {}; N.forEach(n => n.choice && n.why.forEach(f => { const k = f.toLowerCase(); uses[k] = (uses[k] || 0) + 1; }));
    for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { const a = N[i], b = N[j];
      if (!a.choice && !b.choice) { const m = [...a.said].filter(x => b.said.has(x)).length; if (m) tie(a, b, m > 1 ? "Said together " + m + " times" : "Said in the same message", 2 + m); }
      else if (a.choice && b.choice) { const f = a.why.filter(x => b.why.some(y => y.toLowerCase() === x.toLowerCase())); if (f.length) tie(a, b, "Both weighed on " + f.slice(0, 2).join(" and "), f.length * 2 - uses[f[0].toLowerCase()] / 20); }
      else { const c = b.choice ? b : a, t = low[b.choice ? i : j], f = c.why.find(x => { const k = x.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); return k.length > 3 && t.includes(" " + k + " "); }); if (f) tie(a, b, "Both say \u201c" + f + "\u201d", 1); } }
    N.forEach(n => n.links.sort((x, y) => y.s - x.s || y.to.w - x.to.w));
  }
  // the shortest way from one thought to another, over real links only
  function way(a, b) { const from = new Map([[a, null]]), q = [a]; while (q.length) { const n = q.shift(); if (n === b) { const p = []; for (let x = b; x; x = from.get(x)) p.unshift(x); return p; } for (const l of n.links) if (!from.has(l.to)) { from.set(l.to, n); q.push(l.to); } } return null; }
  function load() {
    if (!own()) { if (!N.length) { sample = true; read(SAMPLE.md, SAMPLE.ds); } return Promise.resolve(); }
    if (!W.MGRSOUL) { word = "Your thoughts are not loaded."; return Promise.resolve(); }
    const get = asked && W.MGRSOUL.again || W.MGRSOUL; asked = true; word = N.length ? "" : "Loading your thoughts";
    return Promise.all([get("soul/SOUL.md"), get("soul/decisions.jsonl").catch(s => { if (s === 404) return ""; throw s; })]).then(r => { const k = r.join("\n"); word = ""; if (k === load.was) return; load.was = k; BY = {}; read(r[0], W.SOULFORGE ? W.SOULFORGE.parseDecisions(r[1]) : []); if (!N.length) word = "No thoughts in your notes yet."; }, () => { if (!N.length) { asked = false; word = "Your thoughts are not loaded. Check your connection, then try again."; } });
  }

  // ---------- 2. the page: where everything stands ----------
  let box, stage, head, sub, tag, back, bar, when, slide, canvas, stack = [], pickA = null, open = false, inApp = false;
  const light = (k, v, cls) => el("i", "tho-l" + (cls ? " " + cls : ""), null, { ["data-" + k]: v, "aria-hidden": "true" });
  const row = (n, small) => { const b = el("button", "tho-n", [light("t", n.id), el("span", "", [el("b", "", n.name), small ? el("small", "", small) : null])], { type: "button", "data-go": n.id }); b.style.setProperty("--c", n.g.col); return b; };
  const meta = n => n.choice ? (n.days[0] ? "Your choice on " + day(n.days[0]) : "Your choice") : ({ high: "Very sure", med: "Fairly sure", low: "A first guess" }[n.conf] || "") + (n.days.length > 1 ? " · said on " + n.days.length + " days, last on " + day(n.days[n.days.length - 1]) : n.days.length ? " · said on " + day(n.days[0]) : "");
  const count = () => { let n = 0, l = 0; N.forEach(x => { if (here(x)) { n++; x.links.forEach(k => { if (here(k.to)) l++; }); } }); return many(n, "thought") + ", " + many(l / 2, "link"); };
  const inside = g => { const n = g.L.filter(here).length; return n ? many(n, g.id === "choices" ? "choice" : "thought") : "Not yet"; };
  const VIEW = {
    all: () => { const kids = G.map(g => { const b = el("button", "tho-r", [light("g", g.id), el("b", "", g.n), el("small", "", inside(g))], { type: "button", "data-group": g.id }); b.disabled = !g.L.some(here); b.style.setProperty("--c", g.col); return b; });
      return { t: pickA ? "Pick the second one" : "Thought map", s: word || (pickA ? "Any thought, from any group" : (till ? "By " + day(till) + ": " : "") + count()), k: kids.length ? [el("div", "tho-all", kids)] : word && !/^Loading/.test(word) ? [el("button", "tho-b", "Try again", { type: "button", "data-retry": "" })] : [] }; },
    group: v => { const g = G.find(x => x.id === v.id); if (!g) return null; const L = g.L.filter(here), n = v.all ? L.length : 24; return { t: g.n, s: pickA ? "Pick the second one" : inside(g) + (till ? " by " + day(till) : ", the surest first"), c: g.col, k: [el("div", "tho-way", L.slice(0, n).map(x => row(x, x.links.length ? many(x.links.length, "link") : "On its own"))), L.length > n ? el("button", "tho-b", "Show the other " + (L.length - n), { type: "button", "data-rest": "" }) : null] }; },
    one: v => { const n = BY[v.id]; if (!n) return null; const L = n.links.slice(0, v.all ? 60 : 6);
      return { t: n.g.n, s: meta(n), c: n.g.col, k: [el("div", "tho-one", [light("t", n.id, "big"), el("p", "tho-w", n.text), n.over && n.over.length ? el("p", "tho-x", [el("small", "", "Instead of"), n.over.join(", ")]) : null, n.why && n.why.length ? el("p", "tho-x", [el("small", "", "Because of"), n.why.join(", ")]) : null, el("button", "tho-b", "Join with another thought", { type: "button", "data-join": n.id })]),
        L.length ? el("h3", "", "Hangs together with") : el("p", "tho-x", "Nothing you said links to this yet."), L.length ? el("div", "tho-way", L.map(l => row(l.to, l.why))) : null, n.links.length > L.length ? el("button", "tho-b", "Show the other " + (n.links.length - L.length), { type: "button", "data-rest": "" }) : null] }; },
    two: v => { const a = BY[v.a], b = BY[v.b]; if (!a || !b) return null; const d = a.links.find(l => l.to === b), p = way(a, b), both = d ? [] : a.links.filter(l => b.links.some(m => m.to === l.to)).map(l => l.to).slice(0, 6), mid = d || both.length || !p ? both : p.slice(1, -1);
      const say = d ? d.why + "." : both.length ? (both.length === 1 ? "One thought touches both of them." : both.length + " thoughts touch both of them.") : p ? "It takes " + (p.length - 2) + " steps to get from one to the other. This is the way." : "Nothing you said joins these two yet. If they belong together for you, that is new.";
      const half = n => { const x = el("button", "tho-h", [el("small", "", n.g.n), el("b", "", n.text)], { type: "button", "data-go": n.id }); x.style.setProperty("--c", n.g.col); return x; };
      return { t: "Two thoughts", s: d ? "Linked" : both.length ? "They meet" : p ? "Far apart" : "Not linked", c: a.g.col, c2: b.g.col, k: [el("div", "tho-one", [light("two", a.id + " " + b.id, "big"), el("div", "tho-2", [half(a), half(b)]), el("p", "tho-v", say)]), mid.length ? el("div", "tho-way", mid.map(n => row(n, n.g.n))) : null, el("button", "tho-b", "Pick another pair", { type: "button", "data-again": a.id })] }; }
  };
  const top = () => stack[stack.length - 1] || { v: "all" };
  // he moves through time: nothing is laid out again, the lights of that day come or go where they stand
  function time(i) { till = i >= DAYS.length - 1 ? "" : DAYS[Math.max(0, i)]; G.forEach(g => { const b = [...stage.querySelectorAll(".tho-r")].find(x => x.dataset.group === g.id); if (b) { b.lastChild.textContent = inside(g); b.disabled = !g.L.some(here); } }); sub.textContent = VIEW.all().s; clockFace(); kick(); }
  function clockFace() { const i = till ? DAYS.indexOf(till) : DAYS.length - 1; slide.value = i; slide.setAttribute("aria-valuetext", (till ? day(till) : "Today") + ", " + count()); when.lastChild.textContent = till ? day(till) : "Today"; [...when.querySelectorAll(".tho-bars i")].forEach((b, k) => b.classList.toggle("on", k <= i)); const p = when.firstChild; p.classList.toggle("on", !!play); p.setAttribute("aria-label", play ? "Stop" : "Play from the first day"); }
  function halt() { if (play) clearInterval(play); play = 0; }
  function run() { if (play) { halt(); clockFace(); return; } let i = 0; play = 1; time(0); play = setInterval(() => { time(++i); if (i >= DAYS.length - 1) { halt(); clockFace(); } }, Math.max(140, Math.min(420, 7000 / DAYS.length))); clockFace(); }
  function show(at) {
    halt(); if (pickA) till = "";
    const v = top(), r = VIEW[v.v](v) || VIEW.all(); head.textContent = r.t; sub.textContent = r.s || ""; tag.hidden = !sample; back.setAttribute("aria-label", stack.length > 1 ? "Back" : "Close the thought map"); box.dataset.view = v.v;
    stage.replaceChildren(...r.k.filter(Boolean)); stage.scrollTop = at || 0; box.style.setProperty("--g1", r.c || "#3B3A78"); box.style.setProperty("--g2", r.c2 || r.c || "#3B3A78");
    bar.hidden = !pickA; if (pickA) bar.firstChild.textContent = "First: " + pickA.name;
    when.hidden = v.v !== "all" || !!pickA || DAYS.length < 3; if (!when.hidden) { const c = DAYS.map(d => N.filter(n => n.born === d).length), m = Math.max(...c); slide.max = DAYS.length - 1; when.querySelector(".tho-bars").replaceChildren(...c.map(k => { const b = el("i"); b.style.height = Math.round(14 + 86 * Math.sqrt(k / m)) + "%"; return b; })); clockFace(); }
    measure(); kick();
  }
  const say = () => { head.focus({ preventScroll: true }); };
  function go(v) { top().at = stage.scrollTop; stack.push(v); try { history.pushState({ tho: stack.length }, ""); } catch (e) {} show(); say(); }
  function goBack() { if (stack.length > 1) history.back(); else leave(); }
  function tapped(id) { const n = BY[id]; if (!n) return; if (pickA && pickA !== n) { const a = pickA; pickA = null; go({ v: "two", a: a.id, b: id }); } else { pickA = null; go({ v: "one", id }); } }
  function build() {
    if (box) return; box = el("dialog", "tho", null, { "aria-labelledby": "tho-t" }); canvas = el("canvas", "tho-cv", null, { "aria-hidden": "true" }); back = el("button", "tho-back", "‹", { type: "button" }); head = el("h2", "", "Thought map", { id: "tho-t", tabindex: "-1" }); sub = el("p", "tho-s", "", { role: "status" }); tag = el("span", "tho-tag", "Sample");
    stage = el("div", "tho-st"); bar = el("div", "tho-bar", [el("span"), el("button", "", "Stop", { type: "button", "data-stop": "" })]);
    slide = el("input", "", null, { type: "range", min: 0, max: 1, step: 1, "aria-label": "Go back in time" }); when = el("div", "tho-when", [el("button", "tho-play", null, { type: "button", "data-play": "" }), el("div", "tho-track", [el("div", "tho-bars", null, { "aria-hidden": "true" }), slide]), el("span", "", "Today")]); slide.addEventListener("input", () => { halt(); time(+slide.value); }); box.append(el("div", "tho-sky"), canvas, el("header", "", [back, el("div", "", [head, sub]), tag]), stage, when, bar); D.body.append(box);
    back.onclick = goBack; box.addEventListener("cancel", e => { e.preventDefault(); goBack(); }); stage.addEventListener("scroll", kick, { passive: true });
    box.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
      if (d.group) go({ v: "group", id: d.group }); else if (d.go) tapped(d.go); else if ("rest" in d) { top().all = 1; show(stage.scrollTop); } else if (d.join || d.again) { pickA = BY[d.join || d.again]; go({ v: "all" }); } else if ("play" in d) run(); else if ("stop" in d) { pickA = null; goBack(); } else if ("retry" in d) { word = "Loading your thoughts"; show(); load().then(() => { paintCols(); show(); }); } });
    box.addEventListener("pointerdown", e => { hand = [e.clientX, e.clientY]; ring = { x: e.clientX, y: e.clientY, r: 0, s: 1 }; kick(); }, { passive: true }); box.addEventListener("pointermove", kick, { passive: true });
    if (W.ResizeObserver) new ResizeObserver(() => { if (open) { size(); measure(); kick(); } }).observe(stage);
  }
  function paintCols() { const T = W.LETHEME && LETHEME.list.find(t => t.id === LETHEME.now()), c = T && T.dot && (T.wear || {}).scheme !== "light" ? T.dot : ["#FF6BB3", "#5CB8FF", "#FFB45C", "#45E0B8", "#A98FFF"], pale = h => "#" + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * .6 + 255 * .4).toString(16).padStart(2, "0")).join(""); const more = between(c); G.forEach((g, i) => { g.col = i < 5 ? c[i] : i < 10 ? more[i - 5] : pale(c[i % 5]); g.rgb = rgb(g.col); }); }
  // five more colours, each half way between two neighbours on the wheel, so no two groups look the same
  function between(c) { const hsl = h => { const [r, g, b] = rgb(h), x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n, l = (x + n) / 2; return [d ? 60 * (x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; };
    const s = c.map(hsl).sort((a, b) => a[0] - b[0]), hex = (h, q, l) => "#" + [0, 8, 4].map(n => { const k = (n + h / 30) % 12, v = l - q * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, "0"); }).join("");
    return s.map((a, i) => { const b = s[(i + 1) % s.length], w = (b[0] - a[0] + 360) % 360 || (s.length > 1 ? 0 : 360); return hex((a[0] + w / 2) % 360, Math.min(.9, (a[1] + b[1]) / 2), Math.max(.74, (a[2] + b[2]) / 2)); }); }
  function enter() {
    if (open) return; build(); open = true; stack = [{ v: "all" }]; pickA = null; till = ""; root.classList.add("tho-on"); box.showModal(); word = own() && !N.length ? "Loading your thoughts" : ""; paintCols(); if (!gl) lit(); size(); ents.clear(); show(); say(); load().then(() => { if (!open) return; paintCols(); if (stack.length < 2) show(stage.scrollTop); });
  }
  function shut() { if (!open) return; open = false; halt(); root.classList.remove("tho-on"); box.close(); if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; }
  function leave() { const n = stack.length; shut(); if (inApp) history.go(-n); else location.hash = "#you"; }
  W.addEventListener("popstate", () => { if (!open || location.hash !== "#thoughts") return; const n = (history.state && history.state.tho) || 1; if (n >= stack.length) return; if (stack.length > n) { stack.length = n; pickA = top().v === "all" && n > 1 ? pickA : null; show(top().at); say(); } });

  // ---------- 3. the lights ----------
  const NP = 900, ents = new Map(); let gl = null, P, Q, UP = {}, UQ = {}, shapes = [], seeds, line, dust, dpr = 1, vw = 0, vh = 0, raf = 0, last = 0, clock = 0, hand = null, ring = { x: 0, y: 0, r: 0, s: 0 }, spots = [], quality = 1, spent = 0, frames = 0, quiet = 0, skip = false, paints = 0;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const VS = "attribute vec3 a;attribute float s;uniform mat3 M;uniform vec2 c,z;uniform vec4 w3;uniform float r,sp,al,ps,t;varying float v;void main(){vec3 p=a+normalize(a+.5*sin(vec3(s*91.,s*47.+2.,s*73.+4.)+t*.35))*sp*(.15+s*1.5);p+=.02*sin(t*1.7+s*60.);p=M*p;float k=1./(1.-clamp(p.z,-2.,1.6)*.28);vec2 q=c+p.xy*r*k;vec2 o=q-w3.xy;float d=length(o)+.01;q+=o/d*w3.w*14.*exp(-pow((d-w3.z)/46.,2.));gl_Position=vec4(q.x/z.x*2.-1.,1.-q.y/z.y*2.,0.,1.);gl_PointSize=ps*k*(.55+s*.9);v=al*(.25+.75*smoothstep(-.9,.9,p.z))*(.75+.25*sin(t*2.+s*40.));}";
  const VL = "attribute float s;uniform vec2 A,B,C,z;uniform float al,ps,t,mv,hu;varying float v;void main(){float u=mv>.5?fract(s+t*.05):s;vec2 q=mix(mix(A,C,u),mix(C,B,u),u);gl_Position=vec4(q.x/z.x*2.-1.,1.-q.y/z.y*2.,0.,1.);gl_PointSize=ps*(.6+.8*fract(s*7.3));v=al*smoothstep(0.,.12,u)*smoothstep(1.,.88,u)*mix(1.,smoothstep(.34,.2,u)+smoothstep(.62,.8,u),hu);}";
  const FS = "precision mediump float;uniform vec3 k;uniform float L;varying float v;void main(){float e=L>.5?1.:pow(max(0.,1.-2.*length(gl_PointCoord-.5)),1.4);gl_FragColor=vec4(mix(k,vec3(1.),clamp(v*.4,0.,1.))*v*e,0.);}";
  let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  // eight bodies made of light; a group keeps its own, so he knows a thought by its shape as well as by its colour
  const BODY = [u => { const y = 1 - 2 * rnd(), q = Math.sqrt(1 - y * y), a = rnd() * TAU; return [q * Math.cos(a), y, q * Math.sin(a)]; }, u => { const a = rnd() * TAU, b = rnd() * TAU, r = .72 + .26 * Math.cos(b); return [r * Math.cos(a), .26 * Math.sin(b), r * Math.sin(a)]; },
    u => { const h = u * 2 - 1, a = h * 7 + (rnd() < .5 ? 0 : Math.PI); return [Math.cos(a) * .6, h, Math.sin(a) * .6]; }, u => { const v = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; let i = rnd() * 6 | 0, j = rnd() * 6 | 0; if ((i ^ 1) === j || i === j) j = (i + 2) % 6; const f = rnd(); return v[i].map((x, d) => x + (v[j][d] - x) * f); },
    u => { const a = rnd() * TAU, i = rnd() * 3 | 0, c = Math.cos(a), s = Math.sin(a); return i === 0 ? [c, s, 0] : i === 1 ? [c, 0, s] : [0, c, s]; }, u => { const a = u * TAU * 5, r = Math.abs(Math.cos(a * .5)) * .3 + u * .7, y = 1 - 2 * u; return [Math.cos(a) * r, y * .4, Math.sin(a) * r]; },
    u => { const i = rnd() * 12 | 0, y = 1 - 2 * (i + .5) / 12, q = Math.sqrt(1 - y * y), a = i * 2.39996, f = .15 + rnd() * .85; return [q * Math.cos(a) * f, y * f, q * Math.sin(a) * f]; }, u => { const c = [0, 1, 2].map(() => rnd() < .5 ? -.62 : .62); c[rnd() * 3 | 0] = (rnd() * 2 - 1) * .62; return c; }];
  function program(vs, fs, at) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } at.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("no light"); return p; }
  const store = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; }, feed = (i, b, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); };
  function lit() {
    gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" }); if (gl) try {
      P = program(VS, FS, ["a", "s"]); Q = program(VL, FS, ["s"]); "M c z w3 r sp al ps t k L".split(" ").forEach(u => { UP[u] = gl.getUniformLocation(P, u); }); "A B C z al ps t mv k L hu".split(" ").forEach(u => { UQ[u] = gl.getUniformLocation(Q, u); });
      shapes = BODY.map(f => { const a = new Float32Array(NP * 3); for (let i = 0; i < NP; i++) { const p = f(rnd()), q = i % 7 ? 1 : .3 + rnd() * .5; a.set(p.map(x => x * q + (rnd() - .5) * .05), i * 3); } return store(a); }); seeds = store(new Float32Array(NP).map(() => rnd())); line = store(new Float32Array(48).map((_, i) => (i + .5) / 48));
      const d = new Float32Array(NP * 3); for (let i = 0; i < NP * 3; i++) d[i] = rnd() * 2 - 1; dust = store(d); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    } catch (e) { gl = null; } box.classList.toggle("tho-dim", !gl);
    if (!lit.on) { lit.on = 1; canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); gl = null; box.classList.add("tho-dim"); }); canvas.addEventListener("webglcontextrestored", () => { if (open) { lit(); size(); kick(); } }); }
  }
  function size() { const w = box.clientWidth, h = box.clientHeight, d = Math.min(quality < .4 ? 1 : 2, W.devicePixelRatio || 1); if (w === vw && h === vh && d === dpr && canvas.width) return; vw = w; vh = h; dpr = d; canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr); }
  // read once where the page put every place; while he scrolls only one number changes
  // as many groups in a row as fit, but never one left alone: six in a room for five are three and three
  function rows() { const a = stage.querySelector(".tho-all"); if (!a) return; const rem = parseFloat(getComputedStyle(D.documentElement).fontSize), one = rem * (W.innerWidth >= 700 && W.innerHeight > 480 ? 11.5 : 9) + 8, most = Math.max(1, Math.floor((a.clientWidth + 8) / one)), n = a.childElementCount; a.style.setProperty("--n", Math.ceil(n / Math.ceil(n / most))); }
  function measure() { rows(); const sy = stage.scrollTop; spots = [...stage.querySelectorAll(".tho-l")].map(e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 + sy, r: Math.min(r.width, r.height) / 2, t: e.dataset.t, g: e.dataset.g, two: e.dataset.two }; });
    bends = {}; walls = []; stage.querySelectorAll(".tho-r").forEach(b => { const L = b.firstChild.getBoundingClientRect(), pad = L.width * .08; walls.push({ own: b.dataset.group, l: L.left + pad, r: L.right - pad, t: L.top + pad + sy, b: L.bottom - pad + sy }); [b.children[1], b.lastChild].forEach(e => { const g = D.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); walls.push({ l: r.left - 5, r: r.right + 5, t: r.top - 3 + sy, b: r.bottom + 3 + sy }); }); }); }
  const still = () => motion.matches;
  function aim() {
    const sy = stage.scrollTop, want = new Map(), roof = stage.offsetTop; const put = (id, x, y, r, a, o) => { if (y + r > roof - 40 && y - r < vh + 60 && !want.has(id)) want.set(id, Object.assign({ x, y, r, a }, o)); };
    for (const s of spots) { const y = s.y - sy;
      if (s.t) put(s.t, s.x, y, s.r * .8, 1); else if (s.two) { const [a, b] = s.two.split(" "); put(a, s.x, y, s.r * .8, 1, { turn: 1 }); put(b, s.x, y, s.r * .56, 1, { turn: -1 }); }
      else if (s.g) { const g = G.find(q => q.id === s.g), L = g ? g.L : [], n = L.length, one = Math.min(s.r * .34, s.r * .92 / Math.sqrt(n)); L.forEach((t, i) => { if (!here(t)) return; const q = (s.r - one * 1.2) * (n < 2 ? 0 : Math.sqrt((i + .5) / n) * 1.08), a = i * 2.39996 + clock * .06; put(t.id, s.x + Math.cos(a) * q, y + Math.sin(a) * q, one * (.7 + t.w * .22), .95); }); } }
    for (const n of N) { let e = ents.get(n.id); const w = want.get(n.id); if (!e) { if (!w) continue; const a = rnd() * TAU; e = { n, x: w.x + Math.cos(a) * 60, y: w.y + Math.sin(a) * 60, r: w.r, a: 0, sp: 1.4, rot: rnd() * 6, turn: 1 }; ents.set(n.id, e); }
      if (w) { if (e.a < .02 && !e.w) { const a = Math.atan2(w.y - (hand ? hand[1] : vh / 2), w.x - (hand ? hand[0] : vw / 2)); e.x = w.x + Math.cos(a) * 70; e.y = w.y + Math.sin(a) * 70; e.r = w.r; } if (e.w && e.sy !== undefined && e.v === top()) e.y += w.y - e.sy; e.sy = w.y; e.v = top(); e.turn = w.turn || 1; } e.w = w || null; }
  }
  const turnBy = (ax, ay) => { const c = Math.cos(ay), s = Math.sin(ay), C = Math.cos(ax), Z = Math.sin(ax); return [c, s * Z, -s * C, 0, C, Z, s, -c * Z, c * C]; };
  // the bend that touches the fewest words and strange lights; asked once for every layout, not for every picture
  const BENDS = [.16, -.16, .08, -.08, .26, -.26, .38, -.38, .5, -.5, .64, -.64, .9, -.9, 1.2, -1.2, 1.6, -1.6]; let walls = [], bends = {};
  function bend(a, b, key) { const k = key + "|" + Math.round(a.x) + "," + Math.round(b.x) + "," + Math.round(b.y - a.y); if (k in bends) return bends[k]; let best = .16, low = 1e9; const sy = stage.scrollTop, W2 = vw - 6, up = stage.offsetTop - 30, low0 = Math.max(stage.offsetTop + stage.clientHeight, stage.offsetTop + stage.scrollHeight - sy) - 8;
    for (const q of BENDS) { const cx = (a.x + b.x) / 2 + (a.y - b.y) * q, cy = (a.y + b.y) / 2 + (b.x - a.x) * q; let bad = Math.abs(q) * 2; for (let i = 3; i < 46; i++) { const u = i / 48, v = 1 - u, x = v * v * a.x + 2 * v * u * cx + u * u * b.x, y = v * v * a.y + 2 * v * u * cy + u * u * b.y + sy; if (x < 6 || x > W2 || y - sy < up || y - sy > low0) bad += 6; for (const r of walls) if (!(r.own && key.split("|").includes(r.own)) && x > r.l && x < r.r && y > r.t && y < r.b) bad += r.own ? 2 : 4; } if (bad < low) { low = bad; best = q; } }
    return bends[k] = best; }
  function cord(a, b, col, al, hush, key) { gl.uniform1f(UQ.hu, hush ? 1 : 0); const q = key ? bend(a, b, key) : .16, mx = (a.x + b.x) / 2 + (a.y - b.y) * q, my = (a.y + b.y) / 2 + (b.x - a.x) * q; gl.uniform2f(UQ.A, a.x, a.y); gl.uniform2f(UQ.B, b.x, b.y); gl.uniform2f(UQ.C, mx, my); gl.uniform3f(UQ.k, ...col); gl.uniform1f(UQ.L, 1); gl.uniform1f(UQ.mv, 0); gl.uniform1f(UQ.al, al * .3); gl.drawArrays(gl.LINE_STRIP, 0, 48); gl.uniform1f(UQ.L, 0); gl.uniform1f(UQ.mv, still() ? 0 : 1); gl.uniform1f(UQ.al, al); gl.drawArrays(gl.POINTS, 0, 48); }
  function paint() {
    paints++; gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(Q); gl.uniform2f(UQ.z, vw, vh); gl.uniform1f(UQ.t, clock); gl.uniform1f(UQ.ps, 3 * dpr); feed(0, line, 1); gl.disableVertexAttribArray(1);
    const v = top(), on = id => { const e = ents.get(id); return e && e.w && e.a > .05 ? e : null; };
    if (v.v === "all") { const at = {}; for (const s of spots) if (s.g) at[s.g] = { x: s.x, y: s.y - stage.scrollTop }; for (const w of webs()) if (at[w[0].id] && at[w[1].id]) cord(at[w[0].id], at[w[1].id], w[0].rgb, Math.min(.8, .3 + w[2] * .04), 0, w[0].id + "|" + w[1].id); }
    else if (v.v === "one") { const h = on(v.id); if (h) h.n.links.slice(0, v.all ? 60 : 6).forEach(l => { const e = on(l.to.id); if (e) cord(h, e, l.to.g.rgb, .5 * e.a, 1); }); }
    else if (v.v === "two") { const a = on(v.a); if (a) for (const s of spots) if (s.t) { const e = on(s.t); if (e) cord(a, e, e.n.g.rgb, .7 * e.a, 1); } }
    else if (v.v === "group") { const g = G.find(x => x.id === v.id); if (g) g.L.forEach(n => { const a = on(n.id); if (a) n.links.slice(0, 4).forEach(l => { const b = l.to.g === g && l.to.id > n.id && on(l.to.id); if (b) cord(a, b, g.rgb, .4); }); }); }
    gl.useProgram(P); gl.uniform2f(UP.z, vw, vh); gl.uniform1f(UP.t, clock); gl.uniform1f(UP.L, 0); gl.uniform4f(UP.w3, ring.x, ring.y, ring.r, ring.s); feed(1, seeds, 1);
    feed(0, dust, 3); gl.uniformMatrix3fv(UP.M, false, turnBy(.1, clock * .02)); gl.uniform2f(UP.c, vw / 2, vh / 2 - stage.scrollTop * .06); gl.uniform1f(UP.r, Math.max(vw, vh) * .6); gl.uniform1f(UP.sp, 0); gl.uniform1f(UP.al, .6); gl.uniform1f(UP.ps, 2 * dpr); gl.uniform3f(UP.k, .6, .7, .9); gl.drawArrays(gl.POINTS, 0, 320);
    let was = -1; for (const e of ents.values()) { if (e.a < .02) continue; const b = G.indexOf(e.n.g) % shapes.length; if (b !== was) { feed(0, shapes[b], 3); was = b; } gl.uniformMatrix3fv(UP.M, false, turnBy(.35, e.rot * e.turn)); gl.uniform2f(UP.c, e.x, e.y + (still() ? 0 : Math.sin(clock * .8 + e.rot * 2) * Math.min(4, e.r * .1))); gl.uniform1f(UP.r, e.r); gl.uniform1f(UP.sp, e.sp); gl.uniform1f(UP.al, e.a * (e.r < 14 ? 1.7 : 1.35)); gl.uniform1f(UP.ps, dpr * (e.r < 14 ? 2.6 : e.r < 60 ? 3.1 : 3.8)); gl.uniform3f(UP.k, ...e.n.g.rgb); gl.drawArrays(gl.POINTS, 0, Math.round(Math.max(12, Math.min(NP, e.r * e.r * .5 + 14)) * Math.min(1, quality + (e.r < 14 ? .4 : 0)))); }
  }
  let web = null; function webs() { if (web && web.n === N && web.till === till) return web; const c = {}; N.forEach(n => here(n) && n.links.forEach(l => { if (!here(l.to)) return; const a = G.indexOf(n.g), b = G.indexOf(l.to.g); if (a < b) c[a + "," + b] = (c[a + "," + b] || 0) + 1; })); web = Object.keys(c).map(k => { const [a, b] = k.split(",").map(Number); return [G[a], G[b], c[k]]; }).sort((x, y) => y[2] - x[2]); { const met = new Set(), first = web.filter(w => { const nu = !met.has(w[0]) || !met.has(w[1]); met.add(w[0]); met.add(w[1]); return nu; }); web = first.concat(web.filter(w => !first.includes(w))).slice(0, 14); } web.n = N; web.till = till; return web; }
  // for the test: how many of the 48 points of each thread lie on words
  function cords() { const at = {}; for (const s of spots) if (s.g) at[s.g] = s; return webs().filter(w => at[w[0].id] && at[w[1].id]).map(w => { const a = at[w[0].id], b = at[w[1].id], sy = stage.scrollTop, q = bend({ x: a.x, y: a.y - sy }, { x: b.x, y: b.y - sy }, w[0].id + "|" + w[1].id), cx = (a.x + b.x) / 2 + (a.y - b.y) * q, cy = (a.y + b.y) / 2 + (b.x - a.x) * q; let on = 0; for (let i = 3; i < 46; i++) { const u = i / 48, v = 1 - u, x = v * v * a.x + 2 * v * u * cx + u * u * b.x, y = v * v * a.y + 2 * v * u * cy + u * u * b.y; if (walls.some(r => !r.own && x > r.l && x < r.r && y > r.t && y < r.b)) on++; } return { a: w[0].n, b: w[1].n, on }; }); }
  function kick() { quiet = performance.now(); if (open && gl && !raf && !D.hidden) raf = requestAnimationFrame(frame); }
  function frame(t) {
    raf = 0; if (!open || !gl || D.hidden) { last = 0; return; } const real = last ? (t - last) / 1000 : 0, dt = Math.min(.05, real), idle = t - quiet; if (!still() && idle < 30000) raf = requestAnimationFrame(frame); else last = 0; // it rests when nobody touches it for half a minute
    if (!still() && idle > 6000 && (skip = !skip)) return; last = still() ? 0 : t; if (!still()) clock += dt;
    if (real > 0 && real < .5 && idle < 6000) { spent += real; if (++frames > 40) { const a = spent / frames; quality = Math.max(.3, Math.min(1, a > .0215 ? quality * .8 : a < .0175 ? quality * 1.08 : quality)); frames = spent = 0; size(); } } // a slow phone gets fewer points
    ring.r += dt * 620; ring.s = still() ? 0 : Math.max(0, ring.s - dt * 1.3); aim(); const f = still() ? 1 : 1 - Math.exp(-dt * 6), cx = hand ? hand[0] : vw / 2, cy = hand ? hand[1] : vh / 2;
    for (const e of ents.values()) { const w = e.w; if (w) { e.x += (w.x - e.x) * f; e.y += (w.y - e.y) * f; e.r += (w.r - e.r) * f; e.sp += -e.sp * f; } else { e.x += (e.x - cx) * f * .5; e.y += (e.y - cy) * f * .5; e.sp += (1.2 - e.sp) * f; } e.a += ((w ? w.a : 0) - e.a) * (still() ? 1 : 1 - Math.exp(-dt * (w ? 5 : 8))); e.rot += dt * (e.r > 40 ? .35 : .6); }
    paint();
  }
  D.addEventListener("visibilitychange", () => { last = 0; kick(); });
  W.THOUGHTS = { open: how => { inApp = !!how; enter(); }, close: shut, state: () => ({ open, view: top(), depth: stack.length, n: N.length, links: N.reduce((a, n) => a + n.links.length, 0) / 2, groups: G.map(g => ({ id: g.id, n: g.L.length })), picking: pickA && pickA.id, till, days: DAYS.length, playing: !!play, cords: open && top().v === "all" ? cords() : [], gl: !!gl, running: !!raf, paints, quality, lights: [...ents.values()].filter(e => e.w).map(e => ({ id: e.n.id, x: Math.round(e.x), y: Math.round(e.y), r: Math.round(e.r), a: +e.a.toFixed(2) })) }), way: (a, b) => (way(BY[a], BY[b]) || []).map(n => n.id), of: id => BY[id] && { name: BY[id].name, text: BY[id].text, links: BY[id].links.map(l => [l.to.id, l.why]) } };
})();
