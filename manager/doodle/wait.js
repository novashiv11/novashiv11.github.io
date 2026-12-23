// wait: Claude's job is a crate on a balloon. It sinks as the work gets on, lands when the work is really finished, and opens on a tap.
// ShivOps tells it with DD.wait.set({ task, pct, eta, old, done }), or { task, from, until, done, open }, or a same-origin message { doodle: "job", ... }. No news = no crate.
(function (D) {
  "use strict";
  var job = null, y = -80, vy = 0, down = false, shook = 0, seen = "", R = 27;
  var x = function () { return D.W - (D.W <= 760 ? 46 : 78); }, top = function () { return D.H <= 480 ? 172 : D.W <= 760 ? 250 : 170; }, rest = function () { return D.floor() - R; };
  var part = function () { if (!job) return 0; if (job.done) return 1; if (isFinite(job.pct)) return Math.max(0, Math.min(.99, job.pct / 100)); var a = +new Date(job.from), b = +new Date(job.until); return b > a ? Math.max(0, Math.min(.92, (Date.now() - a) / (b - a))) : 0; }; // never lands on a guess, only on "done"
  var left = function () { if (!job.done && job.old) return "no news for " + job.old + " min"; if (!job.done && job.eta) return "ready " + (/^\d/.test(job.eta) ? "in " : "") + job.eta; var m = Math.round((new Date(job.until) - Date.now()) / 60000); return job.done ? "ready" : m > 1 ? "about " + m + " min" : m >= 0 ? "nearly there" : "taking longer"; };

  D.wait = {
    set: function (j) {
      if (!j || !j.task) { job = null; return; } if (!job || job.task !== j.task) { y = -80; down = false; vy = 0; }
      job = { task: String(j.task).slice(0, 60), from: j.from, until: j.until, done: !!j.done, open: j.open, sample: !!j.sample, pct: j.pct === undefined || j.pct === null ? NaN : +j.pct, eta: String(j.eta || "").slice(0, 24), old: +j.old || 0 }; D.wait.stir = true;
    },
    job: function () { return job; }, down: function () { return down; }, stir: false,
    due: function () { var k = job ? job.task + left() + Math.round(part() * 60) : "", d = k !== seen; seen = k; if (d) D.wait.stir = true; return D.wait.stir; }, // redraw a still page only when this changed
    step: function (dt) {
      if (!job || down) return; var goal = top() + Math.max(0, rest() - 70 - top()) * part();
      if (!job.done) { y += (goal - y) * Math.min(1, dt * 1.6); if (Math.abs(goal - y) < .5) D.wait.stir = false; return; }
      vy += 900 * dt; y += vy * dt; if (y >= rest()) { y = rest(); if (vy > 160) { vy *= -.34; D.ping(150, .14); D.puff(x(), D.floor(), "#5CB8FF", 10); D.buzz(30); } else { down = true; D.wait.stir = false; [523, 659, 784].forEach(function (f, i) { D.ping(f, .12, i * .12); }); D.say("Ready: " + job.task + ". Tap the crate"); D.crowd.forEach(function (c) { if (!c.hero && !c.fixed && !c.fly) c.vy = -420; }); } }
    },
    hit: function (X, Y) {
      if (!job || Math.abs(X - x()) > 44 || Y < y - 110 || Y > y + 44) return false; D.ping(420, .08); shook = 1; D.wait.stir = true;
      if (!down) { D.say("Claude is on: " + job.task + ". " + left().replace(/^./, function (c) { return c.toUpperCase(); })); return true; }
      D.puff(x(), y, "#FFD23F", 40); D.puff(x(), y, "#FF6FB5", 30); D.buzz([20, 40, 20]); var o = job.open; if (window.parent !== window) parent.postMessage({ doodle: "open" }, location.origin); D.say("Delivered: " + job.task); job = null; if (typeof o === "function") setTimeout(o, 700); return true;
    },
    paint: function (g, t) {
      if (!job) return; shook *= .9; var X = x() + (down ? 0 : Math.sin(t * 1.1) * 5) + Math.sin(t * 60) * 5 * shook, a = job.done ? "#FF4FA3" : "#5CB8FF"; g.save(); g.translate(X, y); g.lineCap = g.lineJoin = "round"; g.lineWidth = 2.5;
      if (!job.done) { g.strokeStyle = "#A3A9BE"; g.beginPath(); g.moveTo(-15, -R); g.lineTo(-10, -58); g.moveTo(15, -R); g.lineTo(10, -58); g.stroke(); g.fillStyle = "#FF6FB5"; g.beginPath(); g.ellipse(0, -82, 25, 29, 0, 0, D.TAU); g.fill(); g.fillStyle = "#FFFFFF55"; g.beginPath(); g.ellipse(-9, -92, 5, 9, .5, 0, D.TAU); g.fill(); }
      g.fillStyle = "#141828"; g.strokeStyle = a; g.beginPath(); g.roundRect(-R, -R, R * 2, R * 2, 7); g.fill(); g.stroke(); g.save(); g.beginPath(); g.roundRect(-R, -R, R * 2, R * 2, 7); g.clip(); g.globalAlpha = .4; g.fillStyle = a; g.fillRect(-R, R - R * 2 * part(), R * 2, R * 2); g.restore();
      g.fillStyle = "#F5F0E4"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = '700 15px "Trebuchet MS","Segoe UI",Roboto,sans-serif'; g.fillText(job.done ? "Open" : Math.round(part() * 100) + "%", 0, 1); g.restore();
    }
  };
  addEventListener("message", function (e) { if (e.origin === location.origin && e.data && e.data.doodle === "job") D.wait.set(e.data); });
})(window.DD);
