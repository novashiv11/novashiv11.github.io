// Ideas tab: a chat with your second brain. Type, press Enter: the idea goes straight into the PRIVATE repo
// novashiv11/tijori as an issue labelled "idea" (GitHub API, owner key from owner.js; needs Issues: Read and write).
// A GitHub Action confirms within ~1 minute and Claude answers in its next session; replies show here as chat bubbles. Unsent ideas wait on this device
// and retry on their own. Nothing is sent anywhere else; a demo never runs this (owner only).
(function () {
  var root = document.querySelector("[data-ideas]"); if (!root) return;
  var REPO = "novashiv11/tijori", API = "https://api.github.com/repos/" + REPO, Q = "mgr-ideas", key = "";
  try { key = (window.DEMO || {}).on ? "" : localStorage.getItem("mgr-key") || ""; } catch (e) {}
  var queue = []; try { queue = (JSON.parse(localStorage.getItem(Q)) || []).filter(function (x) { return !x.sent; }); } catch (e) {}
  var hist = [], note = "", busy = false;
  // Render into our own box, so other parts living in #ideas (the Soulforge teaser) are never wiped by a re-render.
  var box = document.createElement("div"); box.className = "ibox"; root.appendChild(box);
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var day = function (s) { return String(s || new Date().toISOString()).slice(0, 10); };
  function keep() { try { localStorage.setItem(Q, JSON.stringify(queue)); } catch (e) {} }
  function gh(path, opt) {
    opt = opt || {}; opt.headers = { Authorization: "Bearer " + key, Accept: "application/vnd.github+json" };
    if (opt.body) opt.headers["Content-Type"] = "application/json";
    return fetch(API + path, opt).then(function (r) { if (!r.ok) throw r.status; return r.json(); });
  }
  function why(s) { if (s === 401 && window.MGRSIGNOUT) window.MGRSIGNOUT(); return s === 401 ? "Key expired or wrong: make a new one (🔑 at the top)." : s === 403 || s === 404 ? 'Your key can read but not post. Edit it: Issues → <b>Read and write</b>. <a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens">Edit key ↗</a>' : "Offline or GitHub busy. Saved here; it retries by itself."; }
  function bubble(me, text, meta, extra) {
    return '<div class="ib ' + (me ? "me" : "cl") + '"><div>' + esc(text).replace(/\n/g, "<br>") + "</div><small>" + meta + "</small>" + (extra || "") + "</div>";
  }
  function render() {
    var rows = [];
    hist.slice().reverse().forEach(function (i) {
      rows.push(bubble(true, i.body ? i.body.replace(/\n*\(from (App Manager|ShivOps)[^)]*\)\s*$/, "") : i.title, day(i.created_at) + (i.state === "closed" ? " · sorted ✓" : " · sent ✓")));
      var seen = {}; (i.replies || []).filter(function (c) { var k = String(c.body || "").trim(); return seen[k] ? false : (seen[k] = 1); }).forEach(function (c) { rows.push(bubble(false, c.body, "Claude · " + day(c.created_at))); });
    });
    queue.forEach(function (x, n) { rows.push(bubble(true, x.t, day(x.d) + " · waiting to send", ' <button class="btn" data-drop="' + n + '">Delete</button>')); });
    box.innerHTML = '<h2>💭 Ideas</h2><p class="psub">Chat with your second brain. Saved instantly to your private repo; Claude answers next session.</p>' +
      '<div class="ichat" aria-live="polite">' + (rows.join("") || '<p class="psub">No ideas yet. Say anything below.</p>') + "</div>" +
      (note ? '<p class="inote">' + note + "</p>" : "") +
      '<form class="isend"><textarea id="idea" rows="1" placeholder="An idea, a gripe, a question… (Enter sends, Shift+Enter new line)" aria-label="New idea"></textarea><button class="btn" ' + (busy ? "disabled" : "") + ">Send</button></form>";
    var c = box.querySelector(".ichat"); c.scrollTop = c.scrollHeight;
  }
  function load() {
    if (!key) return render();
    gh("/issues?labels=idea&state=all&per_page=20").then(function (list) {
      hist = list.filter(function (i) { return !i.pull_request; });
      return Promise.all(hist.filter(function (i) { return i.comments; }).map(function (i) {
        return gh("/issues/" + i.number + "/comments?per_page=10").then(function (cs) { i.replies = cs; }).catch(function () {});
      }));
    }).then(function () { note = ""; render(); flush(); }).catch(function (s) { note = why(s); render(); });
  }
  function flush() {
    if (!key || busy || !queue.length) return;
    var x = queue[0]; busy = true;
    gh("/issues", { method: "POST", body: JSON.stringify({ title: x.t.split("\n")[0].slice(0, 70), body: x.t + "\n\n(from ShivOps, " + day(x.d) + ")", labels: ["idea"] }) })
      .then(function (i) { queue.shift(); keep(); hist.unshift(i); note = ""; busy = false; render(); flush(); })
      .catch(function (s) { busy = false; note = why(s); render(); });
  }
  function send() {
    var box = root.querySelector("#idea"), v = box.value.trim(); if (!v) return;
    queue.push({ t: v, d: new Date().toISOString() }); keep(); box.value = ""; render(); flush();
  }
  root.addEventListener("submit", function (e) { e.preventDefault(); send(); });
  root.addEventListener("keydown", function (e) { if (e.target.id === "idea" && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  root.addEventListener("click", function (e) { var d = e.target.closest("[data-drop]"); if (d) { queue.splice(+d.dataset.drop, 1); keep(); render(); } });
  window.addEventListener("online", flush);
  load();
})();
