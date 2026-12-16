// Name picker: tap to learn the meaning, hear it, preview it, star favourites.
// Stars live on this device only (localStorage "mgr-name-stars"). Nothing is sent anywhere.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var K = "mgr-name-stars", data, flt = "all", open = null;
  var stars = []; try { stars = JSON.parse(localStorage.getItem(K)) || []; } catch (e) {}
  function save() { try { localStorage.setItem(K, JSON.stringify(stars)); } catch (e) {} $("cnt").textContent = stars.length + " starred"; }
  function render() {
    $("list").innerHTML = data.names.filter(function (x) { return flt === "all" || stars.indexOf(x.n) > -1; }).map(function (x) {
      var on = open === x.n, st = stars.indexOf(x.n) > -1;
      return '<article class="nm' + (on ? " on" : "") + '" data-n="' + esc(x.n) + '"><button aria-expanded="' + on + '"><h2>' + (st ? "★ " : "") + esc(x.n) + "<span>" + esc(x.dev) + '</span></h2><span class="tg">' + esc(x.tag) + '</span></button><div class="more">' +
        "<p><b>Means:</b> " + esc(x.m) + "</p><p><b>Why it fits:</b> " + esc(x.fit) + "</p><p><b>Say it:</b> " + esc(x.say) + "</p>" +
        '<div class="act"><button data-say>🔊 Hear it</button><button class="star" data-star aria-pressed="' + st + '">' + (st ? "★ Starred" : "☆ Star") + "</button></div></div></article>";
    }).join("") || '<p class="mut">No stars yet. Tap a name, then ☆ Star.</p>';
  }
  function preview(x) { $("pv").textContent = x ? x.n : "App Manager"; $("pt").textContent = x ? x.dev + " · " + x.tag : "Tap a name to try it here"; }
  function speak(x) {
    if (!window.speechSynthesis) return;
    var u = new SpeechSynthesisUtterance(x.dev); u.lang = "hi-IN"; u.rate = .8;
    var v = speechSynthesis.getVoices().filter(function (v) { return /^hi/i.test(v.lang); })[0]; if (v) u.voice = v; else u.text = x.n;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
  document.addEventListener("click", function (e) {
    var f = e.target.closest("[data-f]"); if (f) { flt = f.dataset.f; document.querySelectorAll("[data-f]").forEach(function (b) { b.setAttribute("aria-pressed", b === f); }); return render(); }
    if (e.target.id === "copy") {
      var t = stars.length ? "Hub name pick: " + stars.join(", ") : "Hub name: none starred yet";
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { e.target.textContent = "Copied ✓"; }, function () { prompt("Copy this:", t); });
      return setTimeout(function () { e.target.textContent = "Copy my pick"; }, 1800);
    }
    var card = e.target.closest(".nm"); if (!card) return;
    var x = data.names.filter(function (n) { return n.n === card.dataset.n; })[0];
    if (e.target.closest("[data-say]")) return speak(x);
    if (e.target.closest("[data-star]")) { var i = stars.indexOf(x.n); i > -1 ? stars.splice(i, 1) : stars.push(x.n); save(); return render(); }
    open = open === x.n ? null : x.n; preview(open && x); render();
  });
  fetch("names.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (j) { data = j; $("intro").textContent = j.intro; save(); render(); });
})();
