// Owner mode. This page is public: visitors (and every demo) see the public showcase plan.json and pulse.json next to it.
// Only Shiv, on his own laptop, unlocks the real plan and pulse from the PRIVATE repo novashiv11/tijori with a
// key (fine-grained token: that one repo, Contents read-only, Issues read+write so the Ideas chat can post). The key stays on this device; Lock wipes it.
// Owner-only parts (Ideas tab, Do next, streak) show only when <html> has class "owner".
(function () {
  var KEY = "mgr-key", REPO = "novashiv11/tijori", D = window.DEMO || {};
  var key = ""; try { key = D.on ? "" : localStorage.getItem(KEY) || ""; } catch (e) {} // a demo never shows private data
  var bad = ""; // why the key failed, shown in the owner panel
  // A revoked or wrong key must never keep the owner look: GitHub said no, so forget it and say so.
  function signOut() { try { localStorage.removeItem(KEY); sessionStorage.setItem("mgr-out", "1"); } catch (e) {} location.reload(); }
  window.MGRSIGNOUT = signOut;
  var wasOut = false; try { if (sessionStorage.getItem("mgr-out")) { sessionStorage.removeItem("mgr-out"); wasOut = true; } } catch (e) {}
  document.documentElement.classList.toggle("owner", !!key);
  // Every reader of plan.json / pulse.json goes through here.
  var memo = {}, tags = {}, vals = {}; // one fetch per file per page load, however many parts read it
  // fresh=true re-asks with the last ETag (a 304 is free): the live strip uses it for live.json.
  // Several parts may re-ask the same file for the same change (plan.js, engine.js, nudge.js on a beacon change): while one request is in flight they share it.
  var fly = {};
  window.MGRDATA = function (name, fresh) {
    if (!fresh && memo[name]) return memo[name]; if (fly[name]) return fly[name];
    var p = memo[name] = fly[name] = load(name), end = function () { if (fly[name] === p) delete fly[name]; }; p.then(end, end); return p;
  };
  // Sync beacon (sync.js): one conditional GET of the branch ref. The key never leaves this closure; no key (visitor, demo) = no function.
  window.MGRREF = key ? function (etag) { var hd = { Authorization: "Bearer " + key, Accept: "application/vnd.github+json" }; if (etag) hd["If-None-Match"] = etag;
    return fetch("https://api.github.com/repos/" + REPO + "/git/ref/heads/main", { cache: "no-store", headers: hd }); } : null;
  var fresh = function (name) { if (window.MGRFRESH) MGRFRESH.mark(name.replace(/\.json$/, "")); }; // real fetch time, for the "updated 12s ago" counters
  function load(name) {
    var pub = function () { return fetch(name, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw r.status; return r.json(); }); };
    // cost.json is private-only (money): no key means no fetch at all, and never a public fallback.
    if (name === "cost.json" && !key) return Promise.reject(0);
    if (name === "live.json" && !key) return Promise.reject(0); // Claude heartbeat: private, owner only
    if (!key || !/^(plan|pulse|cost|live)\.json$/.test(name)) return pub();
    var hd = { Authorization: "Bearer " + key, Accept: "application/vnd.github.raw+json" }; if (tags[name] && vals[name] !== undefined) hd["If-None-Match"] = tags[name];
    return fetch("https://api.github.com/repos/" + REPO + "/contents/" + name, { cache: "no-store", headers: hd })
      .then(function (r) { if (r.status === 304) { fresh(name); return vals[name]; } if (!r.ok) throw r.status; var et = r.headers.get("ETag"); return r.json().then(function (j) { if (et) { tags[name] = et; vals[name] = j; } fresh(name); return j; }); })
      .catch(function (s) { if (s === 401) signOut(); if (name === "cost.json" || name === "live.json") throw s; if (vals[name] !== undefined) return vals[name]; /* a failed refresh keeps the last good private copy, never swaps in the showcase */ bad = s === 401 ? "Key expired or wrong. Make a new one." : s === 404 ? "Key can't see " + REPO + " (or the file isn't there yet)." : "Couldn't reach GitHub (" + s + ")."; mark(); return pub(); });
  }
  // Soulforge's private text files (soul/ in tijori): allow-listed, read-only GET, owner key only, never a public fallback.
  window.MGRSOUL = function (name) {
    if (!key || !/^soul\/(SOUL\.md|decisions\.jsonl|timeline\.md)$/.test(name)) return Promise.reject(0);
    return memo[name] || (memo[name] = fetch("https://api.github.com/repos/" + REPO + "/contents/" + name, { cache: "no-store", headers: { Authorization: "Bearer " + key, Accept: "application/vnd.github.raw+json" } })
      .then(function (r) { if (r.status === 401) signOut(); if (!r.ok) throw r.status; return r.text(); }));
  };
  // Codex: Shiv's rulebooks in tijori. Exactly these 4 files, read-only GET, owner key only, never a public fallback.
  window.MGRLAWS = function (name) {
    if (!key || !/^(CONSTITUTION|NEVER-AGAIN|SOULFORGE-LAWS|SECURITY)\.md$/.test(name)) return Promise.reject(0);
    return memo[name] || (memo[name] = fetch("https://api.github.com/repos/" + REPO + "/contents/" + name, { cache: "no-store", headers: { Authorization: "Bearer " + key, Accept: "application/vnd.github.raw+json" } })
      .then(function (r) { if (r.status === 401) signOut(); if (!r.ok) throw r.status; return r.text(); }));
  };
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var row = document.querySelector("header .row"); if (!row || D.on) return;
  var btn = document.createElement("button"); btn.id = "own"; row.prepend(btn);
  var box = document.createElement("div"); box.className = "ownbox"; box.hidden = true; document.querySelector("header").after(box);
  if (wasOut) { // calm in-page notice instead of a browser popup
    var bar = document.createElement("div"); bar.className = "outbar"; bar.setAttribute("role", "status");
    var mk = function (tag, cls, txt) { var el = document.createElement(tag); if (cls) el.className = cls; if (txt) el.textContent = txt; return el; };
    var tx = mk("span", "ob-t"); tx.append(mk("b", "", "Signed out for safety"), mk("small", "", "GitHub no longer accepts that key (deleted or expired). Your private data stays locked."));
    var nb = mk("button", "btn", "Add new key"); nb.setAttribute("data-newkey", "");
    var xb = mk("button", "ob-x", "✕"); xb.setAttribute("data-obx", ""); xb.setAttribute("aria-label", "Dismiss");
    bar.append(mk("span", "ob-i", "🔒"), tx, nb, xb);
    box.before(bar);
    bar.onclick = function (e) { if (e.target.closest("[data-newkey]")) { bar.remove(); box.hidden = false; draw(); var k = box.querySelector("#ownk"); if (k) k.focus(); } else if (e.target.closest("[data-obx]")) bar.remove(); };
  }
  function mark() { if (!btn) return;
    btn.textContent = key ? (bad ? "⚠️ Owner" : "🔓 Owner") : "🔑";
    btn.title = key ? "Owner mode: your real plan from the private repo. Tap to lock." : "Owner sign-in (only Shiv). Visitors see the public showcase.";
    btn.setAttribute("aria-label", btn.title);
    if (!box.hidden) draw();
  }
  function draw() {
    box.innerHTML = key
      ? "<b>🔓 Owner mode</b><p>Plan and Pulse come from your private repo " + REPO + ". Ideas and Do next are only shown to you." + (bad ? ' <span class="bad">' + esc(bad) + "</span>" : "") + '</p><p><button class="btn" data-lock>🔒 Lock (wipe key from this laptop)</button></p>'
      : "<b>🔑 Owner sign-in</b><p>Visitors see the public showcase. Your real plan, ideas and Do next live in the private repo " + REPO + ".</p>" +
        '<ol><li><a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens/new">Make a key ↗</a>: Fine-grained · Only select repositories: <b>tijori</b> · Contents: <b>Read-only</b> · Issues: <b>Read and write</b> (Ideas chat) · 90 days.</li><li>Paste it here. It stays on this laptop only.</li></ol>' +
        '<p class="row"><input id="ownk" type="password" autocomplete="off" placeholder="github_pat_…" aria-label="Read-only key"><button class="btn" data-save>Unlock</button></p>';
  }
  btn.onclick = function () { box.hidden = !box.hidden; if (!box.hidden) draw(); };
  box.onclick = function (e) {
    if (e.target.closest("[data-lock]")) { try { localStorage.removeItem(KEY); } catch (x) {} location.reload(); }
    if (e.target.closest("[data-save]")) { var v = (box.querySelector("#ownk").value || "").trim(); if (!/^github_pat_[A-Za-z0-9_]{20,}$/.test(v)) { box.querySelector("#ownk").setCustomValidity("Use a fine-grained key (starts with github_pat_), tijori only. Classic keys are too powerful."); box.querySelector("#ownk").reportValidity(); return; } try { localStorage.setItem(KEY, v); } catch (x) {} location.reload(); }
  };
  mark();
})();
