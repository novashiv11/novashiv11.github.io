// Themes (C230). One app, one set of screens; a theme only says how it looks. To add one: a line here and a file in themes/. Nothing else changes.
// css = the file with its colours and shapes, laid over the shared style (every rule starts with [data-look=<file>]); looks may share one: glass is dark glass over a moving scene.
// js = what moves behind the screens, if anything does (themes/<id>.js; js: "stage" = drawn on the shared stage.js): it hands itself over with LETHEME.scene(id, { on, state }). glass = its own tint for the cards (card, raised, edge, bar, ground), if it wants one. pic + dot = the little picture he picks it by and its five colours.
(function () {
  var W = window, D = document, root = D.documentElement, KEY = "mgr-theme", V = (D.querySelector("script[src*='theme.js']").src.match(/\?.*$/) || [""])[0];
  var LIST = [
    { id: "space", pic: "light", name: "Space", say: "Shapes of light in the dark", css: "glass", js: 1, ground: "#07080D", dot: ["#FF6BB3", "#5CB8FF", "#FFB45C", "#45E0B8", "#A98FFF"] },
    { id: "night", pic: "city", name: "Night city", say: "Towers with their lights on", css: "glass", js: "stage", ground: "#070A14", dot: ["#FF7DBB", "#62BDFF", "#FFC06A", "#4FE0B8", "#B49BFF"] },
    { id: "shelf", pic: "books", name: "Library", say: "Old books in lamp light", css: "glass", js: "stage", ground: "#0B0806", glass: ["rgba(27,19,14,.8)", "rgba(52,38,28,.88)", "rgba(255,214,160,.16)", "rgba(30,21,15,.95)", "#0B0806"], dot: ["#F08AA0", "#7AB6E8", "#F0B868", "#74D0A4", "#BCA0F0"] },
    { id: "blocks", name: "Blocks", say: "Five solid colours", ground: "#0B0D12", dot: ["#FF6BAE", "#57B2FF", "#FFC23D", "#45DB90", "#AD90FF"] }
  ];
  var by = function (id) { return LIST.filter(function (t) { return t.id === id; })[0]; }, now = "", done = {}, scenes = {};
  function kept() { try { return by(localStorage.getItem(KEY)) || LIST[0]; } catch (e) { return LIST[0]; } }
  // a theme's file is fetched quietly first and only used once it is here: one that never comes must not count as "the app did not load" (index.html)
  function get(f, as, yes, no) { var l = D.createElement("link"); l.rel = "preload"; l.as = as; l.href = f; l.onload = function () { l.onload = l.onerror = null; l.remove(); yes(); }; l.onerror = function () { l.remove(); no(); }; D.head.append(l); }
  function run(f, then, no) { get(f + ".js" + V, "script", function () { var s = D.createElement("script"); s.src = f + ".js" + V; s.onload = then; D.body.append(s); }, no); }
  function put(t) { // the look of the page changes in one step: first its file, then the name on <html>
    now = t.id; root.dataset.theme = t.id; ["--one-card", "--one-up", "--one-line", "--one-bar", "--bg"].forEach(function (n, i) { if (t.glass) root.style.setProperty(n, t.glass[i]); else root.style.removeProperty(n); }); var f = "themes/" + t.id, c = t.css, wear = function (n) { root.dataset.look = n; root.classList.remove("th-wait"); };
    if (!c || done[c] === 2) wear(c || "plain"); else { root.dataset.look = c; root.classList.add("th-wait"); setTimeout(function () { root.classList.remove("th-wait"); }, 1500);
      if (!done[c]) { done[c] = 1; get("themes/" + c + ".css" + V, "style", function () { var l = D.createElement("link"); l.rel = "stylesheet"; l.href = "themes/" + c + ".css" + V; l.onload = function () { done[c] = 2; root.classList.remove("th-wait"); }; D.head.append(l); }, function () { delete done[c]; if (root.dataset.look === c) wear("plain"); }); } } // no file: the plain shared look, never a half-dressed page
    Object.keys(scenes).forEach(function (k) { if (k !== t.id) scenes[k].on(false); }); W.LESCENE = scenes[t.id] || null;
    if (scenes[t.id]) scenes[t.id].on(true); else if (t.js && !done[f]) { done[f] = 1; var bad = function () { delete done[f]; root.classList.add("th-dim"); }, own = function () { run(f, function () {}, bad); }; if (t.js === "stage" && !W.LETHEME.stage) run("themes/stage", own, bad); else own(); }
    var m = D.querySelector("meta[name=theme-color]"); if (m) m.content = t.ground; [].forEach.call(D.querySelectorAll("[data-theme-pick]"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.themePick === t.id)); }); }
  function set(id) { var t = by(id); if (!t || id === now) return; try { localStorage.setItem(KEY, id); } catch (e) {} put(t); D.dispatchEvent(new CustomEvent("mgr-theme", { detail: id })); }
  // the picker: one card for each theme, on You
  function picker() { var s = D.createElement("section"), h = D.createElement("h3"), r = D.createElement("div"); s.className = "th"; s.dataset.testid = "themes"; h.textContent = "Theme"; r.className = "th-row"; s.append(h, r);
    LIST.forEach(function (t) { var b = D.createElement("button"), p = D.createElement("i"), n = D.createElement("b"), w = D.createElement("small"); b.type = "button"; b.className = "th-c"; b.dataset.themePick = t.id; b.setAttribute("aria-pressed", String(t.id === now)); p.setAttribute("aria-hidden", "true"); p.style.background = t.ground; t.dot.forEach(function (c) { var d = D.createElement("u"); d.style.setProperty("--d", c); p.append(d); }); p.dataset.kind = t.pic || "flat";
      n.textContent = t.name; w.textContent = t.say; b.append(p, n, w); b.onclick = function () { set(t.id); }; r.append(b); }); return s; }
  // a theme's own script calls this once it is ready; it may have been switched away from in the meantime
  function scene(id, s) { scenes[id] = s; if (id === now) W.LESCENE = s; else s.on(false); }
  W.LETHEME = { scene: scene, list: LIST, set: set, now: function () { return now; }, picker: picker };
  put(kept());
})();
