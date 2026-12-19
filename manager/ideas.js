// 📮 Dak (Hindi for "post"; tab id stays "ideas"): ideas, bugs, questions. Screenshots ride inside the issue body as a small
// data-URL JPEG (no extra key rights needed) and get the "bug" label.
// A chat with your second brain. Type, press Enter: the idea goes straight into the PRIVATE repo
// novashiv11/tijori as an issue labelled "idea" (GitHub API, owner key from owner.js; needs Issues: Read and write).
// A GitHub Action confirms within ~1 minute and Claude answers in its next session; replies show here as chat bubbles. Unsent ideas wait on this device
// and retry on their own. Nothing is sent anywhere else; a demo never runs this (owner only).
// Freshness (C63a): Dak is not in git, so the sync beacon cannot vouch for it. While the Dak tab is open and visible it re-asks the
// issue list itself, at most once a minute, with If-None-Match (a 304 is free and repaints nothing). Its counter says "checked Ns ago"
// from the last check that really succeeded, and turns stale only when checks have been failing for 5 minutes (sync.js: mark / miss).
// Truth rules (H2):
// - Reading: if the replies (comments) of any note fail to load, the check counts as FAILED: the list ETag is not kept, so the next
//   check asks again instead of getting a 304 that "changes nothing". Replies already on screen stay; the note says it is retrying.
// - Sending: the typed text stays in the box until GitHub confirms. A failed send says "not sent · retry" with a Retry button;
//   it retries by itself once when the device is back online and once on the next page load, never in a loop.
// - Never twice: one request in flight at a time, Enter on the same text is a retry of the same note, and a retry first looks
//   whether the earlier try did arrive (same body already in the list) before it posts again.
(function () {
  var root = document.querySelector("[data-ideas]"); if (!root) return;
  var REPO = "novashiv11/tijori", API = "https://api.github.com/repos/" + REPO, Q = "mgr-ideas", key = "";
  try { key = (window.DEMO || {}).on ? "" : localStorage.getItem("mgr-key") || ""; } catch (e) {}
  var queue = []; try { queue = (JSON.parse(localStorage.getItem(Q)) || []).filter(function (x) { return !x.sent; }); } catch (e) {}
  var hist = [], note = "", busy = false, att = "", MIN = 6e4, lastTry = 0, etag = "", loading = false, boxed = null, failed = false, started = false;
  var IMG = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+\/=]+$/, MAXB = 45 * 1024;
  // Shrink a picked/pasted image: max 720px wide JPEG, quality (then size) stepped down until the data URL is < 45 KB.
  function shrink(file) {
    return new Promise(function (ok, no) {
      var fr = new FileReader(); fr.onerror = no; fr.onload = function () {
        var im = new Image(); im.onerror = no; im.onload = function () {
          var w = Math.min(720, im.naturalWidth || 720), c = document.createElement("canvas"), x = c.getContext("2d"), out = "";
          for (var tries = 0; tries < 8; tries++, w = Math.round(w * 0.8)) {
            c.width = w; c.height = Math.max(1, Math.round(im.naturalHeight * w / im.naturalWidth)); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
            for (var q = 0.8; q >= 0.3; q -= 0.1) { out = c.toDataURL("image/jpeg", q); if (out.length < MAXB) return ok(out); }
          }
          no("too big");
        }; im.src = fr.result;
      }; fr.readAsDataURL(file);
    });
  }
  function attach(file) { if (!file || !/^image\//.test(file.type)) return; shrink(file).then(function (d) { att = d; note = ""; render(); }, function () { note = "Couldn't shrink that image under 45 KB."; render(); }); }
  // Text with any embedded screenshots split out; only strict data:image/jpeg|png URLs ever become an <img>.
  function split(body) {
    var shots = [], text = String(body || "").replace(/!\[[^\]]*\]\(([^)\s]+)\)/g, function (m, u) { if (IMG.test(u)) shots.push(u); return ""; });
    return { text: text.replace(/\n{3,}/g, "\n\n").trim(), shots: shots };
  }
  function pics(shots) { return shots.map(function (u) { return '<img class="ishot" alt="screenshot" src="' + u + '">'; }).join(""); }
  // Render into our own box, so other parts living in #ideas (the Soulforge teaser) are never wiped by a re-render.
  var box = document.createElement("div"); box.className = "ibox"; root.appendChild(box);
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var day = function (s) { return String(s || new Date().toISOString()).slice(0, 10); };
  function keep() { try { localStorage.setItem(Q, JSON.stringify(queue)); } catch (e) {} }
  function gh(path, opt) {
    opt = opt || {}; opt.headers = { Authorization: "Bearer " + key, Accept: "application/vnd.github+json" };
    if (opt.body) opt.headers["Content-Type"] = "application/json";
    return fetch(API + path, opt).then(function (r) { if (!r.ok) { if (window.MGRFAIL) return MGRFAIL(r); throw r.status; } return r.json(); });
  }
  // M1: a rate limit is never the key's fault; "can read but not post" is only said for a failed POST (post = true).
  function why(s, post) { if (s === 401 && window.MGRSIGNOUT) window.MGRSIGNOUT(); if (s && s.rl) return '<span data-rl>⏳ ' + esc(s.msg) + ". Your key is fine." + (post ? " Saved here; tap Retry after that." : "") + "</span>";
    if (!post && (s === 403 || s === 404)) return "Your key can't read Dak (" + s + "). Edit it: Issues → <b>Read and write</b>. <a target=\"_blank\" rel=\"noopener\" href=\"https://github.com/settings/personal-access-tokens\">Edit key ↗</a>";
    return s === 401 ? "Key expired or wrong: make a new one (🔑 at the top)." : s === 403 || s === 404 ? 'Your key can read but not post. Edit it: Issues → <b>Read and write</b>. <a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens">Edit key ↗</a>' : "Offline or GitHub busy. Saved here; it retries by itself."; }
  function bubble(me, text, meta, extra) {
    var sp = split(text);
    return '<div class="ib ' + (me ? "me" : "cl") + '"><div>' + esc(sp.text).replace(/\n/g, "<br>") + pics(sp.shots) + "</div><small>" + meta + "</small>" + (extra || "") + "</div>";
  }
  function render() {
    var rows = [], ta0 = box.querySelector("#idea"), draft = ta0 ? ta0.value : "", foc = ta0 && document.activeElement === ta0; if (att && !IMG.test(att)) att = "";
    hist.slice().reverse().forEach(function (i) {
      rows.push(bubble(true, i.body ? i.body.replace(/\n*\(from (App Manager|ShivOps)[^)]*\)\s*$/, "") : i.title, day(i.created_at) + (i.state === "closed" ? " · sorted ✓" : " · sent ✓")));
      var seen = {}; (i.replies || []).filter(function (c) { var k = String(c.body || "").trim(); return seen[k] ? false : (seen[k] = 1); }).forEach(function (c) { rows.push(bubble(false, c.body, "Claude · " + day(c.created_at))); });
    });
    queue.forEach(function (x, n) { if (x === boxed) return; // the note being sent from the box is shown in the box, not twice
      rows.push(bubble(true, x.t + (x.img && IMG.test(x.img) ? "\n![screenshot](" + x.img + ")" : ""), day(x.d) + " · not sent", ' <button class="btn" data-retry>Retry</button> <button class="btn" data-drop="' + n + '">Delete</button>')); });
    var st = !boxed ? "" : busy ? '<p class="istat" role="status">sending…</p>' : failed ? '<p class="istat bad" role="status"><b>not sent · retry</b> <button class="btn" type="button" data-retry>Retry</button> <button class="btn" type="button" data-unbox aria-label="Stop trying to send this note, keep the text">Cancel</button></p>' : "";
    box.innerHTML = '<h2>📮 Dak</h2><small class="fresh" data-age-of="dak" data-age-word="checked"></small><p class="psub">Ideas, bugs, questions. Saved instantly to your private repo; Claude answers next session.</p>' +
      '<div class="ichat" aria-live="polite">' + (rows.join("") || '<p class="psub">No ideas yet. Say anything below.</p>') + "</div>" +
      (note ? '<p class="inote">' + note + "</p>" : "") + st +
      (att ? '<div class="iatt"><img alt="screenshot preview" src="' + att + '"><span>Screenshot attached · sent as a bug</span><button class="btn" type="button" data-unatt aria-label="Remove screenshot">✕</button></div>' : "") +
      '<form class="isend"><input type="file" accept="image/*" id="ifile" hidden><button class="btn iclip" type="button" data-clip aria-label="Attach a screenshot">📎</button><textarea id="idea" rows="1" placeholder="An idea, a gripe, a question… (Enter sends, Shift+Enter new line)" aria-label="New idea"' + (busy && boxed ? " readonly" : "") + '></textarea><button class="btn" ' + (busy ? "disabled" : "") + ">Send</button></form>";
    var ta = box.querySelector("#idea"); if (ta && draft) ta.value = draft; if (ta && foc) ta.focus();
    var c = box.querySelector(".ichat"); c.scrollTop = c.scrollHeight; if (window.MGRFRESH) MGRFRESH.tick();
  }
  function list() { // null = 304: nothing changed since the last answer
    var hd = { Authorization: "Bearer " + key, Accept: "application/vnd.github+json" }; if (etag) hd["If-None-Match"] = etag;
    return fetch(API + "/issues?labels=idea&state=all&per_page=20", { cache: "no-store", headers: hd }).then(function (r) {
      if (r.status === 304) return null; if (!r.ok) { if (window.MGRFAIL) return MGRFAIL(r); throw r.status; } var et = r.headers.get("ETag") || "";
      return r.json().then(function (j) { return { et: et, list: j }; });
    });
  }
  function load() {
    if (!key) return render(); if (loading) return; loading = true; lastTry = Date.now(); var bad = 0;
    list().then(function (a) {
      if (!a) return false;
      var nh = a.list.filter(function (i) { return !i.pull_request; });
      return Promise.all(nh.filter(function (i) { return i.comments; }).map(function (i) {
        return gh("/issues/" + i.number + "/comments?per_page=10").then(function (cs) { i.replies = cs; }).catch(function (s) {
          bad = s || 1; var was = hist.filter(function (h) { return h.number === i.number; })[0]; if (was && was.replies) i.replies = was.replies; }); // keep the replies already shown
      })).then(function () { hist = nh; if (bad) { etag = ""; throw { replies: bad }; } etag = a.et; return true; });
    }).then(function (changed) { loading = false; if (window.MGRFRESH) MGRFRESH.mark("dak"); if (changed || note) { note = ""; render(); } if (!started) { started = true; flush(); } })
      .catch(function (s) { loading = false; if (window.MGRFRESH && MGRFRESH.miss) MGRFRESH.miss("dak");
        var n = s && s.replies ? (s.replies === 401 ? why(401) : s.replies.rl ? why(s.replies) : "Couldn't load Claude's replies. Trying again in a minute.") : why(s); note = n; render(); // the list itself did load: show it, with the note
        if (!started) { started = true; flush(); } });
  }
  // the once-a-minute rule: only the owner, only while Dak is the open tab of a visible, online page
  function check() { if (key && document.body.dataset.tab === "ideas" && !document.hidden && navigator.onLine !== false && Date.now() - lastTry >= MIN) load(); }
  // true when this exact note is already in the repo (an earlier try did arrive although its answer was lost)
  function arrived(x) { var b = body(x); return list0().then(function (l) { var hit = l.filter(function (i) { return !i.pull_request && String(i.body || "").replace(/\r\n/g, "\n") === b; })[0]; return hit || null; }); }
  function list0() { return fetch(API + "/issues?labels=idea&state=all&per_page=20", { cache: "no-store", headers: { Authorization: "Bearer " + key, Accept: "application/vnd.github+json" } }).then(function (r) { if (!r.ok) { if (window.MGRFAIL) return MGRFAIL(r); throw r.status; } return r.json(); }); }
  function shotOf(x) { return x.img && IMG.test(x.img) ? x.img : ""; }
  function body(x) { var shot = shotOf(x); return x.t + (shot ? "\n\n![screenshot](" + shot + ")" : "") + "\n\n(from ShivOps, " + day(x.d) + ")"; }
  function flush() {
    if (!key || busy || !queue.length) return;
    var x = queue[0]; busy = true; failed = false; if (boxed && boxed !== x) boxed = null;
    var again = !!x.tried, shot = shotOf(x); x.tried = 1; keep(); if (boxed) render();
    (again ? arrived(x) : Promise.resolve(null)).then(function (hit) {
      return hit || gh("/issues", { method: "POST", body: JSON.stringify({ title: (x.t.split("\n")[0] || "Screenshot bug report").slice(0, 70), body: body(x), labels: shot ? ["idea", "bug"] : ["idea"] }) });
    }).then(function (i) {
        var n = queue.indexOf(x); if (n > -1) queue.splice(n, 1); keep(); if (!hist.some(function (h) { return h.number === i.number; })) hist.unshift(i); note = ""; busy = false;
        if (boxed === x) { boxed = null; var ta = root.querySelector("#idea"); if (ta && ta.value.trim() === x.t) ta.value = ""; } // GitHub confirmed: only now the box is cleared
        render(); flush(); })
      .catch(function (s) { busy = false; failed = true; note = why(s, true); render(); });
  }
  function send() {
    var ta = root.querySelector("#idea"), v = ta.value.trim();
    if (busy) return; // one send at a time: a second Enter never makes a second note
    if (boxed && queue.indexOf(boxed) > -1) { if (v) boxed.t = v; keep(); return flush(); } // same note, tried again
    if (!v && !att) return;
    var x = { t: v, d: new Date().toISOString() }; if (att) x.img = att; att = "";
    queue.unshift(x); boxed = x; keep(); render(); flush();
  }
  root.addEventListener("submit", function (e) { e.preventDefault(); send(); });
  root.addEventListener("keydown", function (e) { if (e.target.id === "idea" && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  root.addEventListener("change", function (e) { if (e.target.id === "ifile") { attach(e.target.files[0]); e.target.value = ""; } });
  root.addEventListener("paste", function (e) { var it = [].slice.call((e.clipboardData || {}).items || []).filter(function (i) { return /^image\//.test(i.type); })[0]; if (it) { e.preventDefault(); attach(it.getAsFile()); } });
  root.addEventListener("click", function (e) {
    if (e.target.closest("[data-clip]")) return root.querySelector("#ifile").click();
    if (e.target.closest("[data-unatt]")) { att = ""; return render(); }
    if (e.target.closest("[data-retry]")) { if (boxed) return send(); return flush(); }
    if (e.target.closest("[data-unbox]")) { var n = queue.indexOf(boxed); if (n > -1 && !busy) { queue.splice(n, 1); keep(); } boxed = null; failed = false; note = ""; return render(); }
    var d = e.target.closest("[data-drop]"); if (d) { queue.splice(+d.dataset.drop, 1); keep(); render(); } });
  window.addEventListener("online", function () { flush(); check(); }); // back online: one try, not a loop
  load();
  if (key) { setInterval(check, 5e3); document.addEventListener("mgr-tab", check); document.addEventListener("visibilitychange", check); }
  // sync beacon saw a new commit while Dak is open: Claude may have answered, look again (same once-a-minute rule, never in the background)
  if (key && window.MGRSYNC && MGRSYNC.on) MGRSYNC.on(check);
})();
