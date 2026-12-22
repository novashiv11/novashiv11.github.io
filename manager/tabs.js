// Router for the shell: the World (home) and 5 places (HQ, Map, Quests, Dak, You), each holding one or more screens. There is no tab bar.
// A screen is what body[data-tab] names (control, apps, walk, pulse, plan, ideas, soul, quests, you, locked); body[data-nav] names the place.
// Every old hash (#control, #apps, #walk, #pulse, #plan, #ideas, #soul) still opens its screen; tab names (#hq, #map...) and the BIBLE routes open theirs.
(function () {
  var LE = window.LE, NAV = LE.NAV, D = document, OWN = D.documentElement.classList.contains("owner");
  var SCREENS = ["world", "control", "road", "apps", "walk", "pulse", "plan", "ideas", "soul", "quests", "you"], lastIn = {}, curNav = "";
  var demo = function () { return !!(window.DEMO || {}).on; };
  var HOME = "world"; // ONE app, two data sets: owner, visitor and demo all open on the World; non-owners see made-up sample data
  // who may see a screen: every screen for everyone (samples for visitor/demo, the screen says "Sample"); only Soul stays the owner's own
  function may(s) { return s === "soul" ? OWN && !demo() && !soulOff() : true; }
  function soulOff() { var a = D.querySelector('.journey a[data-tab="soul"]'); return !a || a.hidden; }
  function home(nav) { // the screen a bottom tab opens: where you last were in it, else its first screen you may see
    if (lastIn[nav] && may(lastIn[nav])) return lastIn[nav];
    for (var i = 0; i < NAV[nav].length; i++) if (may(NAV[nav][i])) return NAV[nav][i];
    return "locked";
  }
  // ONE rule for steps back made by the app itself (a sheet, More or the Codex closing, the World button). The browser takes them a moment later;
  // a screen opened in that moment used to be undone by it. While a step is pending the screen changes at once and the address waits for the step.
  var pend = 0, after = null, mute = false, slow = 0;
  function settled() { clearTimeout(slow); pend = 0; if (!after) return; var a = after; after = null; mute = true; address(a.t, a.nav, a.from); setTimeout(function () { mute = false; }, 60); }
  LE.back = function (n) { pend++; clearTimeout(slow); slow = setTimeout(settled, 900); history.go(-(n || 1)); };
  addEventListener("popstate", function () { if (pend && !--pend) settled(); });
  // a step back to an address with a #screen makes the browser drop the keyboard's place right after popstate: give it back (M9)
  addEventListener("popstate", function () { var a = document.activeElement; if (!a || a === document.body) return; setTimeout(function () { var n = document.activeElement; if ((!n || n === document.body) && a.isConnected && a.getClientRects().length) a.focus({ preventScroll: true }); }, 0); });
  var byHash = false; // the browser itself moved (back, or a typed address): never add a step on top of that
  function address(t, nav, from) { var hash = t === "locked" ? nav : t;
    if (t === HOME) { if (location.hash) history.replaceState(null, "", location.pathname + location.search); }
    else if (location.hash !== "#" + hash && !(boot && from !== "world")) { // leaving the World is one step in history, so back (Android, browser) returns there
      // from screen to screen is a step too (C186): back returns to the screen he came from. The step count travels with the entry, so the World button knows how far it is
      var step = from === "world" ? !location.hash : !!from && !boot && !byHash; // a hash already there = arrived by a link: nothing to go back to
      // a sheet has an entry of its own; going somewhere from it takes that entry over, so back never stops at a closed sheet
      var sheet = !!(history.state || {}).leSheet;
      history[step && !sheet ? "pushState" : "replaceState"](step ? { le: LE.depth() + 1 } : history.state, "", location.pathname + location.search + "#" + hash); }
  }
  LE.depth = function () { return (history.state || {}).le || 0; };
  // while the page loads the address carries no #screen (see boot), so a refresh in that moment would lose it: the screen you are on is kept for this browser tab.
  // Only a refresh reads it (a plain open lands on the World). Not history.state: a refresh that crosses the load event comes back with that emptied
  function keep(s) { try { sessionStorage.setItem("le-screen", s); } catch (e) {} }
  function kept() { try { var n = performance.getEntriesByType("navigation")[0]; return n && n.type === "reload" && sessionStorage.getItem("le-screen") || ""; } catch (e) { return ""; } }
  function tab(t, asNav) { var nav = "";
    t = String(t || "").replace(/^#/, ""); if (LE.ALIAS[t]) t = LE.ALIAS[t];
    if (NAV[t] && (asNav === true || SCREENS.indexOf(t) < 0)) { nav = t; t = home(t); } // "you" and "quests" name a bottom tab and a screen: a tap on the bar means the tab, a link or hash means the screen
    if (!t) t = HOME;
    if (t === "soul" && !(OWN && !demo())) { t = "apps"; nav = ""; window.SOULGO = 1; } // Soul is the owner's; everyone else is shown the labelled sample on Apps
    if (t === "quests" && !may("quests")) { t = "locked"; nav = "quests"; }
    if (t !== "locked" && (SCREENS.indexOf(t) < 0 || !may(t) && t !== "soul")) { t = HOME; nav = ""; } // unknown screen: home
    nav = t === "locked" ? nav || "quests" : LE.navOf(t);
    if (t !== "locked") lastIn[nav] = t;
    keep(t === HOME ? "" : t === "locked" ? nav : t);
    var from = D.body.dataset.tab; curNav = nav;
    D.body.dataset.tab = t; D.body.dataset.nav = nav;
    D.querySelectorAll("[data-tab]").forEach(function (a) { if (a.dataset.tab === t) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (pend) after = { t: t, nav: nav, from: after ? after.from : from }; else address(t, nav, from);
    segs();
    var lk = D.getElementById("le-locked-what"); if (lk) lk.textContent = nav === "dak" ? "Dak" : "Quests";
    var dm = D.getElementById("le-locked-demo"); if (dm) dm.hidden = demo();
    var yo = D.getElementById("le-mode"); if (yo) yo.textContent = demo() ? "Demo: made-up sample data. Nothing here is real." : OWN ? "Owner: this device holds your key." : "Visitor: the same app as the owner's, filled with made-up sample data.";
    window.scrollTo({ top: 0, behavior: "instant" }); // a tab switch lands at the top at once: no smooth scroll left running into the reader's own scroll
    D.dispatchEvent(new CustomEvent("mgr-tab", { detail: t }));
  }
  // the Nearby row steps aside on a screen with nothing near it
  function segs() { var j = D.querySelector(".journey"); if (!j) return; j.classList.remove("le-one");
    var n = [].filter.call(j.querySelectorAll("a,button"), function (e) { return e.getClientRects().length > 0; }).length; j.classList.toggle("le-one", n < 1);
  }
  window.TAB = tab; LE.segs = segs;
  D.addEventListener("click", function (e) {
    var n = e.target.closest("a[data-nav]"); if (n) { e.preventDefault(); return tab(n.dataset.nav, true); }
    var a = e.target.closest("a[data-tab]"); if (a) { e.preventDefault(); tab(a.dataset.tab); } });
  addEventListener("hashchange", function () { if (mute || after) return; byHash = true; tab(location.hash.slice(1)); byHash = false; });
  // a link such as /#control names a screen, not a spot on the page: while the page loads the address carries no #, so the browser never jumps to the part with that id
  var boot = false, first = location.hash.slice(1) || kept(); if (first && D.readyState !== "complete") { boot = true; history.replaceState(history.state, "", location.pathname + location.search); }
  tab(first);
  // the address gets its #screen back once the page has loaded (see boot above)
  addEventListener("load", function () { setTimeout(function () { boot = false; var t = D.body.dataset.tab, h = t === "locked" ? curNav : t; if (h !== HOME && !location.hash) history.replaceState(history.state, "", location.pathname + location.search + "#" + h); }, 0); });
  // scripts that load later add to the section tabs (Codex) or hide one (Soul): recount once they have
  addEventListener("load", function () { segs(); setTimeout(segs, 300); });
  // Demo tour steps that drive the app list should land on the Apps tab.
  var wrap = function () { if (!window.MGR) return setTimeout(wrap, 50); ["reset", "filter", "openNotes"].forEach(function (k) { var f = MGR[k]; if (f && !f._t) { MGR[k] = function () { tab("apps"); return f.apply(this, arguments); }; MGR[k]._t = 1; } }); };
  wrap();
})();
