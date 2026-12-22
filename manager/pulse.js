// Pulse: everything that happened: the Radio Tower and its log. Reads pulse.json; stores nothing.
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
  var root = document.querySelector("[data-pulse]"); if (!root) return;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var T = { idea: ["💡", "Ideas", "var(--rani-t)"], ask: ["🙋", "Asks", "var(--chalu-t)"], ship: ["🚀", "Ships", "var(--kagaz)"], pass: ["✅", "Tests passed", "var(--dhool)"], fail: ["❌", "Failures", "var(--toota)"], block: ["🚧", "Needs you", "var(--baasi)"] };
  (window.MGRDATA ? MGRDATA("pulse.json") : fetch(new URL("pulse.json", document.currentScript ? document.currentScript.src : location.href), { cache: "no-cache" }).then(function (r) { return r.json(); })).then(function (P) {
    var conv = function (list) { return list.filter(function (e) { return e && e.k; }).map(function (e) { return T[e.k] ? e : Object.assign({}, e, { k: "ship" }); }).slice().reverse(); };
    var E = conv(P.events), flt = "all", open = -1;
    function n(k) { return E.filter(function (e) { return e.k === k; }).length; }
    // "today" is the LOCAL date, asked every time (window.MGRTODAY when the Control Room defines it): the labels move at local midnight.
    var two = function (n) { return ("0" + n).slice(-2); }, tod = function () { if (window.MGRTODAY) return window.MGRTODAY(); var d = new Date(); return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); };
    var all = false, MAX = 12, day0 = tod();
    setInterval(function () { var t = tod(); if (t !== day0) { day0 = t; render(); } }, Math.min(+window.MGR_TICK || 3e4, 3e4)); // a page left open past midnight relabels by itself
    function rel(d) { var x = Math.round((new Date(tod()) - new Date(d)) / 864e5); return isNaN(x) ? d : x <= 0 ? "today" : x === 1 ? "yesterday" : x < 30 ? x + "d ago" : d; }
    function render() {
      var ks = Object.keys(T), rows = E.map(function (e, i) { return [e, i]; }).filter(function (r) { return flt === "all" || r[0].k === flt; }), cut = all ? rows : rows.slice(0, MAX);
      root.innerHTML = '<h2>📡 Pulse <small>💡 ' + n("idea") + " · 🚀 " + n("ship") + " · ❌ " + n("fail") + " · 🚧 " + n("block") + '</small></h2><small class="fresh" data-age-of="pulse"></small>' +
        '<div class="meter" aria-hidden="true">' + ks.map(function (k) { return '<i style="flex:' + n(k) + ";background:" + T[k][2] + '"></i>'; }).join("") + "</div>" +
        '<div class="pf"><button data-pk="all" aria-pressed="' + (flt === "all") + '">All ' + E.length + "</button>" + ks.map(function (k) { return '<button data-pk="' + k + '" aria-pressed="' + (flt === k) + '">' + T[k][0] + " " + T[k][1] + " " + n(k) + "</button>"; }).join("") + '</div><ol class="pl">' +
        cut.map(function (r) { var e = r[0], i = r[1]; return '<li class="' + e.k + (open === i ? " on" : "") + '"><button data-pi="' + i + '"><span class="e">' + T[e.k][0] + "</span><span><b>" + esc(e.t) + "</b><small" + (e.at ? ' data-at="' + esc(e.at) + '" data-at-fb="' + esc(rel(e.d)) + '"' : "") + ">" + esc((e.at && MGRAGO(e.at)) || rel(e.d)) + "</small><p>" + esc(e.x == null ? "" : e.x) + "</p></span></button></li>"; }).join("") + "</ol>" +
        (rows.length > cut.length ? '<button class="pall" type="button" data-pall>Show all ' + rows.length + "</button>" : "");
      if (window.MGRFRESH) MGRFRESH.tick();
    }
    root.addEventListener("click", function (ev) {
      var f = ev.target.closest("[data-pk]"); if (f) { flt = f.dataset.pk; open = -1; return render(); }
      if (ev.target.closest("[data-pall]")) { all = true; return render(); }
      var b = ev.target.closest("[data-pi]"); if (b) { var i = +b.dataset.pi; open = open === i ? -1 : i; b.parentNode.classList.toggle("on"); }
    });
    root._pulse = { filter: function (k) { flt = k; render(); } };
    render();
    // Owner: the Control Room reloads pulse.json (timer + sync beacon) and shares it here, so this list is live with no second fetch.
    var live = function (q) { if (!q || q.demo || !q.ev || !q.ev.length || !document.documentElement.classList.contains("owner")) return; var n = conv(q.ev); if (JSON.stringify(n) === JSON.stringify(E)) return; E = n; open = -1; render(); };
    document.addEventListener("mgr-queue", function (e) { live(e.detail); }); if (window.MGRQ) live(window.MGRQ);
  }).catch(function () { // truth rule: say it could not load; never old or sample events (built with DOM nodes, no HTML string)
    var hd = document.createElement("h2"), p = document.createElement("p"); hd.textContent = "📡 Pulse"; p.className = "inote"; p.setAttribute("data-pulse-fail", "");
    p.textContent = "Could not load the pulse. Nothing is shown rather than old or sample events."; root.replaceChildren(hd, p);
  });
})();
