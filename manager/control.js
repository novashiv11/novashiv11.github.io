// Control Room (owner only): one screen for "what did Claude do, what's left, when does the limit reset, what do I tap".
// Reads QUEUE.md + pulse.json from the PRIVATE repo novashiv11/tijori with the owner key (owner.js). Refreshes every time
// you come back to the page. "Done ✓" posts a tiny issue ("done S4", label idea) that Claude ticks on its next run.
(function () {
  var root = document.querySelector("[data-control]"); if (!root) return;
  var API = "https://api.github.com/repos/novashiv11/tijori", key = "";
  var DEMO = (window.DEMO || {}).on;
  try { key = DEMO ? "" : localStorage.getItem("mgr-key") || ""; } catch (e) {}
  if (!key && !DEMO) return;
  if (DEMO) document.documentElement.classList.add("cr-demo");
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var today = new Date().toISOString().slice(0, 10), sent = {}, note = "";
  function get(file, json) {
    return fetch(API + "/contents/" + file + "?t=" + Date.now(), { cache: "no-store", headers: { Authorization: "Bearer " + key, Accept: "application/vnd.github.raw+json" } })
      .then(function (r) { if (!r.ok) throw r.status; return json ? r.json() : r.text(); });
  }
  // QUEUE.md lines: "[ ] S4 | Shiv | what to do -> https://link | state"; "# status: reset=2026-12-22T09:00 | ..."
  function parse(md) {
    var q = { you: [], claude: [], status: {}, dl: [] }, sec = "";
    md.split(/\r?\n/).forEach(function (l) {
      var st = l.match(/^#\s*status:\s*(.*)$/i); if (st) st[1].split("|").forEach(function (kv) { var p = kv.split("="); if (p[1]) q.status[p[0].trim()] = p.slice(1).join("=").trim(); });
      if (/^##\s/.test(l)) sec = l.toLowerCase();
      var dm = sec.indexOf("deadlines") > -1 && l.match(/^-\s*(\d{4}-\d{2}-\d{2})\s*\|\s*([^|]+?)\s*\|\s*next:\s*(.+?)(?:\s*->\s*(https:\/\/\S+))?\s*$/);
      if (dm) { q.dl.push({ d: dm[1], t: dm[2], next: dm[3], link: dm[4], id: "D-" + dm[1] }); return; }
      var m = l.match(/^\[( |x|~)\]\s*([A-Z]\d+[a-z]?)\s*\|\s*(?:(Shiv|Claude)\s*\|\s*)?(.*)$/i); if (!m || m[1] === "x") return;
      var rest = m[4].split(" | "), link = (rest[0].match(/->\s*(https:\/\/\S+)/) || [])[1];
      var it = { st: m[1], id: m[2], t: rest[0].replace(/\s*->\s*https:\/\/\S+/, ""), note: rest.slice(1).join(" · "), link: link };
      ((m[3] ? m[3].toLowerCase() === "shiv" : m[2][0] === "S") ? q.you : q.claude).push(it);
    });
    return q;
  }
  function until(iso) {
    var ms = new Date(iso) - new Date(); if (!(ms > 0)) return "now";
    var d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5); return (d ? d + "d " : "") + h + "h";
  }
  function dueCard(dl) {
    var now = new Date(today), up = dl.filter(function (x) { return new Date(x.d) >= now; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    if (!up.length) return "";
    return '<div class="cr-today"><h3>📅 Today</h3>' + up.map(function (x) { var n = Math.round((new Date(x.d) - now) / 864e5);
      return '<div class="cr-d"><b class="cr-n">' + (n === 0 ? "today" : n + "d") + "</b><span><b>" + esc(x.t) + "</b><small>👉 " + esc(x.next) + "</small></span><span class=\"row\">" + (x.link && !DEMO ? '<a class="btn go" target="_blank" rel="noopener" href="' + esc(x.link) + '">Go ↗</a>' : "") + '<button class="btn" data-done="' + esc(x.id) + '"' + (sent[x.id] ? " disabled" : "") + ">" + (sent[x.id] ? "Sent ✓" : "Did it") + "</button></span></div>"; }).join("") + "</div>";
  }
  // Token tile: "# status: used=2 | pace=ok | reset=…" -> "2% used · on pace · resets Tue 09:00". The mark on the bar is how far the week has run.
  function tokens(s) {
    var used = parseFloat(s.used), reset = s.reset, rd = reset ? new Date(reset) : null; if (isNaN(used)) return "";
    var el = rd && !isNaN(rd) ? Math.max(0, Math.min(1, 1 - (rd - new Date()) / (7 * 864e5))) : NaN;
    var pace = String(s.pace || "").toLowerCase(); if (!/^(ok|tight|stop)$/.test(pace)) pace = used >= 95 ? "stop" : !isNaN(el) && used > el * 100 + 10 ? "tight" : "ok";
    var when = rd && !isNaN(rd) ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][rd.getDay()] + " " + ("0" + rd.getHours()).slice(-2) + ":" + ("0" + rd.getMinutes()).slice(-2) : "";
    var lasts = isNaN(el) || !el ? "" : used / el <= 100 ? "At this pace it lasts till the reset." : "At this pace it runs out before the reset.";
    return '<div class="cr-tok ' + pace + '" data-pace="' + pace + '" title="' + lasts + '"><span class="cr-tl">🔋 <b>' + used + "%</b> used · <em>" + { ok: "on pace", tight: "tight", stop: "stop" }[pace] + "</em>" + (when ? " · resets " + when : "") + '</span><span class="cr-tb"><i style="width:' + Math.min(100, used) + '%"></i>' + (isNaN(el) ? "" : '<u style="left:' + Math.round(el * 100) + '%"></u>') + "</span></div>";
  }
  var EM = { idea: "💡", ask: "🙋", ship: "🚀", pass: "✅", fail: "❌", block: "🚧" }, how = false, act = false;
  function rel(d) { var n = Math.round((new Date(today) - new Date(d)) / 864e5); return n <= 0 ? "today" : n + "d"; }
  function draw(q, ev) {
    var did = ev.filter(function (e) { return e.d === today; }), doing = q.claude.filter(function (i) { return i.st === "~"; });
    var reset = q.status.reset, due = dueCard(q.dl), feed = ev.slice(-8).reverse();
    root.innerHTML = '<h2>🎛 Control Room' + (DEMO ? ' <small>(demo: sample data)</small>' : '') + ' <button class="info" type="button" data-how aria-label="How it works" aria-expanded="' + how + '">ⓘ</button></h2>' +
      '<div class="cr-how"' + (how ? "" : " hidden") + '><p>The DevOps engine for my life: every thought runs the same pipeline.</p><ol><li>🗺 Plan: dump a thought</li><li>🛠 Build: Claude builds</li><li>🧪 Test: all green or no ship</li><li>🚀 Ship: signed as you</li><li>📡 Monitor: pulse + deadlines</li><li>🔧 Maintain: backups, cleanup</li></ol></div>' +
      '<div class="cr-top' + (due ? "" : " solo") + '">' + due +
      '<div class="cr-k"><div><b>' + did.length + '</b><small>✅ done today</small></div><div><b>' + q.claude.length + '</b><small>⚙️ Claude jobs' + (doing.length ? " · " + doing.length + " doing" : "") + '</small></div><div class="' + (q.you.length ? "cr-hot" : "") + '"><b>' + q.you.length + '</b><small>👉 waiting on you</small></div>' +
      '<div><b>' + (reset ? until(reset) : "–") + '</b><small>⏱ ' + (reset ? "till limit resets" : "limit: no reset logged") + "</small></div>" + tokens(q.status) + "</div></div>" +
      '<div class="cr-bot"><div><h3>👉 Only you (' + q.you.length + ")</h3>" + (note ? '<p class="inote" role="alert">' + note + "</p>" : "") + (q.you.length ? '<ol class="cr-l cr-you">' + q.you.map(function (i, n) {
        return (n === 3 ? '</ol><details class="cr-more"><summary>+' + (q.you.length - 3) + ' more</summary><ol class="cr-l cr-you">' : "") + '<li title="' + esc(i.id) + '"><span>' + esc(i.t) + (i.note ? "<small>" + esc(i.note) + "</small>" : "") + '</span><span class="row">' +
          (i.link && !DEMO ? '<a class="btn go" target="_blank" rel="noopener" href="' + esc(i.link) + '" aria-label="Open">Go ↗</a>' : "") +
          '<button class="btn" data-done="' + esc(i.id) + '"' + (sent[i.id] ? " disabled" : "") + ">" + (sent[i.id] ? "Sent ✓" : "Done ✓") + "</button></span></li>";
      }).join("") + "</ol>" + (q.you.length > 3 ? "</details>" : "") : '<p class="psub">Nothing waiting on you 🎉</p>') + "</div>" +
      "<div><h3>⚙️ Claude is on</h3>" + (q.claude.length ? '<ol class="cr-l">' + q.claude.slice(0, 6).map(function (i) { return '<li title="' + esc(i.id) + '"><span>' + (i.st === "~" ? "⏳ " : "") + esc(i.t) + "</span></li>"; }).join("") + "</ol>" : '<p class="psub">All clear.</p>') +
      "<h3>📜 Done today</h3>" + (did.length ? '<ol class="cr-l">' + did.slice(-8).reverse().map(function (e) { return "<li><span><b>" + esc(e.t) + "</b><small>" + esc(e.x || "") + "</small></span></li>"; }).join("") + "</ol>" : '<p class="psub">Nothing logged yet today.</p>') +
      '<details class="cr-act"' + (act ? " open" : "") + "><summary>📡 Activity <small>latest " + feed.length + '</small></summary><ol class="cr-ev">' + feed.map(function (e) { return "<li><span>" + (EM[e.k] || "🚀") + "</span><span>" + esc(e.t) + "</span><small>" + esc(rel(e.d)) + "</small></li>"; }).join("") + '</ol><a class="btn" href="#pulse" data-tab="pulse">All activity ›</a></details></div></div>';
  }
  // Demo: made-up sample work, nothing fetched or sent.
  var SAMPLE = "# status: reset=" + new Date(Date.now() + 2.6 * 864e5).toISOString().slice(0, 16) + " | used=58 | pace=ok\n## Deadlines\n- " + new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10) + " | Driving test | next: one 10-minute mock test -> https://example.com/mock\n- " + new Date(Date.now() + 12 * 864e5).toISOString().slice(0, 10) + " | Tax refund claim | next: find last year\'s P60\n## Shiv\n[ ] S1 | Shiv | Approve the Garden app release -> https://example.com/garden | checks green\n[ ] S2 | Shiv | Pick a name for the Recipe app -> https://example.com/names\n## Claude\n[~] C1 | Testing every app on phone and laptop | 6 of 9 done\n[ ] C2 | Nightly backup of all projects\n[ ] C3 | Weekly security scan\n";
  var SEV = [{ d: today, k: "ship", t: "Garden app 1.3 live", x: "Watering reminders, 212 checks passed" }, { d: today, k: "pass", t: "Security scan clean", x: "20 checks, 0 high" }, { d: today, k: "ship", t: "Recipe app: shopping list", x: "Tap a recipe, get the list" }];
  var last = null, first = true;
  // Everything that shows "needs you" or deadlines (Do next, Plan, Path) listens to this, so they all agree with this room.
  function tell(q) { window.MGRQ = q; document.dispatchEvent(new CustomEvent("mgr-queue", { detail: q })); }
  function load() {
    if (DEMO) { last = [parse(SAMPLE), SEV]; last[0].demo = true; tell(last[0]); return draw(last[0], last[1]); }
    var pulse = first && window.MGRDATA ? MGRDATA("pulse.json") : get("pulse.json", true); first = false;
    Promise.all([get("QUEUE.md"), pulse.catch(function () { return { events: [] }; })])
      .then(function (r) { last = [parse(r[0]), (r[1].events || []).filter(function (e) { return e && e.t; })]; tell(last[0]); draw(last[0], last[1]); })
      .catch(function (s) { if (s === 401 && window.MGRSIGNOUT) return window.MGRSIGNOUT(); if (!last) tell(null); root.innerHTML = '<h2>🎛 Control Room</h2><p class="inote">' + (s === 401 ? "Key expired: make a new one (🔑)." : s === 403 || s === 404 ? 'Your key can\'t read tijori yet: add <b>Contents → Read-only</b>. <a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens">Fix key ↗</a>' : "Couldn't load your queue (" + esc(s) + ").") + '</p><p><button class="btn" type="button" data-retry>↻ Try again</button></p>'; });
  }
  root.addEventListener("click", function (e) {
    if (e.target.closest("[data-how]")) { how = !how; return last && draw(last[0], last[1]); }
    if (e.target.closest("[data-retry]")) return load();
    var li = e.target.closest(".cr-l li"); if (li && !e.target.closest("a,button")) return li.classList.toggle("open");
    var b = e.target.closest("[data-done]"); if (!b) return; var id = b.dataset.done; b.disabled = true;
    if (DEMO) { sent[id] = 1; return draw(last[0], last[1]); }
    fetch(API + "/issues", { method: "POST", headers: { Authorization: "Bearer " + key, Accept: "application/vnd.github+json", "Content-Type": "application/json" }, body: JSON.stringify({ title: "done " + id, body: "Shiv tapped Done on " + id + " in the Control Room. Claude: verify, then tick it in QUEUE.md.", labels: ["idea"] }) })
      .then(function (r) { if (!r.ok) throw r.status; sent[id] = 1; note = ""; if (window.TOAST) TOAST("Sent ✓ Claude will tick it"); })
      .catch(function (s) { note = s === 403 || s === 404 ? 'Your key can\'t post yet: give it Issues → Read and write. <a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens">Edit key ↗</a>' : "Couldn't send, try again."; if (window.TOAST) TOAST("Not sent: see the note above the list"); })
      .then(function () { if (last) draw(last[0], last[1]); });
  });
  root.addEventListener("toggle", function (e) { if (e.target.classList && e.target.classList.contains("cr-act")) act = e.target.open; }, true);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(); });
  load();
})();
