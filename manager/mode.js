// Who is viewing, in ONE header chip (one app, two data sets): owner = real data, no chip; visitor = a quiet "Sample" chip;
// demo = a pink-outline "Sample" chip plus a small "Tour" chip. The Sample chip opens a small sheet: what sample means,
// Tour / Reset / Exit demo (demo) or Try the demo / Owner sign-in (visitor). "Exit demo" also lives in the You tab.
// Inline SVG only, no emoji. The demo engine's gold pill is hidden here (shell.css); its tour runs in the dark palette.
(function () {
  var D = document, W = window, root = D.documentElement, head = D.querySelector("header"); if (!head) return;
  var demo = function () { return !!(W.DEMO || {}).on; }, own = function () { return root.classList.contains("owner") && !demo(); };
  // the tour waits for a tap on Tour (first visit included); ?demo&tour (or &step=N) still starts it at once
  try { if (demo() && !/[?&](tour|step)\b/.test(location.search)) sessionStorage.setItem("demo-toured:manager", "1"); } catch (e) {}
  if (W.DEMO) W.DEMO.label = { head: "Tour", pause: "Pause", play: "Play", resume: "Resume tour" };
  var mk = function (tag, cls, txt) { var e = D.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
  var SVG = "http://www.w3.org/2000/svg";
  function ic(d) { var s = D.createElementNS(SVG, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("class", "le-ic");
    d.split(" M").forEach(function (p, i) { var e = D.createElementNS(SVG, "path"); e.setAttribute("d", (i ? "M" : "") + p); s.appendChild(e); }); return s; }
  W.LE_ICON = ic;
  // one small line drawing per kind of event; a kind nobody knows is a dot, never the wrong picture
  var MARK = { idea: "M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.500 10.900V15h7v-1.100A6 6 0 0 0 12 3z", ask: "M4 5h16v11H10l-4 4v-4H4z", ship: "M12 20V5 M6 11l6-6 6 6", pass: "M5 12.500l4.500 4.500L19 7.500", fail: "M7 7l10 10 M17 7L7 17", block: "M12 4l9 16H3z M12 10v4 M12 17v.01" };
  W.LE_MARK = function (k) { var g = ic(Object.prototype.hasOwnProperty.call(MARK, k) ? MARK[k] : "M12 11v2"); g.setAttribute("class", "le-ic le-mk k-" + (Object.prototype.hasOwnProperty.call(MARK, k) ? k : "x")); return g; };
  var box = mk("span", "le-chips"); box.id = "le-chips";
  var h1 = head.querySelector("h1"); if (h1) h1.after(box); else head.prepend(box); // beside the title, never inside it
  var sig = null;
  function draw() {
    var k = own() ? "o" : demo() ? "d" : "v"; if (k === sig) return; sig = k;
    box.replaceChildren(); root.classList.toggle("le-sample", !own()); root.classList.toggle("le-demo", demo());
    if (own()) return;
    var st = mk("button", "le-chip le-stamp" + (demo() ? " le-stamp-demo" : ""), "Sample"); st.type = "button"; st.id = "le-stamp";
    st.setAttribute("aria-label", demo() ? "Demo: made-up sample data. Tap for Tour, Reset and Exit demo" : "Visitor: made-up sample data. Tap to learn more");
    st.setAttribute("aria-haspopup", "dialog"); st.onclick = sheet; box.appendChild(st);
    if (demo()) { var t = mk("button", "le-chip le-tour", "Tour"); t.type = "button"; t.id = "le-tour"; t.setAttribute("aria-label", "Start the tour of the screens"); t.prepend(ic("M8 5l11 7-11 7z"));
      t.onclick = function () { if (W.DEMO && W.DEMO.start) W.DEMO.start(); }; box.appendChild(t); }
  }
  function sheet() {
    if (!W.LE) return;
    var bg = mk("div", "le-sheet-bg"), card = mk("div", "le-sheet"); card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-label", "Sample data");
    card.append(mk("h2", "", demo() ? "Demo: sample data" : "Visitor: sample data"),
      mk("p", "", demo() ? "Every number here is made up. Your own data is never read or changed. Exit deletes the demo copy." : "This is the same app Shiv uses, filled with made-up sample data. His real data is private and never loaded here."));
    var row = mk("div", "le-sheet-acts"), btn = function (txt, cls, fn) { var b = mk("button", "btn " + (cls || ""), txt); b.type = "button"; b.onclick = function () { W.LE.sheet.close(id); fn(); }; row.appendChild(b); return b; };
    if (demo()) { btn("Tour", "hot", function () { W.DEMO.start(); }); btn("Reset sample", "", function () { W.DEMO.reset(); }); btn("Exit demo", "", function () { W.DEMO.exit(); }).setAttribute("data-le-exit", ""); }
    else { var a = mk("a", "btn hot", "Try the demo with a tour"); a.href = "?demo&tour"; row.appendChild(a);
      var o = D.getElementById("own"); if (o) btn("Owner sign-in", "", function () { o.click(); }); }
    var x = mk("button", "btn le-sheet-x", "Close"); x.type = "button"; x.onclick = function () { W.LE.sheet.close(id); }; row.appendChild(x);
    card.appendChild(row); bg.onclick = function () { W.LE.sheet.close(id); };
    var id = W.LE.sheet.open([bg, card], null, D.getElementById("le-stamp")); (card.querySelector(".hot") || x).focus({ preventScroll: true });
  }
  // You tab: Exit demo, outside the You card (the You screen is another builder's)
  function youExit() { var y = D.getElementById("you"); if (!y || !demo() || D.getElementById("le-you-exit")) return;
    var e = mk("div", "le-card"); e.id = "le-you-exit"; e.append(mk("h2", "", "Demo"), mk("p", "", "You are looking at made-up sample data. Exit deletes the demo copy from this device."));
    var b = mk("button", "btn", "Exit demo"); b.type = "button"; b.onclick = function () { W.DEMO.exit(); }; e.appendChild(b); y.appendChild(e); }
  var you = D.getElementById("you"); if (you && demo()) new MutationObserver(youExit).observe(you, { childList: true }); // the You room repaints itself: the exit stays
  draw(); youExit(); new MutationObserver(draw).observe(root, { attributes: true, attributeFilter: ["class"] });
})();
