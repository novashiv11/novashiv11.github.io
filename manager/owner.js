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
  // One gate for every read that carries the key (owner.js, control.js, ideas.js; the beacon in sync.js looks at till()).
  // - GitHub says "slow down" to ANY of them: all wait until the time it gave (hold). Screens keep the last good copy with its age.
  // - 403 or 404 on one thing: only that thing is slowed, to one ask in 10 minutes. The others go on.
  // - A tap on Retry opens the gate at once (one ask each); a new commit opens it for the files; a new key is a new page.
  var hold = null, no = {}, pass = 0, SLOW = 6e5, GATE = window.MGRGATE = {
    till: function () { var t = Date.now(); return hold && hold.rl > t && hold.rl - t <= 36e5 ? hold.rl : 0; },
    shut: function (name) { if (Date.now() < pass) return null; if (GATE.till()) return hold; var x = no[name], t = x ? x.till - Date.now() : 0; return t > 0 && t <= SLOW ? x.s : null; },
    // ask() makes the request; tap = he asked for it himself. A shut gate rejects with what GitHub said last, so the caller says the same words.
    go: function (name, ask, tap) { var x = tap ? null : GATE.shut(name), t0 = Date.now(); if (x) return Promise.reject(x);
      return ask().then(function (r) { if (r.ok || r.status === 304) { delete no[name]; if (hold && t0 > hold.at) { hold = null; say("open"); } return r; }
        return (window.MGRRL ? MGRRL(r) : Promise.resolve(null)).then(function (l) {
          if (l) { if (!hold || t0 > hold.at || l.rl > hold.rl) hold = { rl: l.rl, status: l.status, msg: l.msg, at: Date.now() }; }
          else if (name && (r.status === 403 || r.status === 404)) no[name] = { s: r.status, till: Date.now() + SLOW };
          return r; }); }); },
    tap: function () { no = {}; pass = Date.now() + 300; say("tap"); },
    changed: function () { Object.keys(no).forEach(function (k) { if (k.indexOf("contents/") === 0) delete no[k]; }); }
  };
  function say(what) { document.dispatchEvent(new CustomEvent("mgr-gate", { detail: what })); }
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("button"); if (b && (b.hasAttribute("data-refresh") || /\b(retry|try again)\b/i.test(b.textContent))) GATE.tap(); }, true); // every Retry in the app, before its own handler runs
  var wasOut = false; try { if (sessionStorage.getItem("mgr-out")) { sessionStorage.removeItem("mgr-out"); wasOut = true; } } catch (e) {}
  document.documentElement.classList.toggle("owner", !!key);
  if (key) window.addEventListener("storage", function (e) { if ((e.key === KEY || e.key === null) && !localStorage.getItem(KEY)) location.reload(); }); // locked in another tab: this tab forgets everything too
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
    return GATE.go("", function () { return fetch("https://api.github.com/repos/" + REPO + "/git/ref/heads/main", { cache: "no-store", headers: hd }); }, true); } : null; // it keeps its own pace (sync.js)
  var fresh = function (name) { if (window.MGRFRESH) MGRFRESH.mark(name.replace(/\.json$/, "")); }; // real fetch time, for the "updated 12s ago" counters
  // Truth rule (B1): with a key, a private file that fails NEVER falls back to the public showcase. A failed refresh keeps the last
  // good private copy (its age is kept in st and shown); with no good copy the caller gets the error and the screen says so.
  var st = {}, PRIV = /^(plan|pulse)\.json$/;
  var why = function (s) { return typeof s === "number" && s ? String(s) : navigator.onLine === false ? "offline" : "no connection"; };
  var hhmm = function (t) { var d = new Date(t), two = function (n) { return ("0" + n).slice(-2); }; return two(d.getHours()) + ":" + two(d.getMinutes()); };
  function note(name, err, good) {
    var o = st[name] || (st[name] = { err: "", at: 0 }), was = o.err; o.err = err; if (good) o.at = Date.now();
    if (good && bad && !Object.keys(st).some(function (k) { return PRIV.test(k) && st[k].err; })) { bad = ""; mark(); }
    if (was !== err) { warn(); try { document.dispatchEvent(new CustomEvent("mgr-data", { detail: { name: name, err: err, at: o.at } })); } catch (e) {} }
  }
  // Heals by itself: a private file that failed is asked again after 5 s, 15 s, then every minute, only on a visible, online page and never
  // before a rate limit ends. A refused key (401, 403) or a missing file (404) waits for a tap or a new commit. Every reader hears "mgr-data".
  var HEAL = /^(plan|pulse|state|patrol|stages|forecast|projects|cost)\.json$/, tries = {}, timers = {}, limit = {};
  function heal(name, s) {
    clearTimeout(timers[name]); if (!key || !HEAL.test(name) || s === 401 || s === 403 || s === 404) return;
    var n = tries[name] = (tries[name] || 0) + 1, wait = Math.max([5e3, 15e3, 6e4][Math.min(n, 3) - 1], (limit[name] || 0) - Date.now()); limit[name] = 0;
    timers[name] = setTimeout(function go() { if (document.hidden || navigator.onLine === false) { timers[name] = setTimeout(go, 5e3); return; } window.MGRDATA(name, true).catch(function () {}); }, wait);
  }
  function healed(name) { clearTimeout(timers[name]); tries[name] = 0; }
  // state("pulse.json") -> { err: "" | reason, at: time of the last good private copy (0 = none) }. No key (visitor, demo): null.
  window.MGRDATA.state = function (name) { var o = st[name]; return key && o ? { err: o.err, at: o.at } : null; };
  // The banner under the header: one line per private file that could not load, with the time of the last good copy.
  var warnEl = null, LABEL = { "plan.json": "plan", "pulse.json": "pulse" };
  function mk(tag, cls, txt) { var el = document.createElement(tag); if (cls) el.className = cls; if (txt) el.textContent = txt; return el; }
  function warn() {
    var hdr = document.querySelector("header"), names = Object.keys(st).filter(function (k) { return PRIV.test(k) && st[k].err; });
    if (!key || !hdr || !names.length) { if (warnEl) { warnEl.remove(); warnEl = null; } return; }
    if (!warnEl) { warnEl = mk("div", "outbar ownwarn"); warnEl.id = "ownwarn"; warnEl.setAttribute("role", "status"); hdr.after(warnEl);
      warnEl.onclick = function (e) { if (e.target.closest("[data-ownretry]")) retry(true); }; }
    var tx = mk("span", "ob-t"); tx.append(mk("b", "", "Could not load your " + names.map(function (k) { return LABEL[k]; }).join(" and ")));
    tx.append(mk("small", "", "It tries again by itself."));
    names.forEach(function (k) { var o = st[k], s = mk("small", "", (o.at ? "Your " + LABEL[k] + " on screen is from " + hhmm(o.at) + "." : "")), raw = mk("span", "", " " + k + ": " + o.err + " · " + (o.at ? "last good " + hhmm(o.at) : "no saved copy"));
      raw.hidden = true; s.append(raw); s.hidden = !o.at; // the exact reason is for a report, not for the screen
      s.setAttribute("data-warn", k); s.setAttribute("data-last-good", o.at ? hhmm(o.at) : ""); tx.append(s); });
    var b = mk("button", "btn", "Retry"); b.type = "button"; b.setAttribute("data-ownretry", "");
    warnEl.replaceChildren(window.LE_MARK ? window.LE_MARK("fail") : "", tx, b);
  }
  // Ask the failed files again. Every screen that had nothing to show fills itself when its file arrives ("mgr-data"): no page reload.
  var retrying = false;
  function retry(tap) {
    var names = Object.keys(st).filter(function (k) { return (tap ? PRIV : HEAL).test(k) && st[k].err; }); if (!names.length || retrying) return; retrying = true;
    Promise.all(names.map(function (k) { return window.MGRDATA(k, true).catch(function () {}); }))
      .then(function () { retrying = false; if (tap && window.TOAST) TOAST(names.some(function (k) { return st[k].err; }) ? "Still could not load" : "Loaded ✓"); });
  }
  window.addEventListener("online", function () { retry(false); });
  function load(name) {
    var pub = function () { return fetch(name, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw r.status; return r.json(); }); };
    // cost.json is private-only (money): no key means no fetch at all, and never a public fallback.
    if (name === "cost.json" && !key) return Promise.reject(0);
    if (name === "live.json" && !key) return Promise.reject(0); // Claude heartbeat: private, owner only
    if (name === "codex.json" && !key) return Promise.reject(0); // Codex Umbra: the private rulebook, owner only, no public fallback
    if (name === "projects.json" && !key) return Promise.reject(0); // projects map: private, owner only, no public fallback
    if (/^(state|patrol|stages|forecast|vstats|sync|threads|learning|ainews|finds|today)\.json$/.test(name) && !key) return Promise.reject(0); // cockpit files: private, owner only, no public fallback
    if (!key || !/^(plan|pulse|cost|live|projects|codex|state|patrol|stages|forecast|vstats|sync|threads|learning|ainews|finds|today)\.json$/.test(name)) return pub();
    var hd = { Authorization: "Bearer " + key, Accept: "application/vnd.github.raw+json" }; if (tags[name] && vals[name] !== undefined) hd["If-None-Match"] = tags[name];
    return GATE.go("contents/" + name, function () { return fetch("https://api.github.com/repos/" + REPO + "/contents/" + name, { cache: "no-store", headers: hd }); })
      .then(function (r) { if (r.status === 304) { fresh(name); healed(name); note(name, "", true); return vals[name]; } if (!r.ok) { if (window.MGRFAIL) return MGRFAIL(r); throw r.status; } var et = r.headers.get("ETag");
        return r.json().then(function (j) { if (PRIV.test(name) && (!j || typeof j !== "object")) throw "unreadable file"; if (et) tags[name] = et; vals[name] = j; fresh(name); healed(name); note(name, "", true); return j; }, function () { throw "unreadable file"; }); })
      .catch(function (s) { if (s && s.rl) { limit[name] = s.rl; s = s.msg; }
        if (s === 401) signOut(); heal(name, s); if (!PRIV.test(name)) { if (HEAL.test(name)) note(name, typeof s === "string" ? s : why(s)); throw s; }
        var r = typeof s === "string" ? s : why(s);
        bad = s === 401 ? "Key expired or wrong. Make a new one." : s === 404 ? "Key can't see " + REPO + " (or the file isn't there yet)." : "Couldn't load " + name + " (" + r + ").";
        note(name, r); mark();
        if (vals[name] !== undefined) return vals[name]; // last good private copy, never the showcase
        if (memo[name]) delete memo[name]; // nothing good to show: the next ask tries again
        throw s;
      });
  }
  // a book that met a "slow down", or no connection, may be asked again when he opens it later; any other answer stays as it was
  function again(name, s) { if (GATE.till() || typeof s !== "number") delete memo[name]; throw s && s.rl ? s.status : s; }
  // Soulforge's private text files (soul/ in tijori): allow-listed, read-only GET, owner key only, never a public fallback.
  window.MGRSOUL = function (name) {
    if (!key || !/^soul\/(SOUL\.md|decisions\.jsonl|timeline\.md)$/.test(name)) return Promise.reject(0);
    return memo[name] || (memo[name] = GATE.go("contents/" + name, function () { soulAt[name] = Date.now(); return fetch("https://api.github.com/repos/" + REPO + "/contents/" + name, { cache: "no-store", headers: { Authorization: "Bearer " + key, Accept: "application/vnd.github.raw+json" } }); })
      .then(function (r) { if (r.status === 401) signOut(); if (!r.ok) throw r.status; return r.text(); }).catch(function (s) { return again(name, s); }));
  };
  // Asked again while the app stays open (C227): at most once every 5 minutes per file, and the copy on screen stays if the new read fails.
  var soulAt = {}; window.MGRSOUL.again = function (name) { var old = memo[name]; if (old && Date.now() - (soulAt[name] || 0) < 3e5) return old; soulAt[name] = Date.now(); if (GATE.till()) return old || Promise.reject(0); delete memo[name];
    return window.MGRSOUL(name).catch(function (s) { if (old) memo[name] = old; throw s; }); };
  // Codex: Shiv's rulebooks in tijori. Exactly these 4 files, read-only GET, owner key only, never a public fallback.
  window.MGRLAWS = function (name) {
    if (!key || !/^(CONSTITUTION|NEVER-AGAIN|SOULFORGE-LAWS|SECURITY)\.md$/.test(name)) return Promise.reject(0);
    return memo[name] || (memo[name] = GATE.go("contents/" + name, function () { return fetch("https://api.github.com/repos/" + REPO + "/contents/" + name, { cache: "no-store", headers: { Authorization: "Bearer " + key, Accept: "application/vnd.github.raw+json" } }); })
      .then(function (r) { if (r.status === 401) signOut(); if (!r.ok) throw r.status; return r.text(); }).catch(function (s) { return again(name, s); }));
  };
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var row = document.querySelector("header .row"); if (!row || D.on) return;
  var btn = document.createElement("button"); btn.id = "own"; row.prepend(btn);
  var box = document.createElement("div"); box.className = "ownbox"; box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Owner"); document.body.append(box); // its own sheet over any screen: inside the page it was folded away with the list and the button did nothing
  // The shell's layer: Escape and Back close only this panel, focus goes back to the Owner button. The key box is never inside a form, so nothing can submit it.
  var lid = 0;
  function show() { if (lid) return; box.hidden = false; draw(); lid = window.LE.sheet.open([box], hide, btn); (box.querySelector("#ownk") || box.querySelector("[data-own-x]")).focus({ preventScroll: true }); }
  function hide() { if (!lid) return; var i = lid; lid = 0; box.hidden = true; box.replaceChildren(); window.LE.sheet.close(i); } // emptied: a key typed but not used does not stay behind
  function reload() { hide(); setTimeout(function () { location.reload(); }, 120); } // the panel's own history step goes first, so Back is not spent on it after the reload
  document.addEventListener("keydown", function (e) { if (box.hidden) return;
    if (e.key === "Enter" && e.target.id === "ownk") { e.preventDefault(); return save(); }
    if (e.key !== "Tab") return; var f = box.querySelectorAll("button,a[href],input"), a = f[0], z = f[f.length - 1], n = document.activeElement;
    if (!box.contains(n) || n === (e.shiftKey ? a : z)) { e.preventDefault(); (e.shiftKey ? z : a).focus(); } });
  document.addEventListener("pointerdown", function (e) { if (!box.hidden && !box.contains(e.target) && !btn.contains(e.target)) hide(); });
  if (wasOut) { // calm in-page notice instead of a browser popup
    var bar = document.createElement("div"); bar.className = "outbar signed-out"; bar.setAttribute("role", "status");
    var mk = function (tag, cls, txt) { var el = document.createElement(tag); if (cls) el.className = cls; if (txt) el.textContent = txt; return el; };
    var tx = mk("span", "ob-t"); tx.append(mk("b", "", "Signed out for safety"), mk("small", "", "That key no longer works. Unsent letters stay on this device."));
    var nb = mk("button", "btn", "Add new key"); nb.setAttribute("data-newkey", "");
    var xb = mk("button", "ob-x", "✕"); xb.setAttribute("data-obx", ""); xb.setAttribute("aria-label", "Dismiss");
    bar.append(tx, nb, xb);
    box.before(bar);
    bar.onclick = function (e) { if (e.target.closest("[data-newkey]")) { bar.remove(); show(); } else if (e.target.closest("[data-obx]")) bar.remove(); };
  }
  function mark() { if (!btn) return;
    // one look in every mode: a lock + "Owner" (open lock when unlocked; an amber dot when the key needs a check). Inline SVG, no emoji.
    btn.textContent = "Owner"; btn.setAttribute("data-key", key ? (bad ? "check" : "on") : "off"); btn.toggleAttribute("data-bad", !!(key && bad));
    var NS = "http://www.w3.org/2000/svg", sv = document.createElementNS(NS, "svg"), pa = document.createElementNS(NS, "path"); sv.setAttribute("viewBox", "0 0 24 24"); sv.setAttribute("aria-hidden", "true"); sv.setAttribute("class", "le-ic");
    pa.setAttribute("d", key ? "M5 11h14v10H5z M8 11V7a4 4 0 0 1 7.5-2" : "M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4"); sv.appendChild(pa); btn.prepend(sv);
    btn.title = key ? (bad ? "Owner key needs a check: " + bad + ". Tap for details." : "Owner mode: your real plan from the private repo. Tap to lock.") : "Owner sign-in (only Shiv). Visitors see the same app with sample data.";
    btn.setAttribute("aria-label", btn.title);
    if (!box.hidden) { var had = box.contains(document.activeElement); draw(); if (had) box.querySelector("[data-own-x]").focus({ preventScroll: true }); }
  }
  function draw() {
    box.innerHTML = key
      ? "<button class=\"ownx\" type=\"button\" data-own-x aria-label=\"Close\">✕</button><b>Owner mode</b><p>Plan and Pulse come from your private repo " + REPO + ". Ideas and Do next are only shown to you." + (bad ? ' <span class="bad">' + esc(bad) + "</span>" : "") + '</p><p><button class="btn" data-lock>Lock (takes the key off)</button> <button class="btn" data-wipe>Wipe this device</button></p><p data-wipe-say>Lock keeps your notes and unsent letters on this device. Wipe deletes them too.</p>'
      : "<button class=\"ownx\" type=\"button\" data-own-x aria-label=\"Close\">✕</button><b>Owner sign-in</b><p>Visitors see the public showcase. Your real plan, ideas and Do next live in the private repo " + REPO + ".</p>" +
        '<ol><li><a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens/new">Make a key ↗</a>: Fine-grained · Only select repositories: <b>tijori</b> · Contents: <b>Read-only</b> · Issues: <b>Read and write</b> (Ideas chat) · 90 days.</li><li>Paste it here. It stays on this device only.</li></ol>' +
        '<p class="row"><input id="ownk" type="password" autocomplete="off" placeholder="github_pat_…" aria-label="Read-only key"><button class="btn" data-save>Unlock</button></p>';
  }
  btn.onclick = function () { if (lid) hide(); else show(); };
  function save() { var i = box.querySelector("#ownk"), v = (i.value || "").trim(); if (!/^github_pat_[A-Za-z0-9_]{20,}$/.test(v)) { i.setCustomValidity("Use a fine-grained key (starts with github_pat_), tijori only. Classic keys are too powerful."); i.reportValidity(); return; } try { localStorage.setItem(KEY, v); } catch (x) {} reload(); }
  box.addEventListener("input", function (e) { if (e.target.id === "ownk") e.target.setCustomValidity(""); });
  box.onclick = function (e) {
    if (e.target.closest("[data-own-x]")) return hide();
    // Wipe: everything ShivOps keeps on this device. Two taps, because unsent letters and app notes exist nowhere else.
    var wp = e.target.closest("[data-wipe]"); if (wp) { var L = localStorage, say = box.querySelector("[data-wipe-say]");
      if (wp.getAttribute("data-wipe") !== "sure") { var un = 0; try { un = (JSON.parse(L.getItem("mgr-ideas")) || []).filter(function (x) { return !x.sent; }).length; } catch (x) {}
        wp.setAttribute("data-wipe", "sure"); wp.textContent = "Yes, delete for good"; say.textContent = "This deletes the key, app notes, streak, XP and " + (un ? un + " unsent letter" + (un > 1 ? "s" : "") : "any draft") + " from this device. It cannot be undone."; return; }
      try { Object.keys(L).forEach(function (k) { if (/^(mgr|qst|sf|calm)-/.test(k)) L.removeItem(k); }); } catch (x) {} try { sessionStorage.clear(); } catch (x) {} return reload(); }
    if (e.target.closest("[data-lock]")) { try { localStorage.removeItem(KEY); } catch (x) {} reload(); }
    if (e.target.closest("[data-save]")) save();
  };
  mark();
})();
