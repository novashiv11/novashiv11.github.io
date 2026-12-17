// Ideas tab: jot thoughts any time. Saved on this device; "Send" opens a prefilled issue in your
// private repo novashiv11/inbox so Claude reviews it on the daily check. No token, nothing stored online by this page.
(function () {
  var root = document.querySelector("[data-ideas]"); if (!root) return;
  var K = "mgr-ideas", L = []; try { L = JSON.parse(localStorage.getItem(K)) || []; } catch (e) {}
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function save() { try { localStorage.setItem(K, JSON.stringify(L)); } catch (e) {} }
  function url(t) { return "https://github.com/novashiv11/inbox/issues/new?labels=idea&title=" + encodeURIComponent(t.split("\n")[0].slice(0, 70)) + "&body=" + encodeURIComponent(t + "\n\n(from App Manager, " + new Date().toISOString().slice(0, 10) + ")"); }
  function render() {
    root.innerHTML = '<h2>💭 Ideas</h2><p class="psub">Type anything, like a chat. Claude reviews sent ideas every evening.</p>' +
      '<textarea id="idea" rows="3" placeholder="An idea, a gripe, a question…" style="width:100%;border-radius:12px;padding:10px;font:inherit;border:1.5px solid var(--line);background:var(--bg);color:var(--ink)"></textarea>' +
      '<div class="row" style="margin:8px 0 14px"><button class="btn" id="isave" style="background:var(--hot);color:#fff;border-color:var(--hot)">Save + send ↗</button><button class="btn" id="icopy">Copy all</button></div>' +
      '<ol style="list-style:none;padding:0;margin:0;display:grid;gap:8px">' + L.map(function (x, i) { return '<li style="background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:10px 12px"><small style="color:var(--mut)">' + esc(x.d) + (x.sent ? " · sent ✓" : " · not sent") + "</small><div>" + esc(x.t) + '</div><div class="row" style="margin-top:6px"><a class="btn" style="min-height:34px" href="' + url(x.t) + '" target="_blank" rel="noopener" data-sent="' + i + '">Send ↗</a><button class="btn" style="min-height:34px" data-del="' + i + '">Delete</button></div></li>'; }).join("") + "</ol>" +
      '<p class="psub" style="margin-top:12px">One-time setup: <a href="https://github.com/new?name=inbox&visibility=private" target="_blank" rel="noopener">create the private repo "inbox"</a>. Until then, ideas stay on this phone; use Copy all to paste them into a chat.</p>';
  }
  root.addEventListener("click", function (e) {
    if (e.target.id === "isave") { var v = root.querySelector("#idea").value.trim(); if (!v) return; L.unshift({ t: v, d: new Date().toISOString().slice(0, 10), sent: true }); save(); window.open(url(v), "_blank", "noopener"); return render(); }
    if (e.target.id === "icopy") { var t = L.map(function (x) { return "- " + x.t; }).join("\n"); navigator.clipboard && navigator.clipboard.writeText(t).then(function () { e.target.textContent = "Copied ✓"; }); return; }
    var d = e.target.closest("[data-del]"); if (d) { L.splice(+d.dataset.del, 1); save(); return render(); }
    var s = e.target.closest("[data-sent]"); if (s) { L[+s.dataset.sent].sent = true; save(); setTimeout(render, 300); }
  });
  render();
})();
