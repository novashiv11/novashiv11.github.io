// Pulse: everything that happened, told by the Radio Tower and its log. Reads pulse.json; stores nothing.
// Event ages, shared by every list of events (Pulse, Control Room activity, mission sheets, ask answers): "12m ago" / "3h ago" from an
// event's `at` (ISO time with offset). "" when `at` is missing, unreadable or over a day old: the caller then shows "today" / the date.
// Every [data-at] element is repainted on a timer, so a listed time keeps ticking; [data-at-fb] is its fallback text.
(function () {
  var W = window;
  var ago = W.MGRAGO = function (at) {
    var t = at ? Date.parse(at) : NaN; if (isNaN(t)) return ""; var m = Math.floor((Date.now() - t) / 6e4);
    return m < -2 ? "" : m < 1 ? "just now" : m < 60 ? m + "m ago" : m < 1440 ? Math.floor(m / 60) + "h ago" : "";
  };
  W.MGRAGOS = function () { [].forEach.call(document.querySelectorAll("[data-at]"), function (el) { var t = ago(el.getAttribute("data-at")) || el.getAttribute("data-at-fb") || ""; if (el.textContent !== t) el.textContent = t; }); };
  setInterval(W.MGRAGOS, Math.min(+W.MGR_TICK || 3e4, 3e4));
})();
(function () {
  // The Radio Tower: a mast at night with the newest event on air, a radio you tune to one kind, and the log hung on a cable running down through time.
  var root = document.querySelector("[data-pulse]"); if (!root) return;
  // Everything that comes from the log is built as nodes (text stays text). The one raw HTML line, frame(), holds fixed drawings only.
  var h = function (tag, at, kids) { var e = document.createElement(tag); Object.keys(at || {}).forEach(function (k) { if (at[k] != null && at[k] !== false) e.setAttribute(k, at[k] === true ? "" : at[k]); }); (kids || []).forEach(function (k) { if (k != null && k !== "") e.append(k); }); return e; };
  var pic = function (d, c, box) { var N = "http://www.w3.org/2000/svg", v = document.createElementNS(N, "svg"), q = document.createElementNS(N, "path"); v.setAttribute("class", c); v.setAttribute("viewBox", box || "0 0 24 24"); v.setAttribute("aria-hidden", "true"); q.setAttribute("d", d); v.append(q); return v; };
  // kind: [station name, dial label, word on a sign, icon path, its wave on the cable]
  var T = {
    idea: ["Ideas", "Ideas", "Idea", "M9 17a6 6 0 1 1 6 0v2H9zM10 22h4", "M0 12q3.5-11 7 0t7 0 7 0 7 0"],
    ask: ["Asks", "Asks", "Ask", "M4 5h16v11h-9l-4 4v-4H4zM8.5 9.5h7M8.5 12.5h4", "M0 12h5q3-12 6 0t6 0h11"],
    ship: ["Ships", "Ships", "Shipped", "M12 3c4 3 5 7 4 12H8C7 10 8 6 12 3zM8 11l-3 4v3l3-3M16 11l3 4v3l-3-3M10.5 18.5L12 22l1.5-3.5M12 8v2", "M0 12h5l4-10 6 20 4-10h9"],
    pass: ["Tests passed", "Passed", "Passed", "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5", "M0 12h7l4 6 7-14 4 8h6"],
    fail: ["Failed", "Failed", "Failed", "M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7zM9 9l6 6M15 9l-6 6", "M0 12h4l3-9 3 16 3-10M20 15l2-3h6"],
    block: ["Needs you", "Blocked", "Needs you", "M3 8h18v7H3zM6 15v5M18 15v5M8 15l4-7M14 15l4-7", "M0 12h9M19 12h9M11 5v14M17 5v14"]
  }, KS = Object.keys(T), ALLI = "M12 13v8M12 11.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM8.5 13.5a5 5 0 0 1 0-7M15.5 6.5a5 5 0 0 1 0 7M5.5 16.5a9 9 0 0 1 0-13M18.5 3.5a9 9 0 0 1 0 13";
  var ic = function (d, c) { return '<svg class="' + (c || "pu-i") + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  // ---- the mast: three legs, cross braces, a lit hut on an isometric rock
  function mast() {
    var L = "", y, w, py = 0, pw = 0, box = function (x, y, a, z) { var b = a / 2; return '<path class="pu-f1" d="M' + (x - a) + " " + (y - b) + "L" + x + " " + y + "v" + -z + "l" + -a + " " + -b + 'z"/><path class="pu-f2" d="M' + (x + a) + " " + (y - b) + "L" + x + " " + y + "v" + -z + "l" + a + " " + -b + 'z"/><path class="pu-f3" d="M' + (x - a) + " " + (y - b - z) + "l" + a + " " + -b + "l" + a + " " + b + "l" + -a + " " + b + 'z"/>'; };
    for (y = 160; y >= 40; y -= 20) { w = 3 + (y - 34) * 0.15; L += "M" + (60 - w) + " " + y + "L60 " + (y + w / 2) + "L" + (60 + w) + " " + y; if (py) L += "M" + (60 - pw) + " " + py + "L60 " + (y + w / 2) + "M" + (60 + pw) + " " + py + "L60 " + (y + w / 2); py = y; pw = w; }
    return '<svg class="pu-mast" viewBox="0 0 120 200" aria-hidden="true">' + box(60, 198, 50, 8) + box(60, 188, 36, 7) + '<path class="pu-br" d="' + L + '"/><path class="pu-leg" d="M38 166L57 34M82 166L63 34M60 177V26"/>' +
      '<path class="pu-dish" d="M66 78c10-6 18-2 19 8-8 2-16-1-19-8zM76 81l8-8"/><path class="pu-dish" d="M54 104c-9-5-16-1-17 7 8 2 14 0 17-7zM45 107l-7-6"/>' + box(88, 184, 13, 14) + '<path class="pu-win" d="M79 169l5 2.5v5l-5-2.5z"/>' +
      '<g class="pu-sig"><path d="M48 32a15 15 0 0 1 0-20M72 12a15 15 0 0 1 0 20"/><path d="M40 38a25 25 0 0 1 0-32M80 6a25 25 0 0 1 0 32"/></g><circle class="pu-glow" cx="60" cy="22" r="15"/><circle class="pu-lamp" cx="60" cy="22" r="4.5"/></svg>';
  }
  var HILLS = '<svg class="pu-hills" viewBox="0 0 800 90" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path class="pu-h1" d="M0 90V58l40-20 34 17V40l22-11 22 11v24l46-23 38 19V34l18-9 18 9v30l60-30 52 26V46l24-12 24 12v18l50-25 44 22V38l20-10 20 10v28l54-27 40 20V44l22-11 22 11v20l60-30 70 35v27z"/><path class="pu-h2" d="M0 90V76l70-18 90 22 120-26 110 24 130-22 120 22 160-20v32z"/><path class="pu-hw" d="M88 44l4 2v4l-4-2zM214 40l4 2v4l-4-2zM214 50l4 2v4l-4-2zM368 52l4 2v4l-4-2zM506 44l4 2v4l-4-2zM506 54l4 2v4l-4-2zM644 50l4 2v4l-4-2z"/></svg>';
  var frame = function (air, rest, cls) { root.innerHTML = '<div class="pu-desk"><div class="pu-top' + (cls || "") + '">' + HILLS + mast() + '<div class="pu-air"><h2>Pulse</h2>' + air + "</div></div>" + rest; };
  var off = function () { // truth rule: say it could not load; never old or sample events. The mast stays dark.
    frame('<p class="inote" data-pulse-fail></p>', "</div>", " pu-off"); up = false;
    var p = root.querySelector("[data-pulse-fail]"), b = h("button", { type: "button", "class": "pu-retry", "data-retry": true }, ["Retry"]); p.textContent = "Could not load the pulse. Nothing is shown rather than old or sample events. It tries again by itself."; p.after(b);
    b.onclick = function () { b.disabled = true; b.textContent = "Trying\u2026"; ask(true).then(build).catch(function () { off(); root.querySelector("[data-retry]").focus({ preventScroll: true }); }); };
  };
  // visitors and the demo: the one made-up sample every other screen reads (demo-seed.js), so the newest signal is the ship Control shows
  var SMP = window.MGRSAMPLE && !document.documentElement.classList.contains("owner") ? window.MGRSAMPLE : null, place = window.MGRPLACE ? MGRPLACE("pulse") : null;
  var up = false, file = new URL("pulse.json", document.currentScript ? document.currentScript.src : location.href);
  var ask = function (fresh) { return SMP ? Promise.resolve({ events: SMP.events }) : window.MGRDATA ? MGRDATA("pulse.json", fresh) : fetch(file, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw r.status; return r.json(); }); };
  function build(P) { if (up) return; up = true;
    var dayOf = function (e) { return String(e.d || String(e.at || "").slice(0, 10)); };
    // newest first; the log is grouped by day, so days are in order (inside a day the file's own order stays)
    var conv = function (list) { return list.filter(function (e) { return e && e.k; }).map(function (e) { return T[e.k] ? e : Object.assign({}, e, { k: "ship" }); }).reverse().map(function (e, i) { return [e, i, dayOf(e)]; })
      .sort(function (a, b) { return a[2] === b[2] ? a[1] - b[1] : a[2] < b[2] ? 1 : -1; }).map(function (r) { return r[0]; }); };
    var STEP = 12, AUTO = 3, E = conv(P.events), flt = "all", open = "", shown = STEP, auto = 0, rows = [], io = null;
    var n = function (k) { return k === "all" ? E.length : E.filter(function (e) { return e.k === k; }).length; }, id = function (e) { return JSON.stringify(e); };
    // "today" is the LOCAL date, asked every time (window.MGRTODAY when the Control Room defines it): the labels move at local midnight.
    var two = function (n) { return ("0" + n).slice(-2); }, tod = function () { if (window.MGRTODAY) return window.MGRTODAY(); var d = new Date(); return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); };
    var day0 = tod();
    setInterval(function () { var t = tod(); if (t !== day0) { day0 = t; render(); } }, Math.min(+window.MGR_TICK || 3e4, 3e4)); // a page left open past midnight relabels by itself
    function rel(d) { var x = Math.round((new Date(tod()) - new Date(d)) / 864e5); return isNaN(x) ? d || "" : x <= 0 ? "today" : x === 1 ? "yesterday" : x < 30 ? x + "d ago" : d; }
    function dayName(d) { var r = rel(d), m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d); if (r === "today" || r === "yesterday") return r; if (!m) return d || "no date";
      var t = new Date(+m[1], m[2] - 1, +m[3]); return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][t.getDay()] + " " + t.getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][t.getMonth()] + (m[1] === tod().slice(0, 4) ? "" : " " + m[1]); }
    var age = function (e) { var r = rel(dayOf(e)); return h("small", { "data-at": e.at || null, "data-at-fb": e.at ? r : null }, [(e.at && MGRAGO(e.at)) || r]); };
    var said = function (e) { return window.MGRNEWS ? MGRNEWS(e) : String(e.t == null ? "" : e.t).replace(/\s+/g, " ").trim(); }; // no internal code names (say.js)
    var ttl = function (e) { var t = said(e); return window.LE && LE.clip && LE.clip(t, 14, 84) || t; };
    var plural = function (k) { return k + (k === 1 ? " event" : " events"); };
    frame((SMP ? '<span class="ck-stamp pu-smp">Sample</span>' : "") + '<div data-pu-air></div><small class="fresh" data-age-of="pulse"></small>',
      '<div class="pu-set"><p class="pu-lcd" data-pu-lcd></p><div class="pu-dial" aria-hidden="true"><i></i></div><div class="pu-st" role="group" aria-label="Show one kind">' +
      ["all"].concat(KS).map(function (k) { return '<button type="button" data-pk="' + k + '">' + ic(k === "all" ? ALLI : T[k][3]) + "<b></b><span>" + (k === "all" ? "All" : T[k][1]) + "</span></button>"; }).join("") + '</div></div></div><div class="pu-log"><div class="pl"></div><div class="pu-end"></div></div>');
    var $ = function (s) { return root.querySelector(s); }, log = $(".pl"), end = $(".pu-end");
    function sign(e, i) { var on = open === id(e), t = ttl(e), full = said(e), x = e.x == null ? "" : String(e.x).trim();
      return h("li", { "class": e.k + (on ? " on" : "") }, [h("span", { "class": "pu-blip" }, [pic(T[e.k][3], "pu-i")]), pic(T[e.k][4], "pu-w", "0 0 28 24"), h("div", { "class": "pu-sign" }, [
        h("button", { type: "button", "data-pi": i, "aria-expanded": String(on) }, [h("b", null, [t]), h("span", { "class": "pu-m" }, [h("span", { "class": "pu-k" }, [T[e.k][2]]), age(e)])]),
        h("p", { hidden: !on }, [t !== full ? h("strong", null, [full]) : "", x || (t === full ? "Nothing more was written down for this one." : "")]), on && e.v && window.CAME ? CAME.strip({ v: e.v }) : ""])]); }
    function hang(a, b) { // hang rows a..b on the cable, carrying on the last day when it is the same one
      rows.slice(a, b).forEach(function (r) { var d = dayOf(r[0]), s = log.lastElementChild;
        if (!s || s.getAttribute("data-day") !== d) { s = h("section", { "class": "pu-day", "data-day": d }, [h("h3", null, [h("b", null, [dayName(d)]), h("span", null, [plural(rows.filter(function (q) { return dayOf(q[0]) === d; }).length)])]), h("ol")]); log.append(s); }
        s.lastElementChild.append(sign(r[0], r[1])); }); }
    function foot() { var left = rows.length - Math.min(shown, rows.length);
      if (io) io.disconnect();
      var held = end.contains(document.activeElement);
      end.replaceChildren(left ? h("button", { "class": "pall", type: "button", "data-pall": true }, ["Older events ", h("span", null, [left + " more"])]) : h("p", null, [rows.length ? "End of the log" + (flt === "all" ? "" : " for this kind") : E.length ? "No events of this kind" : "No events yet"]));
      if (held && end.querySelector("button")) end.querySelector("button").focus({ preventScroll: true }); // a redraw never takes the keyboard's place away
      // scrolling near the end hangs the next ones; after a few in a row it waits for a tap, so the doors under the log can be reached
      if (left && auto < AUTO && window.IntersectionObserver) { io = io || new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { auto++; more(); } }, { rootMargin: "0px 0px 240px 0px" }); io.observe(end.firstElementChild); } }
    function more() { var a = shown; shown += STEP; hang(a, shown); foot(); }
    function render() {
      rows = E.map(function (e, i) { return [e, i]; }).filter(function (r) { return flt === "all" || r[0].k === flt; });
      var e = E[0], ks = ["all"].concat(KS); $(".pu-top").setAttribute("data-k", e ? e.k : "");
      $("[data-pu-air]").replaceChildren.apply($("[data-pu-air]"), e ? [h("p", { "class": "pu-on" }, [pic(T[e.k][3], "pu-i"), "Latest \u00b7 " + T[e.k][2]]), h("p", { "class": "pu-line" }, [ttl(e)]), h("p", { "class": "pu-ago" }, [age(e)])] : [h("p", { "class": "pu-line" }, ["Quiet. No events yet."])]);
      [].forEach.call(root.querySelectorAll("[data-pk]"), function (b) { var k = b.dataset.pk, c = n(k); b.setAttribute("aria-pressed", String(flt === k)); b.lastElementChild.previousElementSibling.textContent = c; b.setAttribute("aria-label", (k === "all" ? "All" : T[k][0]) + ", " + c); });
      root.style.setProperty("--pu-at", Math.max(0, ks.indexOf(flt)));
      $("[data-pu-lcd]").replaceChildren(h("b", null, [flt === "all" ? "All events" : T[flt][0]]), h("span", null, [plural(rows.length)]));
      log.replaceChildren(); hang(0, shown); foot();
      if (window.MGRFRESH) MGRFRESH.tick();
    }
    var tune = function (k) { flt = T[k] ? k : "all"; open = ""; shown = STEP; auto = 0; render(); };
    root.addEventListener("click", function (ev) {
      var f = ev.target.closest("[data-pk]"); if (f) return tune(f.dataset.pk);
      if (ev.target.closest("[data-pall]")) { var from = shown; auto = 0; more(); var nx = log.querySelectorAll("[data-pi]")[from]; if (nx) nx.focus({ preventScroll: true }); return; }
      var b = ev.target.closest("[data-pi]"); if (!b) return;
      var li = b.closest("li"), on = !li.classList.contains("on"), was = log.querySelector("li.on"); if (was && was !== li) set(was, false);
      open = on ? id(E[+b.dataset.pi]) : ""; set(li, on);
    });
    function set(li, on) { li.classList.toggle("on", on); li.querySelector("[data-pi]").setAttribute("aria-expanded", String(on)); li.querySelector("p").hidden = !on; var c = li.querySelector(".came"), e = E[+li.querySelector("[data-pi]").dataset.pi]; if (c) c.remove(); if (on && e && e.v && window.CAME) li.querySelector("p").after(CAME.strip({ v: e.v })); }
    root._pulse = { filter: tune };
    window.MGRPULSE = { kinds: KS, name: function (k) { return T[k][0]; }, count: n, list: function (k) { return k === "all" ? E : E.filter(function (e) { return e.k === k; }); }, title: ttl, day: dayOf }; // read by the Core: the same counts as the dial
    render(); if (place) place(function (tall) { while (rows.length > shown && document.scrollingElement.scrollHeight < tall) more(); });
    // Owner: the Control Room reloads pulse.json (timer + sync beacon) and shares it here, so this list is live with no second fetch.
    var live = function (q) { if (!q || q.demo || !q.ev || !q.ev.length || !document.documentElement.classList.contains("owner")) return; var n = conv(q.ev); if (JSON.stringify(n) === JSON.stringify(E)) return; E = n; render(); };
    document.addEventListener("mgr-queue", function (e) { live(e.detail); }); if (window.MGRQ) live(window.MGRQ);
  }
  ask().then(build).catch(off);
  // a first load that failed heals by itself: the file arrived for another reader (mgr-data), or the Control Room read it (mgr-queue)
  document.addEventListener("mgr-data", function (e) { if (!up && e.detail.name === "pulse.json" && !e.detail.err) ask().then(build).catch(off); });
  document.addEventListener("mgr-queue", function (e) { var q = e.detail; if (!up && !SMP && q && !q.demo && !q.evErr && q.ev && root.querySelector("[data-pulse-fail]")) Promise.resolve({ events: q.ev }).then(build).catch(off); });
})();
