// Ideas tab: jot thoughts any time. Saved on this device; "Send" opens a prefilled issue in your
// private repo novashiv11/tijori so Claude reviews it on the daily check. No token, nothing stored online by this page.
(function () {
  var root = document.querySelector("[data-ideas]"); if (!root) return;
  var K = "mgr-ideas", OK = "mgr-inbox-ok", L = []; try { L = JSON.parse(localStorage.getItem(K)) || []; } catch (e) {}
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function save() { try { localStorage.setItem(K, JSON.stringify(L)); } catch (e) {} }
  function url(t) { return "https://github.com/novashiv11/tijori/issues/new?labels=idea&title=" + encodeURIComponent(t.split("\n")[0].slice(0, 70)) + "&body=" + encodeURIComponent(t + "\n\n(from App Manager, " + new Date().toISOString().slice(0, 10) + ")"); }
  function ready() { try { return document.documentElement.classList.contains("owner") || localStorage.getItem(OK) === "1"; } catch (e) { return false; } }
  function render() {
    var on = ready();
    root.innerHTML = '<h2>💭 Ideas</h2><p class="psub">Type anything, like a chat. Claude reviews sent ideas every evening.</p>' +
      '<textarea id="idea" rows="3" placeholder="An idea, a gripe, a question…" style="width:100%;border-radius:12px;padding:10px;font:inherit;border:1.5px solid var(--line);background:var(--bg);color:var(--ink)"></textarea>' +
      '<div class="row" style="margin:8px 0 14px"><button class="btn" id="isave" style="background:var(--hot);color:#fff;border-color:var(--hot)">' + (on ? "Save + send ↗" : "Save") + '</button><button class="btn" id="icopy">Copy all</button></div>' +
      '<ol style="list-style:none;padding:0;margin:0;display:grid;gap:8px">' + L.map(function (x, i) { return '<li style="background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:10px 12px"><small style="color:var(--mut)">' + esc(x.d) + (x.sent ? " · sent ✓" : " · saved on this phone") + "</small><div>" + esc(x.t) + '</div><div class="row" style="margin-top:6px">' + (on ? '<a class="btn" style="min-height:34px" href="' + url(x.t) + '" target="_blank" rel="noopener" data-sent="' + i + '">Send ↗</a>' : "") + '<button class="btn" style="min-height:34px" data-del="' + i + '">Delete</button></div></li>'; }).join("") + "</ol>" +
      (on ? '<p class="psub" style="margin-top:12px">Sending to your private repo novashiv11/tijori. <button class="btn" id="ireset" style="min-height:30px;font-size:12px">Inbox not working?</button></p>'
      : '<div style="margin-top:14px;padding:12px;border-radius:12px;border:1px dashed var(--hot)"><b>One-time setup (2 taps)</b><p class="psub">1. <a href="https://github.com/new?name=tijori&visibility=private" target="_blank" rel="noopener">Create the private repo "tijori"</a> on GitHub.<br>2. Then tap: <button class="btn" id="iready" style="min-height:32px">Done, it exists ✓</button></p><p class="psub">Until then, ideas are saved on this phone only. Copy all pastes them into a chat.</p></div>');
  }
  root.addEventListener("click", function (e) {
    if (e.target.id === "isave") { var v = root.querySelector("#idea").value.trim(); if (!v) return; L.unshift({ t: v, d: new Date().toISOString().slice(0, 10), sent: ready() }); save(); if (ready()) window.open(url(v), "_blank", "noopener"); return render(); }
    if (e.target.id === "icopy") { var t = L.map(function (x) { return "- " + x.t; }).join("\n"); navigator.clipboard && navigator.clipboard.writeText(t).then(function () { e.target.textContent = "Copied ✓"; }); return; }
    if (e.target.id === "iready") { try { localStorage.setItem(OK, "1"); } catch (x) {} return render(); }
    if (e.target.id === "ireset") { try { localStorage.removeItem(OK); } catch (x) {} return render(); }
    var d = e.target.closest("[data-del]"); if (d) { L.splice(+d.dataset.del, 1); save(); return render(); }
    var s = e.target.closest("[data-sent]"); if (s) { L[+s.dataset.sent].sent = true; save(); setTimeout(render, 300); }
  });
  render();
})();
