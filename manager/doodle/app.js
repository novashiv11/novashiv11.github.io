// app: the pen, the fingers, the buttons, sound and memory. No libraries; nothing leaves the device
(function (D) {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, TAU = D.TAU, KEY = "doodle-1";
  var page = $("page"), g = page.getContext("2d", { desynchronized: true }), still = document.createElement("canvas"), sg = still.getContext("2d"), wet = document.createElement("canvas"), wg = wet.getContext("2d"); // still = dry ink, wet = the line under the pen
  var COLOURS = [["Cream", "#F5F0E4"], ["Sun", "#FFD23F"], ["Orange", "#FF8A3D"], ["Coral", "#FF5D5D"], ["Pink", "#FF6FB5"], ["Violet", "#A98BFF"], ["Sky", "#54C1FF"], ["Leaf", "#5EE08A"]];
  var INKS = [["pen", "Pen"], ["glow", "Glow"], ["rainbow", "Rainbow"], ["chalk", "Chalk"]];
  var IDEAS = ["a grumpy cloud", "a cat made of circles", "a snail with a big house", "your breakfast, alive", "a shy ghost", "a fish that can walk", "the tallest dog", "a tired robot", "a happy sock", "a bird with a hat", "a potato king", "a worm on holiday", "a dragon as small as a bean", "a teapot with secrets", "a moon that fell down", "a very long horse", "a brave egg", "a monster who likes tea", "a bee in a hurry", "a cactus who wants a hug"];
  var undone = [], now = null, colour = COLOURS[1][1], ink = "pen", rub = false, mirror = false, sound = true, penSeen = false, grabbed = null, fresh = [], freshAt = 0, again = true, last = 0;
  D.strokes = [];
  var shown = function () { return D.strokes.filter(function (s) { return !s.gone; }); };
  D.shown = shown; D.redraw = redraw;
  function redraw() { sg.setTransform(D.dpr, 0, 0, D.dpr, 0, 0); sg.clearRect(0, 0, D.W, D.H); shown().forEach(function (s) { D.ink(sg, s, 0); }); again = true; }

  // ---- words, touch, sound
  var st = 0, ac = null;
  // the spoken line always sits under the title and its buttons, however many lines they take; in the pen school the style sheet places it at the bottom
  function under() { var b = $("lead").getBoundingClientRect().bottom; $("say").style.top = document.body.classList.contains("school") ? "" : Math.round(b + 10) + "px"; }
  if (window.ResizeObserver) new ResizeObserver(under).observe($("lead")); addEventListener("resize", under);
  D.say = function (t, ms) { $("say").textContent = t; under(); $("say").classList.add("on"); clearTimeout(st); st = setTimeout(function () { $("say").classList.remove("on"); }, ms || 3600); };
  D.buzz = function (n) { try { if (navigator.vibrate) navigator.vibrate(n); } catch (_) { } };
  D.ping = function (f, v, wait) {
    if (!sound || !ac) return; var o = ac.createOscillator(), a = ac.createGain(), t = ac.currentTime + (wait || 0); o.type = "triangle"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + .09);
    a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0008, t + .22); o.connect(a); a.connect(ac.destination); o.start(t); o.stop(t + .24);
  };
  // the sound of a pen on paper: soft noise, louder with speed, gone when the pen rests
  var paper = null, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function scratch(v) {
    if (!ac || !sound) { if (paper) paper.v.gain.value = 0; return; }
    if (!paper) { var b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), q = b.getChannelData(0), o = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(); for (var i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; o.buffer = b; o.loop = true; f.type = "bandpass"; f.Q.value = .8; a.gain.value = 0; o.connect(f); f.connect(a); a.connect(ac.destination); o.start(); paper = { f: f, v: a }; }
    paper.f.frequency.setTargetAtTime(ink === "chalk" ? 1500 : 2400 + v * 1600, ac.currentTime, .03); paper.v.gain.setTargetAtTime(Math.min(1, v) * (ink === "chalk" ? .05 : .022), ac.currentTime, .025);
  }
  // light that floats up out of the pen
  function speck(x, y, wide) { if (calm || D.bits.length > 150) return; D.bits.push({ x: x + (Math.random() - .5) * wide, y: y + (Math.random() - .5) * wide, vx: (Math.random() - .5) * 26, vy: -6 - Math.random() * 20, c: ink === "rainbow" ? "hsl(" + Math.floor(Math.random() * 360) + " 92% 70%)" : colour, l: .5 + Math.random() * .5, up: 1 }); }
  function openSound() { if (!ac && sound) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { ac = null; } }
  D.headline = function (label, text, hint) { if (label) $("label").textContent = label; if (text) $("idea").textContent = text; $("hint").textContent = hint || ""; $("hint").hidden = !hint; };

  // ---- hands: the pen draws, its button rubs out, fingers play with what is awake
  // everybody presses differently: his own firm press counts as firm, so soft and strong both show. Learned while he draws, kept on this device
  var firm = .6; try { firm = Math.max(.3, Math.min(1, +localStorage.getItem("doodle-hand") || .6)); } catch (_) { }
  function width(e) {
    var pen = e.pointerType === "pen", tilt = pen ? Math.max(Math.abs(e.tiltX || 0), Math.abs(e.tiltY || 0)) : 0, shade = tilt > 52 && ink === "pen";
    return { w: (ink === "chalk" ? 7 : ink === "glow" ? 3.4 : 4) * (.3 + 1.7 * Math.pow(pen ? Math.min(1, e.pressure / firm || .5) : .55, 1.5)) * (shade ? 4.5 : 1), shade: shade };
  }
  var held = false, rubbing = function (e) { return rub || e.pointerType === "pen" && (held || e.buttons & 38 || e.button === 5 || e.button === 2 || e.button === 1); }, hold = function (e) { try { page.setPointerCapture(e.pointerId); } catch (_) { } };
  function rubAt(x, y) {
    if (D.story.on) { D.story.undo(); return; }
    shown().forEach(function (s) { for (var i = 0; i < s.p.length; i += 4) if (Math.hypot(s.p[i] - x, s.p[i + 1] - y) < 16 + s.p[i + 2]) { s.gone = 1; undone.push(s); D.puff(x, y, s.c, 3); redraw(); D.buzz(6); break; } }); if (D.school.on) D.school.rubbed();
  }
  page.addEventListener("pointerdown", function (e) {
    e.preventDefault(); openSound(); D.show.hush(); var pen = e.pointerType === "pen"; if (pen) penSeen = true;
    if (D.school.on) D.school.feel(e); if (D.wait.hit(e.clientX, e.clientY)) return;
    if (D.story.on && !(e.pointerType === "touch" && D.hover && performance.now() - D.hover.t < 700) && D.story.tap(e.clientX, e.clientY)) return; // a door in the story; a resting palm opens none
    var c = D.awake && !pen && D.at(e.clientX, e.clientY);
    if (c) { grabbed = { c: c, id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, vy: 0, moved: 0 }; c.held = true; hold(e); return; }
    if (e.pointerType === "touch" && (penSeen || now) || e.pointerType === "mouse" && e.button > 0) return; // the palm rests, it does not draw
    hold(e); if (rubbing(e)) { now = { rub: 1, id: e.pointerId }; rubAt(e.clientX, e.clientY); return; }
    var w = width(e); now = { c: colour, k: ink, s: Math.floor(Math.random() * 900) + 1, p: [], id: e.pointerId, len: 0, at: performance.now(), done: 0 }; wg.setTransform(1, 0, 0, 1, 0, 0); wg.clearRect(0, 0, wet.width, wet.height); wg.setTransform(D.dpr, 0, 0, D.dpr, 0, 0); D.add(now, e.clientX, e.clientY, w.w, w.shade);
  });
  page.addEventListener("pointermove", function (e) {
    if (e.pointerType === "pen") penSeen = true; if (D.school.on) D.school.feel(e);
    if (e.pointerType !== "touch") D.hover = { x: e.clientX, y: e.clientY, w: width(e).w, on: e.buttons > 0, t: performance.now(), pen: e.pointerType === "pen" };
    if (grabbed && grabbed.id === e.pointerId) {
      var G = grabbed, dt = Math.max(8, e.timeStamp - G.t), dx = e.clientX - G.x, dy = e.clientY - G.y; G.c.x += dx; G.c.y += dy; G.vx = G.vx * .5 + dx / dt * 500; G.vy = G.vy * .5 + dy / dt * 500; G.moved += Math.hypot(dx, dy); G.x = e.clientX; G.y = e.clientY; G.t = e.timeStamp; return;
    }
    if (!now || now.id !== e.pointerId) return;
    if (now.rub || rubbing(e)) { if (!now.rub) finish(); now = { rub: 1, id: e.pointerId }; if (!D.story.on) rubAt(e.clientX, e.clientY); return; }
    var all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (!all.length) all = [e]; // every point the pen reported, not only one a frame
    var before = now.len; all.forEach(function (q) { if (pressed(q)) firm = q.pressure > firm ? firm + (q.pressure - firm) * .08 : Math.max(.3, firm - .00004); var w = width(q), n = now.p.length; if (D.add(now, q.clientX, q.clientY, w.w, w.shade)) now.len += Math.hypot(now.p[n] - now.p[n - 4], now.p[n + 1] - now.p[n - 3]); });
    var P = e.getPredictedEvents ? e.getPredictedEvents() : [], q = P[Math.min(1, P.length - 1)]; now.tips = [[e.clientX, e.clientY]]; // where the pen is, and where it will be when this frame shows
    if (q) { var dx = q.clientX - e.clientX, dy = q.clientY - e.clientY, far = Math.hypot(dx, dy), k = far > 18 ? 18 / far : 1; now.tips.push([e.clientX + dx * k, e.clientY + dy * k]); }
    var run = now.len - before, ms = Math.max(4, e.timeStamp - (now.t || e.timeStamp - 16)); now.t = e.timeStamp; scratch(run / ms * .7); if ((ink === "glow" || ink === "rainbow") && Math.random() < run / 26) speck(e.clientX, e.clientY, 10);
  });
  function pressed(q) { return q.pointerType === "pen" && q.pressure > .02; }
  function smooth(p) { for (var k = 0; k < 2; k++) for (var a = p[0], b = p[1], i = 4; i < p.length - 4; i += 4) { var x = p[i], y = p[i + 1]; p[i] = +((a + 2 * x + p[i + 4]) / 4).toFixed(1); p[i + 1] = +((b + 2 * y + p[i + 5]) / 4).toFixed(1); a = x; b = y; } }
  function finish() {
    var s = now; now = null; scratch(0); try { localStorage.setItem("doodle-hand", firm.toFixed(3)); } catch (_) { } if (!s || s.rub || !s.p.length) { keep(); return; }
    if (D.awake && s.len < 10) { if (s.dot) s.p[2] = s.dot; D.crumbs.push({ x: s.p[0], y: s.p[1], vy: 0, c: s.c }); D.ping(520, .05); return; } // a dot is food
    var gone = D.awake ? [] : D.scrub(s, shown());
    if (gone.length) { gone.forEach(function (o) { o.gone = 1; D.puff(o.p[0], o.p[1], o.c, 8); }); gone[0].also = gone; undone.push(gone[0]); redraw(); keep(); D.buzz(12); D.ping(260, .06); if (D.school.on) D.school.rubbed(); return; }
    smooth(s.p); D.lift(s);
    var L = [s]; if (mirror && !D.awake) { var m = { c: s.c, k: s.k, s: s.s, p: s.p.slice() }; for (var i = 0; i < m.p.length; i += 4) m.p[i] = +(D.W - m.p[i]).toFixed(1); L.push(m); s.pair = m; }
    L.forEach(function (q) { if (!D.story.on) D.strokes.push(q); if (D.awake) { fresh.push(q); freshAt = performance.now(); } else D.ink(sg, q, 0); });
    undone = []; keep(); if (D.school.on) { D.school.stroke(s); return; } if (D.strokes.length === 3 && !D.awake) D.say("Now tap Wake up");
  }
  function up(e) {
    if (grabbed && grabbed.id === e.pointerId) {
      var G = grabbed, c = G.c; c.held = false; grabbed = null;
      if (G.moved < 8) { c.vy = c.fly ? -120 : -430; c.vx += (Math.random() - .5) * 200; D.ping(c.note * 1.5, .09); D.buzz(10); } else { c.vx = Math.max(-900, Math.min(900, G.vx)); c.vy = Math.max(-1100, Math.min(700, G.vy)); }
    } else if (now && now.id === e.pointerId) finish();
  }
  page.addEventListener("pointerup", up); page.addEventListener("pointercancel", function (e) { if (now && now.id === e.pointerId) { now = null; scratch(0); } up(e); });
  page.addEventListener("pointerleave", function () { D.hover = null; again = true; }); page.addEventListener("contextmenu", function (e) { e.preventDefault(); if (now && !now.rub && penSeen && now.len < 12 && performance.now() - now.at < 350) { now = { rub: 1, id: now.id }; held = true; } }); // some tablets say the pen button this way
  addEventListener("pointerup", function () { held = false; });
  page.addEventListener("touchstart", function (e) { e.preventDefault(); }, { passive: false });

  // ---- asleep, awake, story
  function face(on) { document.body.classList.toggle("school", D.school.on); var b = $("wake"); b.setAttribute("aria-pressed", on); b.lastElementChild.textContent = D.story.on || D.school.on ? "Leave" : on ? "Sleep" : "Wake up"; $("story").hidden = D.story.on; $("story").textContent = D.school.on && !D.school.over() ? "Skip" : "Play a story"; $("learn").hidden = D.story.on || D.school.on; }
  function wake(on) {
    if (on && !shown().length) { D.say("Draw someone first"); return; }
    D.awake = on; D.crumbs = []; fresh = []; face(on);
    if (on) {
      D.crowd = D.groups(shown()).map(D.birth); D.crowd.forEach(function (c, i) { setTimeout(function () { D.ping(c.note, .12); D.puff(c.x, c.y, c.c, 8); }, i * 70); });
      D.say(penSeen ? "Hover the pen and they follow. Tap to drop food" : "Tap to drop food. Throw them around"); D.buzz([10, 30, 18]);
    } else { D.crowd.forEach(function (c) { c.back = 1; }); setTimeout(function () { if (!D.awake) { D.crowd = []; redraw(); } }, 520); }
  }
  function leave() { D.story.leave(); fresh = []; now = null; face(false); dare(); redraw(); }
  $("wake").onclick = function () { openSound(); if (D.story.on) leave(); else if (D.school.on) { D.school.leave(); undone = []; face(false); dare(); } else wake(!D.awake); };
  $("learn").onclick = function () { openSound(); if (D.awake) wake(false); D.crowd = []; undone = []; now = null; mirror = false; $("mirror").setAttribute("aria-pressed", false); D.school.start(); face(true); };
  $("story").onclick = function () { openSound(); if (D.school.on) { if (!D.school.over()) { D.school.skip(); face(true); return; } D.school.leave(); } fresh = []; now = null; D.story.start(); face(true); };

  // ---- one frame
  function frame(ms) {
    requestAnimationFrame(frame); var dt = Math.min(.04, (ms - last) / 1000 || 0), t = ms / 1000, H = D.hover, S = D.story; last = ms;
    if (D.awake && fresh.length && !now && ms - freshAt > (H && ms - H.t < 500 && ms - freshAt < 2600 ? 2600 : 1100)) { var L = fresh; fresh = []; if (S.on) S.give(L); else D.groups(L).map(D.birth).forEach(function (c) { D.crowd.push(c); D.ping(c.note, .12); D.puff(c.x, c.y, c.c, 8); }); }
    var busy = D.awake || D.crowd.length || D.bits.length || D.school.on || now || H || D.wait.due(); if (!busy && !again) return; again = !!busy; // a still page costs no battery
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, page.width, page.height); g.setTransform(D.dpr, 0, 0, D.dpr, 0, 0); if (D.school.on) D.school.paint(g, t, dt); // the guide lies under his ink
    if (!D.awake && !D.crowd.length) g.drawImage(still, 0, 0, D.W, D.H);
    if (D.school.on && D.school.over() && $("story").textContent === "Skip") face(true);
    if (S.on) { S.step(dt); S.behind(g, t, dt); }
    if (mirror && !D.awake) { g.strokeStyle = "#3A4260"; g.lineWidth = 2; g.setLineDash([3, 12]); g.lineCap = "round"; g.beginPath(); g.moveTo(D.W / 2, 84); g.lineTo(D.W / 2, D.floor()); g.stroke(); g.setLineDash([]); }
    D.crowd.forEach(function (c) { D.live(c, dt); D.paint(g, c, t); });
    D.crumbs = D.crumbs.filter(function (m) { m.vy += 900 * dt; m.y += m.vy * dt; var f = D.floor() - 5; if (m.y > f) { m.y = f; m.vy *= -.35; } g.fillStyle = m.c; g.beginPath(); g.arc(m.x, m.y, 6, 0, TAU); g.fill(); return !m.eaten; });
    if (H && !now && !rub && H.pen && ms - H.t < 90 && Math.random() < dt * 14) speck(H.x, H.y, 16); // the pen over the paper: a little light follows it
    D.bits = D.bits.filter(function (b) { b.l -= dt * (b.up ? .55 : 1.8); b.vy += (b.up ? -14 : 300) * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.l <= 0) return false; g.globalAlpha = b.l; g.fillStyle = b.c; var z = 3.4 * b.l + .6; g.beginPath(); if (b.shape === "hearts") { z *= 1.8; g.moveTo(b.x, b.y + z); g.bezierCurveTo(b.x - z * 1.6, b.y - z * .2, b.x - z * .7, b.y - z * 1.3, b.x, b.y - z * .4); g.bezierCurveTo(b.x + z * .7, b.y - z * 1.3, b.x + z * 1.6, b.y - z * .2, b.x, b.y + z); } else g.arc(b.x, b.y, b.shape ? z * 1.6 : z, 0, TAU); g.fill(); g.globalAlpha = 1; return true; });
    D.wait.step(dt); var n = now && now.p && now.p.length, tip = n ? { x: now.p[n - 4], y: now.p[n - 3] } : H; if (S.on) S.before(g, t, tip, dt); D.wait.paint(g, t);
    fresh.forEach(function (s) { D.ink(g, s, 0); });
    if (n) { // only the new pieces are painted, so a long line is as quick as a short one
      for (var i = now.done + 1; i < n / 4; i++) D.dab(wg, now, i, 0); now.done = Math.max(0, n / 4 - 1); if (now.t && performance.now() - now.at > 90 && ms - (H ? H.t : 0) > 90) scratch(0);
      var line = function () { if (n <= 4) { g.fillStyle = now.c; g.beginPath(); g.arc(now.p[0], now.p[1], Math.max(1.2, now.dot * .62), 0, TAU); g.fill(); } g.drawImage(wet, 0, 0, D.W, D.H); D.tail(g, now); };
      line(); if (mirror && !D.awake) { g.save(); g.translate(D.W, 0); g.scale(-1, 1); line(); g.restore(); }
    }
    if (H) {
      g.strokeStyle = rub ? "#F5F0E4" : colour; g.lineWidth = 2; g.beginPath(); g.arc(H.x, H.y, rub ? 18 : Math.max(3, H.w * .7), 0, TAU); g.stroke();
      if (D.awake) { var r = $("wake").getBoundingClientRect(), a = Math.atan2(H.y - r.top - 30, H.x - r.left - r.width / 2); [["p1", 17], ["p2", 43]].forEach(function (q) { $(q[0]).setAttribute("cx", q[1] + Math.cos(a) * 5); $(q[0]).setAttribute("cy", 15 + Math.sin(a) * 5); }); }
    }
  }

  // ---- memory
  function keep() { if (D.story.on || D.school.on) return; try { localStorage.setItem(KEY, JSON.stringify(shown().map(function (s) { return { c: s.c, k: s.k, s: s.s, p: s.p }; }))); } catch (_) { D.say("This page is too full to remember. Save the picture"); } }
  function load() { try { var d = JSON.parse(localStorage.getItem(KEY) || "[]"); D.strokes = d.filter(function (s) { return s && Array.isArray(s.p) && s.p.length >= 4 && s.p.every(isFinite) && /^#[0-9A-F]{6}$/i.test(s.c); }); } catch (_) { D.strokes = []; } }
  function undo() {
    if (D.story.on) { if (fresh.length) fresh.pop(); else D.story.undo(); return; } if (D.awake) { wake(false); return; }
    var u = undone.pop(); if (u) (u.also || [u]).forEach(function (s) { delete s.gone; }); else { var s = D.strokes.pop(), p = D.strokes[D.strokes.length - 1]; if (p && s && p.pair === s) D.strokes.pop(); if (!s) D.say("Nothing to undo"); }
    redraw(); keep();
  }
  function picture() {
    var c = document.createElement("canvas"), x = c.getContext("2d"); c.width = page.width; c.height = page.height; x.fillStyle = "#0B0E1A"; x.fillRect(0, 0, c.width, c.height); x.drawImage(D.awake ? page : still, 0, 0);
    c.toBlob(function (b) {
      if (!b) return; var f = new File([b], "doodle.png", { type: "image/png" });
      var file = function () { if (D.show.downloads) { D.show.downloads.save({ filename: "doodle.png", data: b }).then(function () { D.say("Picture saved"); }, function () { D.say("Not saved"); }); return; } var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "doodle.png"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); D.say("Picture saved"); };
      if (!D.show.downloads && navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).catch(function (e) { if (e.name !== "AbortError") file(); }); else file();
    });
  }

  // ---- buttons
  var NS = "http://www.w3.org/2000/svg", press = function (box, on) { [].forEach.call(box.children, function (b) { b.setAttribute("aria-pressed", b === on); }); };
  function art(parts) { var s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 48 112"); s.setAttribute("aria-hidden", "true"); parts.forEach(function (q) { var e = document.createElementNS(NS, "path"); e.setAttribute("d", q[0]); e.setAttribute("fill", q[1]); s.append(e); }); return s; }
  function samples() { [].forEach.call($("inks").children, function (b, i) { var x = b.firstChild.getContext("2d"), s = { c: colour, k: INKS[i][0], s: 5, p: [] }; x.setTransform(2, 0, 0, 2, 0, 0); x.clearRect(0, 0, 44, 44); for (var k = 0; k < 26; k++) s.p.push(8 + k * 1.1, 22 + Math.sin(k * .5) * 9, i === 3 ? 7 : 4, 0); D.ink(x, s, 0); }); }
  COLOURS.concat([["Eraser", ""]]).forEach(function (q, i) {
    var b = document.createElement("button"); b.setAttribute("aria-label", q[0]); b.setAttribute("aria-pressed", q[1] === colour);
    b.append(q[1] ? art([["M24 4C22 4 20.5 6 20 9L12 34H36L28 9C27.5 6 26 4 24 4Z M8 34H40V170H8Z", q[1]], ["M8 44H40V50H8Z M8 60H40V63H8Z", "#0B0E1A55"]]) : art([["M9 20Q9 10 18 10H30Q39 10 39 20V56H9Z", "#F2A7B8"], ["M7 52H41V170H7Z", "#DCE3F2"], ["M7 62H41V67H7Z", "#54C1FF"]]));
    b.onclick = function () { openSound(); rub = !q[1]; if (q[1]) colour = q[1]; press($("cup"), b); samples(); D.ping(300 + i * 34, .05); }; $("cup").append(b);
  });
  INKS.forEach(function (q) {
    var b = document.createElement("button"), c = document.createElement("canvas"); b.setAttribute("aria-label", q[1]); b.setAttribute("aria-pressed", q[0] === ink); c.width = c.height = 88; b.append(c);
    b.onclick = function () { ink = q[0]; if (rub) { rub = false; press($("cup"), $("cup").children[COLOURS.findIndex(function (z) { return z[1] === colour; })]); } press($("inks"), b); if (!D.story.on) D.say(q[1]); }; $("inks").append(b);
  });
  var idea = Math.floor(Math.random() * IDEAS.length), dare = function () { idea = (idea + 1) % IDEAS.length; D.headline("Draw", IDEAS[idea], ""); };
  $("dare").onclick = function () { if (D.story.on) D.story.hint(); else if (D.school.on) D.school.again(); else dare(); }; $("undo").onclick = undo; $("save").onclick = picture;
  $("mirror").onclick = function () { mirror = !mirror; this.setAttribute("aria-pressed", mirror); again = true; D.say(mirror ? "Both sides draw together" : "Mirror off"); };
  $("sound").onclick = function () { sound = !sound; this.setAttribute("aria-pressed", sound); openSound(); D.say(sound ? "Sound on" : "Sound off"); };
  $("clear").onclick = function () {
    if (D.story.on) { D.story.start(); fresh = []; return; } if (D.school.on) { D.school.again(); return; } var L = shown(); if (D.awake) wake(false); dare(); if (!L.length) return;
    L.forEach(function (s) { s.gone = 1; }); L[0].also = L; undone.push(L[0]); D.crowd = []; redraw(); keep(); D.say("New page. Undo brings the old one back");
  };
  var inApp = false; try { inApp = window.parent !== window && !!parent.LE; } catch (_) { }
  if (inApp) { D.show.inApp(); $("home").hidden = false; $("home").onclick = function () { parent.postMessage({ doodle: "close" }, location.origin); }; }
  addEventListener("keydown", function (e) { if ((e.ctrlKey || e.metaKey) && e.key === "z") { e.preventDefault(); undo(); } });
  function size() { D.dpr = Math.min(2, devicePixelRatio || 1); D.W = innerWidth; D.H = innerHeight; [page, still, wet].forEach(function (c) { c.width = Math.round(D.W * D.dpr); c.height = Math.round(D.H * D.dpr); }); if (now) now.done = 0; redraw(); D.story.resize(); D.school.resize(); }
  addEventListener("resize", size); load(); size(); samples(); dare(); if (!D.strokes.length) D.say("Draw it high and it flies. Draw it low and it walks"); requestAnimationFrame(frame);
})(window.DD);
