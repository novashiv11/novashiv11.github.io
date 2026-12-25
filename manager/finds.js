// Something interesting (C256): a few daily finds for whoever wants to see them.
// One quiet line at the foot of Home. Closed it reads nothing and draws nothing. A tap opens it where it stands with the first find in big words, and a few lights on one thread, one per kind; each light has its own finds, with Next.
// AI today comes from news.js; the other kinds from finds.json (tools/finds.py, public feeds). All words are other people's: text only, links only https. A visitor sees made-up ones.
(function () {
  "use strict";
  var W = window, D = document, NS = "http://www.w3.org/2000/svg", world = D.getElementById("world"); if (!world) return;
  var own = function () { return D.documentElement.classList.contains("owner") && !(W.DEMO || {}).on; };
  var el = function (t, c, x, a) { var e = D.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; for (var k in a || {}) e.setAttribute(k, a[k]); return e; };
  var SHAPE = { ai: "room", space: "you", science: "hq", games: "apps", day: "quests" }, MAX = 5;
  var ago = function (h) { return new Date(Date.now() - h * 36e5).toISOString(); }, S = function (t, why, at) { return { t: t, why: why, src: "sample.example", url: "", at: at }; };
  var SAMPLE = function () { return { as_of: ago(1), kinds: [
    { id: "space", name: "Space", items: [S("A tiny moon turned out to have its own tiny moon", "Nobody had seen a pair this small before.", ago(5)), S("A probe heard wind on a planet for the first time", "The sound was slowed down so that people can hear it.", ago(26))] },
    { id: "science", name: "Science", items: [S("Bees were seen playing with small wooden balls", "They got nothing for it, so it looks like simple fun.", ago(8)), S("A new glue holds better when it is wet", "It copies the foot of a snail.", ago(50))] },
    { id: "games", name: "Games", items: [S("A game made by one person took eleven years", "Every tree in it was drawn by hand.", ago(12)), S("Players built a working clock inside a block game", "It is only two seconds slow each day.", ago(70))] },
    { id: "day", name: "On this day", items: [S("A village lit its whole street with one water wheel", "It was the first street in the valley with electric light.", "1893-12-24"), S("The first snow globe was sold at a winter market", "It began as a failed lamp.", "1900-12-24")] }] }; };
  var K = [], at = 0, now = "", i = {}, layer = 0, stars = null, turn = 0, note = "";
  // when: minutes, hours and days for news; the full date for history
  function when(s) { var d = new Date(String(s || "").length === 10 ? s + "T12:00" : s), m = Math.round((Date.now() - d) / 6e4); return !(m >= 0) ? "" : m < 60 ? "just now" : m < 1440 ? Math.round(m / 60) + " h ago" : m < 2880 ? "yesterday" : m < 86400 ? Math.round(m / 1440) + " days ago" : d.toLocaleDateString("en-IE", { day: "numeric", month: "long", year: "numeric" }); }
  var str = function (v, n) { return typeof v === "string" ? v.slice(0, n).trim() : ""; };
  function find(x) { x = x || {}; return { t: str(x.t, 260), why: str(x.why, 240), src: str(x.src, 90), url: str(x.url, 400), at: str(x.at, 30) }; }
  function ai(j) { var l = j["new"].concat(j.broke).sort(function (a, b) { return (b.down === "now") - (a.down === "now") || b.talk - a.talk; }).slice(0, MAX); // the most talked about first
    return { id: "ai", name: "AI today", items: l.map(function (s) { return find({ t: String(s.t).replace(/^Sample: /, ""), why: s.down === "now" ? "It is not working right now." : s.down ? "It was down, and it works again." : (+s.talk || 0).toLocaleString("en") + " people voted for this story on Hacker News.", src: s.src, url: s.u, at: s.at }); }) }; }
  function kinds(j) { if (!j || !Array.isArray(j.kinds)) throw 0; return j.kinds.filter(function (k) { return k && k.id !== "ai"; }).map(function (k) { return { id: str(k.id, 20), name: str(k.name, 20), items: (Array.isArray(k.items) ? k.items : []).map(find).filter(function (x) { return x.t; }).slice(0, MAX) }; }); }
  function read() { if (K.length && !note && Date.now() - at < 6e5) return Promise.resolve(); var ask = function (p) { return p.then(function (v) { return v; }, function () { return null; }); }, o = own(), stale = "";
    return Promise.all([ask(Promise.resolve().then(function () { return W.AINEWS.read(); }).then(ai)), ask((o ? W.MGRDATA ? W.MGRDATA("finds.json", true) : Promise.reject(0) : Promise.resolve(SAMPLE())).then(function (j) { var l = kinds(j); if (Date.now() - new Date(j.as_of) > 2 * 864e5) stale = "Last checked " + when(j.as_of) + "."; return l; }))]).then(function (r) {
      var l = (r[0] ? [r[0]] : []).concat(r[1] || []).filter(function (k) { return k.items.length; }).slice(0, MAX); if (!l.length && K.length) return; K = l; at = Date.now(); i = {}; note = !l.length ? "Nothing is loaded yet. Try again in a while." : !r[1] ? "Only AI today is loaded so far." : stale; }); }

  // ---- the strip and what opens above it ----
  var bg = el("div", "fn-bg", null, { "aria-hidden": "true" }), box = el("section", "fn", null, { "aria-label": "Something interesting", "data-testid": "finds" }), body = el("div", "fn-b", null, { id: "fn-body" }), card = el("div", "fn-c", null, { "aria-live": "polite" }), sky = el("div", "fn-sky", null, { role: "group", "aria-label": "Kinds" }), bar = el("button", "fn-bar", null, { type: "button", "aria-expanded": "false", "aria-controls": "fn-body", "data-testid": "finds-open" });
  var pic = D.createElementNS(NS, "svg"), p = D.createElementNS(NS, "path"), word = el("span", "", "Something interesting"); pic.setAttribute("viewBox", "0 0 24 24"); pic.setAttribute("aria-hidden", "true"); p.setAttribute("d", "M6 15l6-6 6 6"); pic.append(p); bar.append(word, pic); body.hidden = bg.hidden = true; body.append(card, sky); box.append(body, bar); world.after(bg, box);
  function quiet() { if (stars) stars.stop(); stars = null; }
  function lights() { quiet(); sky.replaceChildren(); sky.hidden = !K.length; var li = [], th = []; K.forEach(function (k, n) { var b = el("button", "fn-l fn-" + (SHAPE[k.id] ? k.id : "x"), null, { type: "button", "data-fn": k.id, "aria-pressed": String(k.id === now) }), s = el("i"); b.style.setProperty("--n", n); b.append(s, el("b", "", k.name)); sky.append(b); li.push({ e: s, r: 19, kind: SHAPE[k.id] || "room" }); if (n) th.push([n - 1, n]); });
    sky.style.setProperty("--of", K.length); sky.classList.remove("fn-star"); if (W.STARS && K.length) { stars = W.STARS(sky, li, th); if (sky.querySelector("canvas")) sky.classList.add("fn-star"); } }
  function show() { var k = K.filter(function (x) { return x.id === now; })[0]; [].forEach.call(sky.querySelectorAll("[data-fn]"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.fn === now)); });
    if (!k) return card.replaceChildren(el("p", "fn-say", K.length ? "Tap a light." + (note ? " " + note : "") : note)); var n = (i[now] || 0) % k.items.length, x = k.items[n], href = x.url && W.SAFEURL ? W.SAFEURL(x.url) : "", act = el("div", "fn-a"), kids = [el("small", "", [own() ? "" : "Sample", k.name, when(x.at)].filter(Boolean).join(" \u00b7 ")), el("p", "fn-t", x.t)];
    if (x.why) kids.push(el("p", "fn-w", x.why)); kids.push(el("small", "", "From " + x.src + (note ? ". " + note : "")));
    if (/^https:\/\//i.test(href)) act.append(el("a", "btn", "Open the source", { href: href, target: "_blank", rel: "noopener noreferrer" })); if (k.items.length > 1) act.append(el("button", "btn", "Next", { type: "button", "data-fn-next": "", "aria-label": "Next, " + (n + 1) + " of " + k.items.length + " now" })); if (act.children.length) kids.push(act); card.className = "fn-c fn-" + (SHAPE[k.id] ? k.id : "x"); card.replaceChildren.apply(card, kids); card.scrollTop = 0; }
  function hold(on) { ["world", "le-next", "le-find"].forEach(function (id) { var e = D.getElementById(id); if (e) e.inert = on; }); } // what lies under it takes no taps and no Tab key
  function set(on) { body.hidden = bg.hidden = !on; box.classList.toggle("fn-on", on); bar.setAttribute("aria-expanded", String(on)); word.textContent = on ? "Close" : "Something interesting"; hold(on); }
  function shut() { if (!layer) return; layer = 0; turn++; quiet(); set(false); sky.replaceChildren(); card.replaceChildren(); }
  function close() { var id = layer; shut(); if (id && W.LE && W.LE.sheet) W.LE.sheet.close(id); }
  function open() { var me = ++turn; now = ""; layer = W.LE && W.LE.sheet ? W.LE.sheet.open([], shut, bar) : 1; set(true); card.className = "fn-c"; sky.hidden = true; card.replaceChildren(el("p", "fn-say", "Loading"));
    read().then(function () { if (me !== turn || !layer) return; now = K.length ? K[0].id : ""; lights(); show(); }); } // the first tap already shows a find
  bar.addEventListener("click", function () { if (layer) close(); else open(); }); bg.addEventListener("click", close);
  body.addEventListener("click", function (e) { var b = e.target.closest("[data-fn]"); if (b) { now = b.dataset.fn; return show(); } if (e.target.closest("[data-fn-next]")) { i[now] = (i[now] || 0) + 1; show(); var q = card.querySelector("[data-fn-next]"); if (q) q.focus({ preventScroll: true }); } });
  D.addEventListener("mgr-tab", function () { if (layer && D.body.dataset.tab !== "world") close(); });
  W.FINDS = { open: function () { if (!layer) open(); }, close: close, state: function () { return { open: !!layer, kinds: K.map(function (k) { return k.id + ":" + k.items.length; }), now: now, i: i[now] || 0, note: note }; } };
})();
