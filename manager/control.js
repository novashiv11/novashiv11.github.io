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
      return '<div class="cr-d"><b class="cr-n">' + (n === 0 ? "today" : n + "d") + "</b><span><b>" + esc(x.t) + "</b><small>👉 " + esc(x.next) + "</small></span><span class=\"row\">" + (x.link && !DEMO ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(x.link) + '">Go ↗</a>' : "") + '<button class="btn" data-done="' + esc(x.id) + '"' + (sent[x.id] ? " disabled" : "") + ">" + (sent[x.id] ? "Sent ✓" : "Did it") + "</button></span></div>"; }).join("") + "</div>";
  }
  function draw(q, ev) {
    var did = ev.filter(function (e) { return e.d === today; }), doing = q.claude.filter(function (i) { return i.st === "~"; });
    var reset = q.status.reset;
    root.innerHTML = '<h2>🎛 Control Room' + (DEMO ? ' <small>(demo: sample data)</small>' : '') + '</h2><p class="psub">Everything Claude did, what\'s left, and the few taps only you can do. Updates every time you open it.</p>' +
      dueCard(q.dl) + '<details class="cr-how"><summary>⚙️ The DevOps engine for my life: how it works</summary><ol><li><b>🗺 Plan</b> Dump any thought; Claude sorts it into one plan.</li><li><b>🛠 Build</b> Claude builds and fixes the apps for you.</li><li><b>🧪 Test</b> Nothing ships until every test is green.</li><li><b>🚀 Ship</b> One command, signed as you, live in minutes.</li><li><b>📡 Monitor</b> Pulse, security scans and your deadlines, all watched.</li><li><b>🔧 Maintain</b> Backups, PC cleanup, reminders, and work that resumes by itself.</li></ol></details>' + '<div class="cr-k"><div><b>' + did.length + '</b><small>done today</small></div><div><b>' + q.claude.length + '</b><small>Claude jobs left (' + doing.length + ' doing)</small></div><div class="' + (q.you.length ? "cr-hot" : "") + '"><b>' + q.you.length + '</b><small>waiting on you</small></div>' +
      '<div><b>' + (reset ? until(reset) : "–") + '</b><small>' + (reset ? "till limit resets · " + esc(reset.replace("T", " ")) : "limit: no reset logged") + "</small></div></div>" +
      "<h3>👉 Only you (" + q.you.length + ")</h3>" + (note ? '<p class="inote" role="alert">' + note + "</p>" : "") + (q.you.length ? '<ol class="cr-l cr-you">' + q.you.map(function (i, n) {
        return (n === 3 ? '</ol><details class="cr-more"><summary>+' + (q.you.length - 3) + ' more</summary><ol class="cr-l cr-you">' : "") + '<li title="' + esc(i.id) + '"><span>' + esc(i.t) + (i.note ? "<small>" + esc(i.note) + "</small>" : "") + '</span><span class="row">' +
          (i.link && !DEMO ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(i.link) + '" aria-label="Open">Go ↗</a>' : "") +
          '<button class="btn" data-done="' + esc(i.id) + '"' + (sent[i.id] ? " disabled" : "") + ">" + (sent[i.id] ? "Sent ✓" : "Done ✓") + "</button></span></li>";
      }).join("") + "</ol>" + (q.you.length > 3 ? "</details>" : "") : '<p class="psub">Nothing waiting on you 🎉</p>') +
      "<h3>⚙️ Claude is on</h3>" + (q.claude.length ? '<ol class="cr-l">' + q.claude.slice(0, 6).map(function (i) { return "<li><span>" + (i.st === "~" ? "⏳ " : "") + "<b>" + esc(i.id) + "</b> " + esc(i.t) + "</span></li>"; }).join("") + "</ol>" : '<p class="psub">All clear.</p>') +
      "<h3>📜 Done today</h3>" + (did.length ? '<ol class="cr-l">' + did.slice(-8).reverse().map(function (e) { return "<li><span><b>" + esc(e.t) + "</b><small>" + esc(e.x || "") + "</small></span></li>"; }).join("") + "</ol>" : '<p class="psub">Nothing logged yet today.</p>');
  }
  // Demo: made-up sample work, nothing fetched or sent.
  var SAMPLE = "# status: reset=" + new Date(Date.now() + 2.6 * 864e5).toISOString().slice(0, 16) + "\n## Deadlines\n- " + new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10) + " | Driving test | next: one 10-minute mock test -> https://example.com/mock\n- " + new Date(Date.now() + 12 * 864e5).toISOString().slice(0, 10) + " | Tax refund claim | next: find last year\'s P60\n## Shiv\n[ ] S1 | Shiv | Approve the Garden app release -> https://example.com/garden | checks green\n[ ] S2 | Shiv | Pick a name for the Recipe app -> https://example.com/names\n## Claude\n[~] C1 | Testing every app on phone and laptop | 6 of 9 done\n[ ] C2 | Nightly backup of all projects\n[ ] C3 | Weekly security scan\n";
  var SEV = [{ d: today, k: "ship", t: "Garden app 1.3 live", x: "Watering reminders, 212 checks passed" }, { d: today, k: "pass", t: "Security scan clean", x: "20 checks, 0 high" }, { d: today, k: "ship", t: "Recipe app: shopping list", x: "Tap a recipe, get the list" }];
  var last = null, first = true;
  function load() {
    if (DEMO) { last = [parse(SAMPLE), SEV]; return draw(last[0], last[1]); }
    var pulse = first && window.MGRDATA ? MGRDATA("pulse.json") : get("pulse.json", true); first = false;
    Promise.all([get("QUEUE.md"), pulse.catch(function () { return { events: [] }; })])
      .then(function (r) { last = [parse(r[0]), (r[1].events || []).filter(function (e) { return e && e.t; })]; draw(last[0], last[1]); })
      .catch(function (s) { root.innerHTML = '<h2>🎛 Control Room</h2><p class="inote">' + (s === 401 ? "Key expired: make a new one (🔑)." : s === 403 || s === 404 ? 'Your key can\'t read tijori yet: add <b>Contents → Read-only</b>. <a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens">Fix key ↗</a>' : "Couldn't load your queue (" + esc(s) + ").") + "</p>"; });
  }
  root.addEventListener("click", function (e) {
    var b = e.target.closest("[data-done]"); if (!b) return; var id = b.dataset.done; b.disabled = true;
    if (DEMO) { sent[id] = 1; return draw(last[0], last[1]); }
    fetch(API + "/issues", { method: "POST", headers: { Authorization: "Bearer " + key, Accept: "application/vnd.github+json", "Content-Type": "application/json" }, body: JSON.stringify({ title: "done " + id, body: "Shiv tapped Done on " + id + " in the Control Room. Claude: verify, then tick it in QUEUE.md.", labels: ["idea"] }) })
      .then(function (r) { if (!r.ok) throw r.status; sent[id] = 1; note = ""; })
      .catch(function (s) { note = s === 403 || s === 404 ? 'Your key can\'t post yet: give it Issues → Read and write. <a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens">Edit key ↗</a>' : "Couldn't send, try again."; })
      .then(function () { if (last) draw(last[0], last[1]); });
  });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(); });
  load();
})();
