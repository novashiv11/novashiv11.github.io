/* Linework boot: loads the data, builds reading mode + the world, switches modes, sound and controls. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var body = document.body, readEl = $("read"), signEl = $("sign"), where = $("where"), readBtn = $("readBtn"), soundBtn = $("soundBtn");
  var G = window.PRO_GAME, R = window.PRO_READ, started = false, reading = false;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function getJSON(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }).catch(function () { return null; }); }

  // ---------- sound: off by default, tiny generated blips (no files) ----------
  var ac = null, soundOn = false, TONES = { jump: [520, .06], land: [140, .05], lever: [220, .14], switch: [660, .08], gate: [180, .35], lamp: [880, .5], level: [392, .18] };
  window.PRO_SFX = function (k) {
    if (!soundOn || !ac || !TONES[k]) return;
    var o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime, d = TONES[k][1];
    o.type = k === "gate" || k === "lever" ? "square" : "triangle"; o.frequency.setValueAtTime(TONES[k][0], n);
    if (k === "lamp" || k === "level") o.frequency.exponentialRampToValueAtTime(TONES[k][0] * 1.5, n + d);
    g.gain.setValueAtTime(.06, n); g.gain.exponentialRampToValueAtTime(.0001, n + d);
    o.connect(g).connect(ac.destination); o.start(n); o.stop(n + d + .02);
  };
  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    if (soundOn && !ac) { var A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A(); }
    if (ac && ac.state === "suspended") ac.resume();
    soundBtn.setAttribute("aria-pressed", String(soundOn)); soundBtn.textContent = soundOn ? "Sound on" : "Sound off";
    soundBtn.title = soundOn ? "Sound is on. Tap to mute." : "Sound is off. Tap to turn on small sound effects.";
  });

  // ---------- modes ----------
  function setMode(read, fromUser) {
    reading = read; body.classList.toggle("reading", read); readEl.hidden = !read;
    readBtn.setAttribute("aria-pressed", String(read)); readBtn.textContent = read ? "Back to the world" : "Reading mode";
    readBtn.title = read ? "Walk through the world again." : "Show everything as a clean page you can read, with no game.";
    if (fromUser) store("pro-mode", read ? "read" : "play");
    if (read) { G.stop(); where.textContent = "Reading mode · CV, Projects, Ideas, Mind"; if (fromUser) readEl.focus(); }
    else if (started) { G.start(); where.textContent = levelLine; }
  }
  readBtn.addEventListener("click", function () { setMode(!reading, true); });
  $("skipLink").addEventListener("click", function (e) { e.preventDefault(); setMode(true, true); });
  addEventListener("keydown", function (e) {
    if ((e.key === "r" || e.key === "R") && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) setMode(!reading, true);
  });

  // ---------- on-screen pad ----------
  Array.prototype.forEach.call(document.querySelectorAll("#pad button"), function (b) {
    var k = b.getAttribute("data-k");
    function on(e) { e.preventDefault(); b.classList.add("on"); G.press(k, true); }
    function off() { b.classList.remove("on"); G.press(k, false); }
    b.addEventListener("pointerdown", on); b.addEventListener("pointerup", off); b.addEventListener("pointercancel", off); b.addEventListener("pointerleave", off);
    b.addEventListener("click", function (e) { if (e.detail === 0) { G.press(k, true); setTimeout(function () { G.press(k, false); }, 180); } }); // keyboard on the button
    b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  });

  // ---------- boot ----------
  var levelLine = "";
  Promise.all([getJSON("cv.json"), getJSON("projects.json"), getJSON("mind.json"), getJSON("../manager/plan.json")]).then(function (r) {
    var D = { cv: r[0] || {}, projects: r[1] || { list: [] }, mind: r[2] || {}, plan: r[3] };
    R.build(D, readEl);
    G.init($("cv"), window.PRO_WORLD.build(D), {
      onLevel: function (l, i, n) { levelLine = "Level " + (i + 1) + " of " + n + " · " + l.name + " · " + l.section; if (!reading) where.textContent = levelLine; },
      onCard: function (c) { signEl.textContent = ""; if (!c) { signEl.hidden = true; return; } signEl.appendChild(R.card(c)); signEl.hidden = false; }
    });
    started = true;
    var q = new URLSearchParams(location.search), saved = store("pro-mode");
    var read = q.has("read") ? true : q.has("play") ? false : saved ? saved === "read" : reduce;
    setMode(read, false);
    body.dataset.ready = "1";
  });

  if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
