// Dak (Hindi for "post"; tab id stays "ideas"): ideas, bugs, questions. Screenshots ride inside the issue body as a small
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
//   it retries by itself when the device is back online, on the next page load, and while the app is open after 30 s, 1, 2, then every
//   5 minutes. A refused key or a rate limit is never retried by itself. A letter GitHub refuses (too long) is marked (x.no) and waits for
//   his change; the letters behind it go on.
// - Never lost: the half-written letter is a draft on this device until it is sent; other words after a failed send are a new letter.
// - Never twice: one request in flight at a time, Enter on the same text is a retry of the same note, and a retry first looks
//   whether the earlier try did arrive (same body already in the list) before it posts again.
(function () {
  var root = document.querySelector("[data-ideas]"); if (!root) return;
  var REPO = "novashiv11/tijori", API = "https://api.github.com/repos/" + REPO, Q = "mgr-ideas", key = "";
  try { key = (window.DEMO || {}).on ? "" : localStorage.getItem("mgr-key") || ""; } catch (e) {}
  // unsent notes saved on this device are the owner's own words: read (and so rendered) only with the key. Without it (visitor, demo,
  // a phone after Lock) they stay in storage untouched, never deleted, never put in the page.
  var queue = []; if (key) try { queue = (JSON.parse(localStorage.getItem(Q)) || []).filter(function (x) { return !x.sent; }); } catch (e) {}
  var hist = [], note = "", busy = false, att = "", MIN = 6e4, lastTry = 0, loading = false, boxed = null, failed = false, started = false;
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
  // what went wrong with a picture has its own line (pnote), so a new choice clears it and never hides a message about the letters
  var pnote = "", picks = 0;
  function attach(file) { if (!file) return; var n = ++picks, NO = "Only pictures can be attached", bad = file.type && !/^image\//.test(file.type); pnote = bad ? NO : ""; render(); if (bad) return;
    shrink(file).then(function (d) { if (n !== picks) return; att = d; note = ""; render(); draft(); }, function () { if (n !== picks) return; pnote = file.type ? "Could not use that picture. Try another one, or a smaller screenshot." : NO; render(); }); }
  // Text with any embedded screenshots split out; only strict data:image/jpeg|png URLs ever become an <img>.
  function split(body) {
    var shots = [], text = String(body || "").replace(/!\[[^\]]*\]\(([^)\s]+)\)/g, function (m, u) { if (IMG.test(u)) shots.push(u); return ""; });
    return { text: text.replace(/\n{3,}/g, "\n\n").trim(), shots: shots };
  }
  function pics(shots) { return shots.map(function (u) { return '<img class="ishot" alt="screenshot" src="' + u + '">'; }).join(""); }
  // Render into our own box, so other parts living in #ideas (the Soulforge teaser) are never wiped by a re-render.
  var box = document.createElement("div"); box.className = "ibox"; root.appendChild(box);
  // the ONE raw-HTML sink of Dak (sec S6 budget): every piece of data inside went through esc() or SAFEURL first
  var put = function (el, html) { el.innerHTML = html; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var day = function (s) { return String(s || new Date().toISOString()).slice(0, 10); };
  function keep() { if (!key) return; try { localStorage.setItem(Q, JSON.stringify(queue)); } catch (e) {} } // without the key the saved notes are never touched
  // the half-written letter and its picture live on this device until they are sent: no refresh, update or lost network throws them away
  var DK = "mgr-dak-draft", read = !key, snote = "", sure = null, emptied = false;
  function draft() { if (!key) return; var ta = root.querySelector("#idea"), t = ta ? ta.value : ""; if (boxed && t.trim() === boxed.t) t = "";
    try { if (t || att) localStorage.setItem(DK, JSON.stringify({ t: t, img: att })); else localStorage.removeItem(DK); } catch (e) {} }
  // no-store: a private reply never lands in the browser's disk cache, and an old copy can never hide a new one
  function gh(path, opt) {
    opt = opt || {}; opt.cache = "no-store"; opt.headers = { Authorization: "Bearer " + key, Accept: "application/vnd.github+json" };
    if (opt.body) opt.headers["Content-Type"] = "application/json";
    var post = !!opt.body; return MGRGATE.go(post ? "" : path.split("?")[0], function () { return fetch(API + path, opt); }, post).then(function (r) { if (!r.ok) { if (window.MGRFAIL) return MGRFAIL(r); throw r.status; } return r.json(); });
  }
  // M1: a rate limit is never the key's fault; "can read but not post" is only said for a failed POST (post = true).
  function why(s, post) { if (s === 401 && window.MGRSIGNOUT) window.MGRSIGNOUT(); if (s && s.rl) return '<span data-rl>⏳ ' + esc(s.msg) + ". Your key is fine." + (post ? " Saved here; tap Retry after that." : "") + "</span>" + (post ? "" : AGAIN);
    if (post && no4(s)) return "GitHub did not take this letter, often because it is too long. It will not go by itself. Change it and tap Send.";
    if (!post && (s === 403 || s === 404)) return "Your key can't read Dak. Edit it: Issues → <b>Read and write</b>. <a target=\"_blank\" rel=\"noopener\" href=\"https://github.com/settings/personal-access-tokens\" class=\"dk-key\">Edit key ↗</a>" + AGAIN;
    return s === 401 ? "Key expired or wrong: make a new one (🔑 at the top)." : s === 403 || s === 404 ? 'Your key can read but not post. Edit it: Issues → <b>Read and write</b>. <a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens" class="dk-key">Edit key ↗</a>' : post ? "Offline or GitHub busy. Your letter is safe here and goes by itself when it can." : "Could not reach your letters. They load by themselves when the connection is back."; }
  var AGAIN = ' <button type="button" class="btn" data-dk-again>Retry</button>', no4 = function (s) { return s >= 400 && s < 500 && s !== 401 && s !== 403 && s !== 404; }; // the letter itself was refused, not the key
  function bubble(me, text, meta, extra) {
    var sp = split(text);
    return '<div class="ib ' + (me ? "me" : "cl") + '"><div>' + esc(sp.text).replace(/\n/g, "<br>") + pics(sp.shots) + "</div>" + (meta ? "<small>" + meta + "</small>" : "") + (extra || "") + "</div>";
  }
  // ---------- Dak as a post office: letters that wait on Shiv lie on the counter, the rest stand stamped in the pigeonholes; a tap opens the thread ----------
  // Status is read, never guessed: closed + "not planned"/"parked" = Parked; closed = Shipped (green ONLY when a reply carries a proof
  // token: a commit sha or "proof:"/"gate:"); open + matched to an I-line in QUEUE.md (control.js MGRQ, no extra request) = Queued/Running; else Sent.
  var sheetN = 0, stampSig = "";
  var norm = function (t) { return String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); };
  function qline(i) { var q = window.MGRQ, t = norm(i.title); if (!q || !t) return null;
    return (q.claude || []).filter(function (x) { if (!/^I\d/.test(x.id)) return false; var n = norm(x.t); return n && (n.indexOf(t.slice(0, 30)) === 0 || t.indexOf(n.slice(0, 30)) === 0); })[0] || null; }
  function uniq(rs) { var seen = {}; return (rs || []).slice().reverse().filter(function (c) { var k = String(c.body || "").trim(); return seen[k] ? false : (seen[k] = 1); }).reverse(); } // the same words twice = one reply, the later one: the newest always counts
  function status(i) {
    var rs = uniq(i.replies), all = rs.map(function (c) { return String(c.body || ""); }).join("\n"), v = (all.match(/\bv\d+(?:\.\d+)*\b/g) || []).pop() || "";
    var proof = /\b(?:proof|gate)\s*[:=]\s*\S+/i.test(all) || /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/.test(all);
    if (i.state === "closed") return i.state_reason === "not_planned" || /\bparked\b/i.test(rs.length ? rs[rs.length - 1].body : "") ? { k: "parked", w: "Parked" } : { k: proof ? "shipped" : "shipped-np", w: "Shipped", v: v, proof: proof };
    var q = qline(i); if (q) return q.st === "~" ? { k: "running", w: "Running", v: q.id, q: q } : { k: "queued", w: "Queued", v: q.id, q: q };
    return { k: "sent", w: "Sent" };
  }
  var waiting = function (i) { return i.state !== "closed" && uniq(i.replies).length > 0; }; // Claude answered, the ball is with Shiv
  var PM = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29"/><circle cx="32" cy="32" r="24"/><path d="M-4 20q9-6 18 0t18 0 18 0 18 0M-4 44q9-6 18 0t18 0 18 0 18 0"/></svg>';
  function stamp(s) { return '<span class="dk-pm dk-' + s.k + '" data-stamp="' + s.k + '"' + (s.proof ? ' data-proof="1"' : "") + ">" + PM + "<b>" + s.w + "</b>" + (s.v ? "<small>" + esc(s.v) + "</small>" : "") + (s.k === "shipped-np" ? "<small>no proof</small>" : "") + "</span>"; }
  var mine = function (i) { return i.body ? i.body.replace(/\n*\(from (App Manager|ShivOps)[^)]*\)\s*$/, "") : i.title; };
  var DN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function dayName(d) { var t = new Date(), y = new Date(Date.now() - 864e5), k = function (x) { return x.getFullYear() + "-" + ("0" + (x.getMonth() + 1)).slice(-2) + "-" + ("0" + x.getDate()).slice(-2); };
    if (d === k(t)) return "Today"; if (d === k(y)) return "Yesterday"; var x = new Date(d + "T12:00:00"); return isNaN(x) ? d : DN[x.getDay()] + " " + x.getDate() + " " + MN[x.getMonth()]; }
  // one letter: on the counter it shows Claude's question, in a pigeonhole his own words; the other side is one tap deeper
  function letter(i, s) { var w = waiting(i), rs = uniq(i.replies), r = rs[rs.length - 1];
    return '<article class="dk-card dk-c-' + s.k + (w ? " dk-w" : "") + '" data-dk="' + i.number + '" tabindex="0" role="button" aria-label="Open thread: ' + esc(String(i.title || "").slice(0, 60)) + '">' + stamp(s) +
      bubble(true, mine(i), "") + (r ? bubble(false, r.body, "") : "") + (w ? '<span class="dk-you">Waiting on you</span>' : rs.length ? '<span class="dk-more">' + (rs.length + unread(i)) + (rs.length > 1 ? " replies" : " reply") + "</span>" : "") + "</article>"; }
  function render() {
    var ta0 = box.querySelector("#idea"), draft0 = ta0 ? ta0.value : "", foc = ta0 && document.activeElement === ta0; if (att && !IMG.test(att)) att = "";
    var tray = [], wall = [], sig = [];
    hist.forEach(function (i) { var s = status(i), d = '<h3 class="dk-day">' + dayName(day(i.created_at)) + "</h3>"; sig.push(i.number + s.k + (s.v || ""));
      (waiting(i) ? tray : wall).push('<div class="dk-hole"' + (i.older ? " data-old" : "") + ">" + letter(i, s) + d + "</div>"); });
    stampSig = sig.join(",");
    var un = queue.map(function (x, n) { if (x === boxed) return "";
      return '<article class="dk-card dk-c-unsent">' + '<span class="dk-pm dk-unsent" data-stamp="unsent">' + PM + "<b>Not sent</b></span>" +
        bubble(true, x.t + (x.img && IMG.test(x.img) ? "\n![screenshot](" + x.img + ")" : ""), "", '<span class="dk-row">' + (x.no ? '<button class="btn" data-dk-edit="' + n + '">Change it</button>' : '<button class="btn" data-retry>Retry</button>') + '<button class="btn" data-drop="' + n + '">' + (sure === x ? "Yes, delete it" : "Delete") + '</button></span>') + "</article>"; }).join("");
    var kept = [snote, queue.some(function (x) { return x.no; }) ? why(422, true) : ""].filter(Boolean).join(" ");
    var st = !boxed ? "" : busy && !boxed.no ? '<p class="istat" role="status">sending…</p>' : failed || boxed.no ? '<p class="istat bad" role="status"><b>' + (boxed.no ? "not sent" : "not sent · retry") + '</b> ' + (boxed.no ? "" : '<button class="btn" type="button" data-retry>Retry</button> ') + '<button class="btn" type="button" data-unbox aria-label="Stop trying to send this note, keep the text">Cancel</button></p>' : "";
    var spare = ""; for (var k = wall.length, two = Math.max(4, k + k % 2); k < 4 || k % 4; k++) spare += '<div class="dk-hole dk-void' + (k < two ? "" : " dk-wide") + '" aria-hidden="true"></div>';
    put(box, '<div class="ichat dk-stream" aria-live="polite">' + (un || tray.length ? '<div class="dk-tray">' + un + tray.join("") + "</div>" : "") +
      '<div class="dk-wall">' + (hist.length ? "" : '<p class="psub dk-empty">' + (read ? "No notes yet. Say anything below." : note ? "Your letters are not loaded yet." : "Loading your letters…") + "</p>") + wall.join("") + spare + (more || pages > lists.length && lists.length ? '<button type="button" class="btn" data-older style="grid-column:1/-1;justify-self:center;min-height:44px;padding:0 20px;background:#1B1F2A;color:#F3EFE6;border:1px solid #2C3140"' + (pages > lists.length ? " disabled>Loading older letters\u2026" : ">Older letters") + "</button>" : "") + "</div></div>" +
      '<div class="dk-dock">' + (note ? '<p class="inote">' + note + "</p>" : "") + (pnote ? '<p class="inote" role="status" data-dk-pic>' + pnote + "</p>" : "") + (kept && queue.length ? '<p class="inote" data-dk-kept>' + kept + "</p>" : "") + st +
      (att ? '<div class="iatt"><img alt="screenshot preview" src="' + att + '"><span>Screenshot attached · sent as a bug</span><button class="btn" type="button" data-unatt aria-label="Remove screenshot">Remove</button></div>' : "") +
      '<form class="isend"><input type="file" accept="image/*" id="ifile" hidden><button class="btn iclip" type="button" data-clip aria-label="Attach a screenshot"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11l-8 8a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8"/></svg></button><textarea id="idea" rows="1" placeholder="Tell Claude" aria-label="Note for Claude. Saved instantly to your private repo; Claude answers next session."' + (busy && boxed && !boxed.no ? " readonly" : "") + '></textarea><button class="btn dk-send" ' + (busy ? "disabled" : "") + ">Send</button></form></div>");
    var ta = box.querySelector("#idea"); if (ta && draft0) ta.value = draft0; if (ta && foc) ta.focus(); grow(ta);
    if (sheetN) openSheet(sheetN); if (window.MGRFRESH) MGRFRESH.tick(); fit();
  }
  // the room fills the screen, so the write box sits in thumb reach even with few letters
  // the box grows with the letter, up to about eight lines
  function grow(ta) { if (!ta) return; ta.style.height = "auto"; ta.style.height = Math.min(176, Math.max(48, ta.scrollHeight + 2)) + "px"; }
  function fit() { if (document.body.dataset.tab === "ideas") root.style.minHeight = "calc(100vh - " + Math.round(root.getBoundingClientRect().top + scrollY) + "px - var(--le-bottom))"; }
  addEventListener("resize", fit); document.addEventListener("mgr-tab", fit);
  // the thread sheet: his words, what the engine understood (the QUEUE.md line it became), queue id, status history. Built on tap, removed on close.
  // It sits on the shared layer (LE.sheet), so the X, Escape and Back each close only it, and the focus goes back to the card.
  var sheet = null, layer = 0;
  var allR = 0; // the letter whose older replies are open
  function gone() { allR = 0; if (sheet) { sheet.remove(); sheet = null; } layer = 0; sheetN = 0; document.documentElement.classList.remove("dk-on"); }
  function closeSheet() { var id = layer; gone(); if (id) LE.sheet.close(id); }
  var XBAR = '<div class="dk-sh"><button type="button" class="dk-x" data-dkclose aria-label="Close thread"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  var opener = null; // the card he tapped: a tap gives it no focus on a phone
  function shell() { if (!sheet) { var from = document.activeElement; sheet = document.createElement("div"); sheet.className = "dk-sheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); sheet.setAttribute("aria-label", "Thread"); root.appendChild(sheet); layer = LE.sheet.open([], gone, opener || from); opener = null; }
    document.documentElement.classList.add("dk-on"); }
  function openSheet(n) {
    var i = hist.filter(function (h) { return h.number === n; })[0]; if (!i) return closeSheet();
    var s = status(i), q = qline(i), rs = uniq(i.replies), hid = allR === n ? unread(i) : unread(i) + Math.max(0, rs.length - SHOW), H = [[i.created_at, "Sent from ShivOps"]]; if (allR !== n) rs = rs.slice(-SHOW);
    var sb = sheetN === n && sheet && sheet.querySelector(".dk-sb"), y = sb ? sb.scrollTop : 0, yh = sb ? sb.scrollHeight : 0;
    if (q) H.push(["", (q.st === "~" ? "Running as " : "Queued as ") + q.id]);
    rs.forEach(function (c) { H.push([c.created_at, "Claude replied"]); }); if (i.closed_at) H.push([i.closed_at, s.w + (s.v ? " " + s.v : "")]);
    shell(); sheetN = n;
    put(sheet, XBAR + "<h3>Thread</h3>" + stamp(s) + "</div>" +
      '<div class="dk-sb"><h4>You said</h4>' + bubble(true, mine(i), dayName(day(i.created_at))) +
      "<h4>What the engine understood</h4>" + (q ? '<p class="dk-u"><b class="dk-qid">' + esc(q.id) + "</b> " + esc(q.t) + "</p>" : '<p class="dk-u dk-q0">Not in the queue yet. Claude reads it next session.</p>') +
      (rs.length ? "<h4>Replies</h4>" + (hid ? '<button type="button" class="btn" data-dkold="' + n + '" style="min-height:44px;align-self:flex-start;background:#1B1F2A;color:#F3EFE6;border:1px solid #2C3140"' + (rbusy ? " disabled" : "") + ">" + (rbusy ? "Loading\u2026" : rfail === n ? "Could not load them. Try again" : hid + (hid > 1 ? " older replies" : " older reply")) + "</button>" : "") + rs.map(function (c) { return bubble(false, c.body, "Claude · " + dayName(day(c.created_at))); }).join("") : "") +
      '<h4>Status history</h4><ol class="dk-hist">' + H.map(function (h) { return "<li><b>" + esc(h[1]) + "</b><small>" + (h[0] ? esc(dayName(day(h[0]))) : "in Claude's queue") + "</small></li>"; }).join("") + "</ol>" +
      (SAMPLE ? "" : '<a class="btn dk-gh" target="_blank" rel="noopener" href="https://github.com/' + REPO + "/issues/" + (+i.number) + '">Open on GitHub</a>') + "</div>"); // a made-up letter has no page to open
    var x = sheet.querySelector(".dk-x"); if (x && document.activeElement !== x) x.focus({ preventScroll: true });
    if (sb) { sb = sheet.querySelector(".dk-sb"); sb.scrollTop = y + (grew ? sb.scrollHeight - yh : 0); } grew = false; // a repaint keeps his place; older replies open above what he reads
  }
  // Replies come oldest first from GitHub, 100 to a page. The last page is asked, so the newest is always here; earlier pages only on a tap.
  var SHOW = 5, RP = 100, rbusy = false, rfail = 0, grew = false;
  function unread(i) { return i.rpage > 1 ? (i.rpage - 1) * RP : 0; }
  function replies(i, pg) { return gh("/issues/" + i.number + "/comments?per_page=" + RP + (pg > 1 ? "&page=" + pg : "")); }
  function olderReplies(n) { var i = hist.filter(function (h) { return h.number === n; })[0]; if (!i || rbusy) return; rfail = 0; grew = true;
    if (allR !== n && uniq(i.replies).length > SHOW || !(i.rpage > 1)) { allR = n; return openSheet(n); }
    rbusy = true; grew = false; openSheet(n); replies(i, i.rpage - 1).then(function (cs) { i.replies = cs.concat(i.replies); i.rpage--; allR = n; grew = true; }, function () { rfail = n; }).then(function () { rbusy = false; if (sheetN === n) openSheet(n); }); }
  // "Decisions for you": the QUEUE.md lines that are Shiv's (control.js MGRQ.you; no extra request), as a pile of letters with big buttons.
  // Open = the line's own https link; Answer = puts "S16: " in the composer (the existing send, nothing new on the network); Next = the next card.
  // short human line for a decision title (shared rule: say.js MGRSAY when present): first clause, max 60 chars at a word boundary
  var W0 = window; W0.MGRSAY = W0.MGRSAY || function (t) { var s = String(t || "").replace(/\s+/g, " ").trim(), c = s.split(/: | \(|; /)[0] || s;
    if (c.length <= 60) return c; var k = c.slice(0, 61).lastIndexOf(" "); return c.slice(0, k > 20 ? k : 60).replace(/[,.;:-]+$/, "") + "…"; };
  var dec = document.createElement("section"); dec.className = "dk-dec"; dec.setAttribute("aria-label", "Decisions for you"); root.insertBefore(dec, box);
  var sign = document.createElement("div"); sign.className = "dk-head"; root.insertBefore(sign, dec);
  put(sign, '<h2>Dak</h2><small class="fresh" data-age-of="dak" data-age-word="checked"></small>');
  var decSig = null, decTop = 0;
  // the letters lie on one pile: the top one is readable, two edges show under it; Skip puts the top one at the bottom
  function pile() { var cs = dec.querySelectorAll(".dk-dc"); [].forEach.call(cs, function (c, n) { c.setAttribute("data-pos", Math.min(3, (n - decTop % cs.length + cs.length) % cs.length)); }); }
  function openDec(id) { var x = ((window.MGRQ || {}).you || []).filter(function (y) { return y.id === id; })[0]; if (!x) return; sheetN = 0; shell();
    var cutUp = function (t) { return String(t || "").split(/;\s+| · /).map(function (p) { return p.trim(); }).filter(Boolean).map(function (p) { return "<li><b>" + esc(p) + "</b></li>"; }).join(""); };
    put(sheet, XBAR + '<h3>For you</h3></div><div class="dk-sb"><h4>What it asks</h4><div class="ib me"><div>' + esc(x.t) + "</div></div>" + (x.note ? '<h4>Notes</h4><ol class="dk-hist">' + cutUp(x.note) + "</ol>" : "") +
      '<div class="dk-dbtn"><button type="button" class="btn dk-ans" data-dkans="' + esc(x.id) + '">Answer</button></div></div>'); sheet.querySelector(".dk-x").focus(); }
  function decisions() {
    var q = window.MGRQ, you = q ? q.you || [] : null, qs = window.MGRQSTATE || {}, lost = !!key && !q && !qs.ok && !!qs.why && qs.why !== "not loaded yet", sg = JSON.stringify([you, lost, !!qs.at, !!W0.MGRYOU]); // lost: the first read failed; control.js asks again by itself, and its answer repaints this
    if (sg === decSig) return; decSig = sg;
    if (lost) { put(dec, '<h3 class="dk-dh">Decisions for you <small role="status" data-dk-lost>Your decisions are not loaded yet</small></h3>'); dec.hidden = false; return; }
    if (!you || !you.length) { put(dec, you ? '<h3 class="dk-dh">Counter <small>no decision waits for you</small></h3>' : ""); dec.hidden = !you; return; }
    dec.hidden = false;
    put(dec, '<h3 class="dk-dh">Decisions for you <small>' + you.length + ' waiting <span class="fresh" data-age-of="queue" data-age-word="updated"></span></small></h3><div class="dk-swipe">' +
      you.map(function (x, n) { var link = x.link && /^https:\/\//.test(x.link) ? SAFEURL(x.link) : "", t = esc(W0.MGRYOU ? W0.MGRYOU(x) : W0.MGRSAY(x.t));
        return '<div class="dk-dc" tabindex="-1" data-dkdec="' + esc(x.id) + '">' + (link ? '<a class="dk-dt" target="_blank" rel="noopener" href="' + esc(SAFEURL(link)) + '">' + t + "</a>" : '<p class="dk-dt">' + t + "</p>") +
        '<div class="dk-dbtn"><button type="button" class="btn dk-ans" data-dkans="' + esc(x.id) + '">Answer</button>' + (you.length > 1 ? '<button type="button" class="btn dk-skip" data-dknext="' + n + '">Skip</button>' : "") + "</div></div>"; }).join("") + "</div>"); pile();
    if (window.MGRFRESH) MGRFRESH.tick();
  }
  document.addEventListener("mgr-queue", decisions); document.addEventListener("mgr-queue-state", decisions); addEventListener("load", decisions); decisions(); // load: the titles come from projects.js, which loads later
  root.addEventListener("click", function (e) {
    var a = e.target.closest("[data-dkans]"); if (a) { closeSheet(); var ta = root.querySelector("#idea"); if (ta) { ta.value = a.dataset.dkans + ": " + ta.value.replace(/^[A-Z]\d+[a-z]?:\s*/, ""); ta.focus(); draft(); } return; }
    if (e.target.closest("[data-dknext]")) { decTop++; pile(); var t = dec.querySelector('[data-pos="0"] .dk-skip'); if (t) t.focus({ preventScroll: true }); return; }
    var c = e.target.closest("[data-dkdec]"); if (c && !e.target.closest("a,button")) { opener = c; openDec(c.dataset.dkdec); } });
  // a queue change only repaints when a stamp really changed (a 304 / same QUEUE.md repaints nothing)
  document.addEventListener("mgr-queue", function () { var was = stampSig, now = hist.map(function (i) { var s = status(i); return i.number + s.k + (s.v || ""); }).join(","); if (now !== was) render(); });
  document.addEventListener("mgr-day", function () { if (hist.length) render(); }); // "Today" on a letter is "Yesterday" after midnight
  document.addEventListener("mgr-tab", function (e) { if (sheet && e.detail !== "ideas") closeSheet(); });
  // Letters come 20 to a page, newest first. Page 1 is always asked; "Older letters" adds one page at a time, and an open page is asked again with its own tag (a 304 is free).
  var PER = 20, pages = 1, lists = [], tags = [], more = false, again = false;
  function list(pg) { // null = 304: nothing changed since the last answer
    var hd = { Authorization: "Bearer " + key, Accept: "application/vnd.github+json" }; if (tags[pg]) hd["If-None-Match"] = tags[pg];
    return MGRGATE.go("issues", function () { return fetch(API + "/issues?labels=idea&state=all&per_page=" + PER + (pg ? "&page=" + (pg + 1) : ""), { cache: "no-store", headers: hd }); }).then(function (r) {
      if (r.status === 304) return null; if (!r.ok) { if (window.MGRFAIL) return MGRFAIL(r); throw r.status; } var et = r.headers.get("ETag") || "";
      return r.json().then(function (j) { return { et: et, list: j }; });
    });
  }
  // Visitor + demo (no key): the same post office filled with a made-up sample, stamped by #ideas[data-sample]. No request, nothing is sent.
  var SAMPLE = !key;
  function sampleHist() { var t = Date.now(), at = function (d, h) { return new Date(t - d * 864e5 - (h || 0) * 36e5).toISOString(); };
    var r = function (b, d) { return { body: b, created_at: at(d) }; };
    return [
      { number: 9004, title: "Sample: dark mode for the map", body: "Sample: could the map have a dark mode for night?", created_at: at(0, 2), state: "open", replies: [r("Sample reply: yes, it can follow the phone setting. Want it on by default?", 0)] },
      { number: 9003, title: "Sample: the add button is hard to reach", body: "Sample: the add button is hard to reach with one thumb.", created_at: at(1, 3), state: "closed", closed_at: at(0, 20), replies: [r("Sample reply: moved it to the bottom. proof: sample-gate", 1)] },
      { number: 9002, title: "Sample: a weekly summary", body: "Sample: a short weekly summary every Sunday?", created_at: at(1, 5), state: "open", replies: [] },
      { number: 9001, title: "Sample: sound on every alert", body: "Sample: a sound on every alert.", created_at: at(3), state: "closed", state_reason: "not_planned", closed_at: at(2), replies: [r("Sample reply: parked, alerts stay quiet for now.", 2)] }
    ]; }
  function load() {
    if (!key) { if (SAMPLE && !hist.length) { hist = sampleHist(); root.setAttribute("data-sample", ""); } return render(); } if (loading) { again = true; return; } loading = true; again = false; lastTry = Date.now(); var bad = 0, ask = []; for (var g = 0; g < pages; g++) ask.push(g);
    Promise.all(ask.map(list)).then(function (as) {
      if (!as.some(Boolean)) return false;
      var raw = as.map(function (a, k) { return a ? a.list : lists[k]; }), seen = {}, nh = [], was = {}; hist.forEach(function (h) { was[h.number] = h; });
      raw.forEach(function (l, k) { l.forEach(function (i) { if (i.pull_request || seen[i.number]) return; seen[i.number] = 1; i.older = k > 0; nh.push(i); }); });
      return Promise.all(nh.filter(function (i) { return i.comments; }).map(function (i) {
        var w = was[i.number], pg = Math.ceil(i.comments / RP); if (w && w.replies && !w.old && w.updated_at && w.updated_at === i.updated_at && w.comments === i.comments) { i.replies = w.replies; i.rpage = w.rpage; return; } // the same letter as before: not asked again
        return replies(i, pg).then(function (cs) { i.replies = cs; i.rpage = pg; i.old = 0; }).catch(function (s) { bad = s || 1; if (w && w.replies) { i.replies = w.replies; i.rpage = w.rpage; } i.old = 1; }); // keep the replies already shown
      })).then(function () { hist = nh; lists = raw; more = raw[raw.length - 1].length >= PER; if (bad) { tags = []; throw { replies: bad }; } as.forEach(function (a, k) { if (a) tags[k] = a.et; }); return true; });
    }).then(function (changed) { loading = false; if (again) setTimeout(load, 0); var first = !read; read = true; if (window.MGRFRESH) MGRFRESH.mark("dak"); if (changed || note || first) { note = ""; render(); } if (!started) { started = true; flush(); } })
      .catch(function (s) { loading = false; again = false; pages = Math.max(1, lists.length); refused = s === 401 || s === 403 || s === 404; if (window.MGRFRESH && MGRFRESH.miss) MGRFRESH.miss("dak");
        var n = s && s.replies ? (s.replies === 401 ? why(401) : s.replies.rl ? why(s.replies) : "Couldn't load Claude's replies. Trying again in a minute.") : why(s); note = n; render(); // the list itself did load: show it, with the note
        if (!started) { started = true; flush(); } });
  }
  // the once-a-minute rule: only the owner, only on a visible, online page, while Dak is the open tab, or on any screen as long as the letters never
  // loaded (the World shows "Dak: Not loaded" and must heal by itself). A refused key or a missing repo is not asked again from another screen.
  var refused = false;
  function check() { if (key && (document.body.dataset.tab === "ideas" || !read && !refused) && !document.hidden && navigator.onLine !== false && Date.now() - lastTry >= MIN) {
    if (!MGRGATE.shut("issues")) return load(); if (window.MGRFRESH && MGRFRESH.miss && !MGRFRESH.missed("dak")) MGRFRESH.miss("dak"); } } // GitHub said wait, or no: the letters stay, their "checked" time grows old in the open
  // true when this exact note is already in the repo (an earlier try did arrive although its answer was lost)
  function arrived(x) { var b = body(x); return list0().then(function (l) { var hit = l.filter(function (i) { return !i.pull_request && String(i.body || "").replace(/\r\n/g, "\n") === b; })[0]; return hit || null; }); }
  function list0() { return MGRGATE.go("issues", function () { return fetch(API + "/issues?labels=idea&state=all&per_page=20", { cache: "no-store", headers: { Authorization: "Bearer " + key, Accept: "application/vnd.github+json" } }); }, true).then(function (r) { if (!r.ok) { if (window.MGRFAIL) return MGRFAIL(r); throw r.status; } return r.json(); }); }
  function shotOf(x) { return x.img && IMG.test(x.img) ? x.img : ""; }
  function body(x) { var shot = shotOf(x); return x.t + (shot ? "\n\n![screenshot](" + shot + ")" : "") + "\n\n(from ShivOps, " + day(x.d) + ")"; }
  // tapped = the letter he just sent himself; without it the first letter that GitHub has not refused, and never before a "slow down" ends
  function flush(tapped) {
    if (!key || busy || !queue.length) return;
    var x = tapped || queue.filter(function (q) { return !q.no; })[0]; if (!x) return; if (!tapped && MGRGATE.till()) return again_();
    delete x.no; busy = true; failed = false; if (boxed && boxed !== x && !boxed.no) boxed = null;
    var again = !!x.tried, shot = shotOf(x); x.tried = 1; keep(); if (boxed) render();
    (again ? arrived(x) : Promise.resolve(null)).then(function (hit) {
      return hit || gh("/issues", { method: "POST", body: JSON.stringify({ title: (x.t.split("\n")[0] || "Screenshot bug report").slice(0, 70), body: body(x), labels: shot ? ["idea", "bug"] : ["idea"] }) });
    }).then(function (i) {
        var n = queue.indexOf(x); if (n > -1) queue.splice(n, 1); keep(); if (!hist.some(function (h) { return h.number === i.number; })) hist.unshift(i); note = snote = ""; tries = 0; busy = false;
        if (boxed === x) { boxed = null; var ta = root.querySelector("#idea"); if (ta && ta.value.trim() === x.t) ta.value = ""; draft(); } // GitHub confirmed: only now the box is cleared
        render(); flush(); })
      .catch(function (s) { busy = false; failed = true; snote = why(s, true); if (no4(s)) { x.no = 1; x.tried = 0; snote = ""; keep(); } render(); if (x.no) flush(); else again_(s); });
  }
  // a letter that did not go is tried again by itself: 30 s, 1, 2, then every 5 minutes, only online. A refused key or a rate limit waits for his tap.
  var tries = 0, tm = 0;
  function again_(s) { clearTimeout(tm); if (s && s.rl || s >= 400 && s < 500) return; tm = setTimeout(function () { if (!queue.length || busy) return; if (navigator.onLine === false) return again_(s); flush(); }, Math.max(MGRGATE.till() - Date.now() + 500, Math.min(3e5, 3e4 * Math.pow(2, tries++)))); }
  // the box after a letter that did not go: a changed wording is still that letter; other words are a new one, and the first stays in the tray
  function same(a, b) { return near(a, b) * 2 >= a.length; }
  function near(a, b) { if (emptied) return -1; var n = Math.min(a.length, b.length), i = 0, j = 0; while (i < n && a[i] === b[i]) i++; while (j < n - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; return i + j; }
  function send() { pnote = "";
    var ta = root.querySelector("#idea"), v = ta.value.trim();
    if (SAMPLE) { note = "Sample: notes here are not sent anywhere. The real Dak is Shiv\u2019s own."; return render(); }
    if (busy) return; // one send at a time: a second Enter never makes a second note
    if (boxed && queue.indexOf(boxed) > -1 && (!v && !att || same(boxed.t, v) || boxed.no && v && near(boxed.t, v) * 5 >= v.length * 4)) { // a refused letter cut short is still that letter
      if (v && v !== boxed.t) { boxed.t = v; boxed.tried = 0; } if (att) { boxed.img = att; att = ""; } keep(); draft(); return flush(boxed); } // same note, tried again
    boxed = null;
    if (!v && !att) return;
    var x = { t: v, d: new Date().toISOString() }; if (att) x.img = att; att = "";
    queue.unshift(x); boxed = x; emptied = false; keep(); draft(); render(); flush(x);
  }
  root.addEventListener("input", function (e) { if (e.target.id !== "idea") return; if (!e.target.value.trim()) emptied = true; grow(e.target); draft(); });
  root.addEventListener("submit", function (e) { e.preventDefault(); send(); });
  root.addEventListener("keydown", function (e) { var cd = e.target.closest && e.target.closest("[data-dk]"); if (cd && e.target === cd && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); return openSheet(+cd.dataset.dk); }
    if (e.target.id === "idea" && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  root.addEventListener("change", function (e) { if (e.target.id === "ifile") { attach(e.target.files[0]); e.target.value = ""; } });
  // a picture dropped anywhere in Dak goes to the letter box (the browser would leave the app and show the file instead)
  var files = function (e) { return [].indexOf.call((e.dataTransfer || {}).types || [], "Files") > -1; };
  root.addEventListener("dragover", function (e) { if (files(e)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } });
  root.addEventListener("drop", function (e) { if (files(e)) { e.preventDefault(); attach(e.dataTransfer.files[0]); } });
  root.addEventListener("paste", function (e) { var it = [].slice.call((e.clipboardData || {}).items || []).filter(function (i) { return /^image\//.test(i.type); })[0]; if (it) { e.preventDefault(); attach(it.getAsFile()); } });
  root.addEventListener("click", function (e) {
    if (e.target.closest("[data-dkclose]")) return closeSheet(); var od = e.target.closest("[data-dkold]"); if (od) return olderReplies(+od.dataset.dkold);
    if (e.target.closest("[data-older]")) { if (pages === lists.length) { pages++; render(); load(); } return; }
    var cd = e.target.closest("[data-dk]"); if (cd && !e.target.closest("a,button,img")) { opener = cd; return openSheet(+cd.dataset.dk); }
    if (e.target.closest("[data-clip]")) return root.querySelector("#ifile").click();
    if (e.target.closest("[data-unatt]")) { att = pnote = ""; picks++; render(); return draft(); }
    if (e.target.closest("[data-retry]")) { if (boxed && !boxed.no) return send(); return flush(queue.filter(function (q) { return !q.no; })[0]); }
    if (e.target.closest("[data-dk-again]")) return load();
    // Change it: the refused words go back into the write box. Words already standing there are never written over.
    var ed = e.target.closest("[data-dk-edit]"); if (ed) { var ex = queue[+ed.dataset.dkEdit], tb = root.querySelector("#idea"); if (!ex) return; if (tb.value.trim() && !(boxed && tb.value.trim() === boxed.t) || att) { pnote = "Send or clear the words in the box first."; return render(); }
      boxed = ex; pnote = ""; emptied = false; tb.value = ex.t; render(); draft(); return root.querySelector("#idea").focus(); }
    if (e.target.closest("[data-unbox]")) { var n = queue.indexOf(boxed); if (n > -1 && !busy) { queue.splice(n, 1); keep(); } boxed = null; failed = false; note = snote = ""; render(); return draft(); }
    var d = e.target.closest("[data-drop]"); if (d) { var dx = queue[+d.dataset.drop]; if (sure !== dx) { sure = dx; return render(); } sure = null; queue.splice(queue.indexOf(dx), 1); keep(); render(); } });
  window.addEventListener("online", function () { flush(); check(); }); // back online: one try, not a loop
  if (key) try { var kept = JSON.parse(localStorage.getItem(DK)); if (kept) { if (IMG.test(kept.img)) att = kept.img; render(); var t0 = root.querySelector("#idea"); if (t0) { t0.value = String(kept.t || ""); grow(t0); } } } catch (e) {}
  load();
  if (key) { setInterval(check, 5e3); document.addEventListener("mgr-tab", check); document.addEventListener("visibilitychange", check); }
  // sync beacon saw a new commit while Dak is open: Claude may have answered, look again (same once-a-minute rule, never in the background)
  if (key && window.MGRSYNC && MGRSYNC.on) MGRSYNC.on(check);
})();
