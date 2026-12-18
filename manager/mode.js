// Owner vs visitor, obvious everywhere: a strip under the header, owner accent, 🔒 on owner-only spots.
(function () {
  var css = document.createElement("style");
  css.textContent = ".mode{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:8px 0;padding:6px 12px;border-radius:99px;font:600 13px/1.3 system-ui,sans-serif;border:1px dashed var(--line);color:var(--mut)}" +
    ".mode button{font:inherit;border:0;border-radius:99px;padding:6px 10px;cursor:pointer;background:var(--hot);color:#fff}" +
    "html.owner .mode{border:1px solid #2ea043;color:#2ea043;background:color-mix(in srgb,#2ea043 10%,transparent)}html.owner header h1{text-shadow:0 0 18px color-mix(in srgb,#2ea043 45%,transparent)}" +
    "@keyframes og{0%{box-shadow:0 0 0 0 #ffd84d}50%{box-shadow:0 0 0 4px #ffd84d88}100%{box-shadow:0 0 0 0 #ffd84d00}}@keyframes unl{0%{transform:scale(.6) rotate(-20deg);opacity:0}40%{transform:scale(1.3);opacity:1}100%{transform:scale(1);opacity:0}}" +
    "html.owner #tijori-card,html.owner .journey a[data-tab=control],html.owner .journey a[data-tab=ideas],html.owner .engine [data-stage=idea]{outline:2px solid #ffd84d;outline-offset:2px;animation:og 2.4s ease-in-out 3}" +
    "html.owner .journey a[data-tab=control]::after,html.owner .journey a[data-tab=ideas]::after{content:\" ✨\"}" +
    "html:not(.owner) #tijori-card{filter:grayscale(.6);opacity:.85}.unl{position:fixed;left:50%;top:40%;font-size:90px;z-index:2147483000;pointer-events:none;animation:unl 1.4s ease forwards;margin-left:-45px}" +
    "html:not(.owner) .engine [data-stage=idea]::after{content:'🔒';font-size:11px;margin-left:2px}";
  document.head.appendChild(css);
  var head = document.querySelector("header"); if (!head) return;
  var m = document.createElement("div"); m.className = "mode"; m.setAttribute("role", "status");
  (document.querySelector(".engine") || head).after(m);
  function draw() {
    var own = document.documentElement.classList.contains("owner"), demo = window.DEMO && window.DEMO.on;
    m.innerHTML = own ? "<span>🔓 Owner mode · your real data</span>" :
      "<span>👀 " + (demo ? "Demo · sample data" : "Visitor view · public showcase") + "</span><button type=\"button\">🔑 Owner</button>";
    var b = m.querySelector("button"); if (b) b.onclick = function () { var o = document.getElementById("own"); if (o) o.click(); };
  }
  var was = document.documentElement.classList.contains("owner");
  function pop() { var now = document.documentElement.classList.contains("owner"); if (now && !was) { var u = document.createElement("div"); u.className = "unl"; u.textContent = "🔓"; document.body.appendChild(u); setTimeout(function () { u.remove(); }, 1500); } was = now; }
  draw(); new MutationObserver(function () { draw(); pop(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
})();
