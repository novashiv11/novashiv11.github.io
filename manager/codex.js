// CODEX: the screen shell for the Law tree (umbra.js draws inside it). Opens as a full-screen dialog from the You tab.
// Owner rules come from codex.json through owner.js MGRDATA (umbra.js); visitors and demo get a made-up sample stamped "Sample".
// This file never fetches, never reads the key and uses no HTML sinks (textContent / createElement only).
(function () {
  var D = window.DEMO || {};
  var NS = "http://www.w3.org/2000/svg";
  var mk = function (tag, cls, txt, at) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (at) Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); return e; };
  var ic = function (d, w) { var s = document.createElementNS(NS, "svg"); s.setAttribute("width", w || 22); s.setAttribute("height", w || 22); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "2.4"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("aria-hidden", "true");
    d.split("|").forEach(function (x) { var p = document.createElementNS(NS, x[0] === "c" ? "circle" : "path"); if (x[0] === "c") { var a = x.slice(1).split(","); p.setAttribute("cx", a[0]); p.setAttribute("cy", a[1]); p.setAttribute("r", a[2]); } else p.setAttribute("d", x); s.appendChild(p); }); return s; };
  var nav = document.querySelector(".journey div"); if (!nav) return;
  if (!document.querySelector('link[href^="codex.css"]')) document.head.appendChild(mk("link", "", null, { rel: "stylesheet", href: "codex.css" + ((/\?v=\d+/.exec((document.currentScript || {}).src) || [""])[0]) /* the same version as this file */ }));
  var open = mk("button", "cx-open", "Codex", { type: "button", "aria-haspopup": "dialog", "aria-controls": "codex" });
  var pic = document.createElementNS("http://www.w3.org/2000/svg", "svg"), pp = document.createElementNS("http://www.w3.org/2000/svg", "path"); pic.setAttribute("viewBox", "0 0 24 24"); pic.setAttribute("aria-hidden", "true"); pp.setAttribute("d", "M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14"); pic.append(pp); open.prepend(pic);
  var demoA = nav.querySelector('a[href="?demo"]'); nav.insertBefore(open, demoA || null);
  var box = mk("div", "cx", null, { id: "codex", role: "dialog", "aria-modal": "true", "aria-label": "Codex: the law tree" }); box.hidden = true;
  var top = mk("div", "cx-top"), h = mk("h2", "cx-h", "Law tree");
  var mode = mk("span", "cx-mode", "");
  var find = mk("button", "cx-find", null, { type: "button", "aria-label": "Search rules" }); find.appendChild(ic("c11,11,7|M16.5 16.5L21 21"));
  var x = mk("button", "cx-x", null, { type: "button", "aria-label": "Close Codex" }); x.appendChild(ic("M6 6l12 12|M18 6 6 18"));
  top.append(h, mode, find, x);
  box.append(top); document.body.appendChild(box);
  var pushed = false;
  function show() {
    if (window.LE && LE.settle) LE.settle(); box.hidden = false; document.documentElement.classList.add("cx-on"); open.setAttribute("aria-expanded", "true");
    try { history.pushState({ codex: 1 }, ""); pushed = true; } catch (e) {}
    x.focus();
  }
  function hide(fromPop) {
    if (box.hidden) return; box.hidden = true; if (window.LE && LE.settle) LE.settle(); document.documentElement.classList.remove("cx-on"); open.setAttribute("aria-expanded", "false");
    if (pushed && !fromPop) { pushed = false; window.LE && LE.back ? LE.back(1) : history.back(); } pushed = false; open.focus();
    setTimeout(function () { if (box.hidden && document.activeElement === document.body) open.focus(); }, 60); // LE1: the history step back can drop focus
  }
  // Other modules' toasts wait while the Codex is open (nothing may cover the strip or the chips), then play in order.
  var held = [], LE = window.LE;
  if (LE && LE.toast) { var t0 = LE.toast; LE.toast = function (t, ms) { if (!box.hidden) { held.push([t, ms]); return; } t0(t, ms); };
    var flush = function () { if (!held.length || !box.hidden) return; var x = held.shift(); t0(x[0], x[1]); setTimeout(flush, (x[1] || 2200) + 300); };
    new MutationObserver(function () { var e = document.getElementById("toast"); if (!box.hidden) { if (e && e.classList.contains("on")) { held.unshift([e.textContent]); e.classList.remove("on"); } } else setTimeout(flush, 400); }).observe(box, { attributes: true, attributeFilter: ["hidden"] });
    window.CODEX_HELD = function () { return held.length; }; }
  open.onclick = show; x.onclick = function () { hide(); };
  addEventListener("popstate", function (e) { if (!box.hidden && !e.leDone && !(history.state && history.state.codex)) hide(true); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !e.defaultPrevented && !box.hidden && !(LE && LE.sheet.isOpen())) { e.preventDefault(); hide(); } }); // on the page, not the box: a tap on the tree can leave the focus on nothing
  window.CODEX = { open: show, close: hide, icon: ic };
  if (/[?&]codex\b/.test(location.search)) show();
})();
