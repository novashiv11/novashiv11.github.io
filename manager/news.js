// AI today (C247): what broke in the world of AI and what is new, as lights on two sides; the more people talk about it, the bigger the light. One headline at a time, a tap opens the source.
// The stories come from ainews.json (tools/ai_news.py, open sources, read about once an hour). Headlines are other people's words: text only, links only through SAFEURL. A visitor sees made-up ones.
(function () {
  "use strict";
  var W = window, D = document, root = D.querySelector("[data-ideas]"), T = null, at = 0, side = "new", i = 0, stars = null; if (!root) return;
  var own = function () { return D.documentElement.classList.contains("owner") && !(W.DEMO || {}).on; };
  var el = function (t, c, x, a) { var e = D.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; for (var k in a || {}) e.setAttribute(k, a[k]); return e; };
  var ago = function (h) { return new Date(Date.now() - h * 36e5).toISOString(); }, S = function (t, talk, h, down) { return { t: "Sample: " + t, src: "sample.example", u: "", talk: talk, at: ago(h), down: down }; };
  var SAMPLE = { as_of: ago(.3), broke: [S("A chat robot answered every customer in rhyme for a day", 640, 7), S("A picture tool forgot how to draw hands again", 210, 20), S("The garden helper was offline for an hour", 0, 9, "over")], "new": [S("A robot that folds laundry and says sorry when it drops a sock", 980, 4), S("A phone that turns birdsong into sheet music", 420, 15), S("Free tool finds lost keys by sound", 160, 30), S("A small model that runs on a watch", 90, 40)] };
  var NAME = { broke: "Broke", "new": "New" }, when = function (iso) { var m = Math.round((Date.now() - new Date(iso)) / 6e4); return !(m >= 0) ? "" : m < 60 ? Math.max(1, m) + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : m < 2880 ? "yesterday" : Math.round(m / 1440) + " days ago"; };
  var box = el("section", "nw", null, { "aria-label": "AI today" }); box.hidden = true;
  function mount() { var sign = root.querySelector(".dk-head"); if (!box.isConnected) if (sign) sign.after(box); else root.prepend(box); }
  function light(k, n, big, L) { var s = T[k][n], c = n % 3, r = Math.floor(n / 3), d = Math.round(14 + 26 * Math.sqrt(Math.min(1, s.talk / big))), b = el("button", "nw-l nw-" + k, null, { type: "button", "data-nw": k + ":" + n, "aria-label": NAME[k] + ": " + s.t, "aria-pressed": String(k === side && n === i) });
    b.style.setProperty("--d", d + "px"); b.style.setProperty("--x", (c * 33.3 + 16.7 + (r % 2 ? 5 : -5)) + "%"); b.style.setProperty("--y", ((r + .5) * 100 / L + (c === 1 ? 5 : -4)) + "%"); b.style.setProperty("--w", (n * 1.3 % 4) + "s"); b.append(el("i")); return b; }
  function draw(focus) {
    mount(); var ks = ["new", "broke"].filter(function (k) { return (T[k] || []).length; }); if (!ks.length) { box.hidden = true; return; } if (ks.indexOf(side) < 0) side = ks[0]; i = i % T[side].length;
    var all = T.broke.concat(T["new"]), big = Math.max.apply(0, all.map(function (s) { return s.talk; }).concat(1)), L = Math.max.apply(0, ks.map(function (k) { return Math.ceil(T[k].length / 3); })), s = T[side][i];
    var hd = el("div", "nw-h"); hd.append(el("h3", "", "AI today"), el("small", "", "checked " + when(T.as_of)));
    var sky = el("div", "nw-sky"); sky.style.setProperty("--rows", L); ks.forEach(function (k) { var f = el("div", "nw-f"), g = el("div", "nw-g"); T[k].forEach(function (x, n) { g.append(light(k, n, big, L)); }); f.append(g, el("b", "nw-n nw-" + k, NAME[k] + " " + T[k].length)); sky.append(f); });
    var c = el("div", "nw-c nw-" + side, null, { "aria-live": "polite" }), say = [NAME[side], s.down === "now" ? "down right now" : s.down ? "working again" : s.talk.toLocaleString("en") + " votes", when(s.at), s.src].filter(Boolean).join(" \u00b7 "), a = el("div", "nw-a"), href = s.u && W.SAFEURL ? W.SAFEURL(s.u) : "";
    c.append(el("small", "", say), el("p", "nw-t", s.t)); if (/^https:/.test(href)) a.append(el("a", "btn", "Read it", { href: href, target: "_blank", rel: "noopener noreferrer" }));
    var nx = el("button", "btn", "Next", { type: "button", "data-nw-next": "" }); a.append(nx); c.append(a); if (stars) stars.stop(); box.replaceChildren(hd, sky, c); box.hidden = false; if (W.STARS) { var li = [], th = [], n0 = 0; ks.forEach(function (k) { T[k].forEach(function (x, n) { li.push({ e: sky.querySelector('[data-nw="' + k + ":" + n + '"]'), r: Math.round(9 + 13 * Math.sqrt(Math.min(1, x.talk / big))), dim: k === side && n === i ? 1 : .8 }); if (n) th.push([n0 + n - 1, n0 + n]); }); n0 += T[k].length; }); sky.classList.add("nw-star"); stars = W.STARS(sky, li, th); } if (focus) { var q = box.querySelector(focus); if (q) q.focus({ preventScroll: true }); }
  }
  box.addEventListener("click", function (e) { var b = e.target.closest("[data-nw]"); if (b) { var p = b.dataset.nw.split(":"); side = p[0]; i = +p[1]; return draw('[data-nw="' + b.dataset.nw + '"]'); }
    if (e.target.closest("[data-nw-next]")) { if (++i >= T[side].length) { var o = side === "new" ? "broke" : "new"; if (T[o].length) side = o; i = 0; } draw("[data-nw-next]"); } });
  function load() { if (D.body.dataset.tab !== "ideas") return; if (!own()) { if (!T) { T = SAMPLE; draw(); } return; } if (!W.MGRDATA || T && Date.now() - at < 6e5) return;
    W.MGRDATA("ainews.json", !!T).then(function (j) { if (!j || !Array.isArray(j.broke) || !Array.isArray(j["new"])) throw 0; at = Date.now(); T = j; draw(); }).catch(function () { if (T) return; mount(); box.replaceChildren(el("p", "nw-t", "The news is not loaded yet.")); box.hidden = false; }); }
  D.addEventListener("mgr-tab", load); D.addEventListener("mgr-sync", load); load(); W.AINEWS = { load: load, state: function () { return { data: T, side: side, i: i }; } };
})();
