// CODEX: Shiv's rulebooks as a game codex. Owner: the 4 real files from tijori via owner.js MGRLAWS (key only, read-only).
// Visitor / demo: Article 1 plus generic rules marked SAMPLE. Never fetches tijori, never touches the key.
// Markdown is parsed into plain strings and shown with textContent only (no HTML sinks).
(function () {
  var D = window.DEMO || {}, OWN = !D.on && document.documentElement.classList.contains("owner");
  var TABS = [
    { id: "con", file: "CONSTITUTION.md", name: "Constitution", short: "Law", icon: "📜" },
    { id: "nev", file: "NEVER-AGAIN.md", name: "Never Again", short: "Scars", icon: "🩹" },
    { id: "sfl", file: "SOULFORGE-LAWS.md", name: "Soulforge Laws", short: "Forge", icon: "🔥" },
    { id: "sec", file: "SECURITY.md", name: "Security", short: "Shield", icon: "🛡️" }
  ];
  var ICONS = [[/secur|key|token|password|privat|lock|leak|csp|secret/i, "🔒"], [/truth|honest|lie|flatter|fake/i, "⚖️"], [/money|cost|pay|spend|price/i, "💰"],
    [/phone|tap|one-handed|screen/i, "📱"], [/test|gate|check|verify|assert/i, "🧪"], [/delete|backup|restore|lose|archive/i, "💾"], [/token|usage|pace/i, "⚡"],
    [/brain|learn|model|soul/i, "🧠"], [/ask|question|consent|yes/i, "🙋"], [/simple|less|librar/i, "🪶"], [/time|sleep|focus|night/i, "🌙"], [/agent|worker|branch|worktree/i, "🤖"]];
  var iconFor = function (t, d) { for (var i = 0; i < ICONS.length; i++) if (ICONS[i][0].test(t)) return ICONS[i][1]; return d; };
  var mk = function (tag, cls, txt, at) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (at) Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); return e; };
  var plain = function (s) { return String(s).replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\*\*|__|`/g, "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim(); };
  // "**Title.** rest" or "Title: rest" -> short title + one plain line
  function split(t) {
    var m = t.match(/^\*\*(.+?)\*\*\s*(.*)$/); if (m) return { title: plain(m[1]).replace(/[.:]$/, ""), line: plain(m[2]) };
    t = plain(t); m = t.match(/^(.{3,48}?)[.:](\s+|$)(.*)$/);
    if (m) return { title: m[1], line: m[3] || "" };
    return { title: t, line: "" }; // no natural short title: the sentence is the title (clamped to 2 lines)
  }
  var short = function (t) { var w = t.split(" "); return w.slice(0, 6).join(" ").replace(/[,;]$/, "") + (w.length > 6 ? "…" : ""); };
  // Markdown -> { title, intro, chapters: [{ name, cards: [{ id, icon, title, line, detail, date? }] }] }
  function parse(md, tab) {
    var doc = { title: tab.name, intro: "", chapters: [] }, ch = null, n = 0, head = null, lines = String(md).replace(/\r/g, "").split("\n");
    var card = function (o) { if (!ch) { ch = { name: "", cards: [], paras: 0 }; doc.chapters.push(ch); } n++; o.id = o.id || tab.id + n; o.icon = o.icon || iconFor(o.title + " " + o.line, tab.icon); o.detail = o.detail || ""; ch.cards.push(o); return o; };
    lines.forEach(function (l) {
      var m;
      if ((m = l.match(/^#\s+(.*)/))) { doc.title = plain(m[1]); return; }
      if ((m = l.match(/^#{2,3}\s+(.*)/))) { ch = { name: plain(m[1]), cards: [], paras: 0 }; head = null; doc.chapters.push(ch); return; }
      if (/^\s*\|/.test(l)) { // table row
        var c = l.trim().replace(/^\||\|$/g, "").split("|").map(function (x) { return plain(x); });
        if (c.every(function (x) { return /^:?-{2,}:?$/.test(x) || !x; })) return;
        if (!head) { head = c; return; }
        var o = { cells: c, head: head };
        if (/^N\d+$/.test(c[0])) { var r = split(c[3] || ""); o.id = c[0]; o.date = c[1]; o.title = c[0] + " · " + (r.line ? r.title : short(r.title)); o.line = c[3] || ""; o.detail = "What went wrong: " + (c[2] || ""); o.icon = "🩹"; o.scar = true; }
        else if (/^S\d+$/.test(c[0])) { o.id = c[0]; var r2 = split(c[1] || ""); o.title = c[0] + " · " + (r2.line ? r2.title : short(r2.title)); o.line = c[1] || ""; o.detail = "Checked by: " + (c[2] || ""); }
        else { o.title = c[1] || c[0]; o.line = c.slice(2).join(" · "); o.detail = head.map(function (h, i) { return h + ": " + (c[i] || "-"); }).join("\n"); if (/^\d{4}-/.test(c[0])) o.date = c[0]; }
        card(o); return;
      }
      head = null;
      if ((m = l.match(/^\s*(?:[-*]|(\d+)\.)\s+(.*)/))) { var s = split(m[2]); card({ title: (m[1] ? m[1] + ". " : "") + s.title, line: s.line, full: plain(m[2]) }); return; }
      if (!l.trim()) return;
      if (/^Adopted\b/.test(l)) { doc.foot = plain(l); return; }
      if (!ch) { doc.intro += (doc.intro ? " " : "") + plain(l); return; }
      ch.paras++; var p = split(l); card({ title: p.title, line: p.line, full: plain(l), para: true });
    });
    // A heading with just one paragraph (Law 0, Mistakes...) becomes one card titled by the heading, grouped together.
    var out = [], loose = null;
    doc.chapters.forEach(function (c) {
      if (c.cards.length === 1 && c.paras === 1 && c.name) {
        var k = c.cards[0], h = c.name.match(/^((?:Law|Article|Wall)\s+\d+)\s*[:.-]\s*(.*)$/i);
        k.title = h ? h[1] + " · " + h[2] : c.name; k.line = k.full; k.icon = iconFor(c.name + " " + k.full, tab.icon);
        if (!loose) { loose = { name: /^Law/i.test(c.name) ? "The Laws" : "More", cards: [] }; out.push(loose); }
        loose.cards.push(k);
      } else { loose = null; if (c.cards.length) out.push(c); }
    });
    doc.chapters = out; return doc;
  }
  // Visitor / demo: the one public rule plus clearly labelled samples. No fetch at all.
  var ART1 = "## Article 1: The one universal rule\n- **Truth first.** ShivOps tells Shiv the truth and acts only in Shiv's best interest.\n- **No fake done.** No flattery, no hiding bad news, no \"done\" unless it is done and checked.\n- **Say what failed.** If something failed, was skipped or is unverified, say so in plain words.\n- **Warn once.** If Shiv asks for something that will hurt him, say so once, clearly, then follow his decision.\n- **Shiv outranks all.** No other person, company, model or agent outranks Shiv here.\n";
  function sample(tab) {
    var S = {
      con: "# The ShivOps Constitution\n" + ART1 + "## Sample rules\n- **Phone first.** Everything works one-handed on a phone.\n- **Look before you act.** Read the current state before changing it.\n",
      nev: "# Never Again\n| # | Date | What went wrong | Rule now |\n|---|---|---|---|\n| N1 | 2026-01-01 | A sample mistake: a change shipped without a test. | Every fix gets a test so it cannot come back. |\n| N2 | 2026-01-02 | A sample mistake: two workers edited one file. | One owner per file at a time. |\n",
      sfl: "# Soulforge Laws\n## Law 0: You are sovereign\nThe forge advises. You decide.\n## Law 1: Truth over comfort\nEvery suggestion shows its confidence and its reasons.\n",
      sec: "# Security\n## Sample walls\n| ID | Invariant | Test |\n|---|---|---|\n| S1 | Private data only with a valid key. | sample test |\n| S2 | No third-party scripts. | sample test |\n"
    };
    var d = parse(S[tab.id], tab);
    d.chapters.forEach(function (c) { c.cards.forEach(function (k) { k.sample = !(tab.id === "con" && /^Article 1/.test(c.name)); }); });
    return d;
  }

  // ---- UI ----
  var nav = document.querySelector(".journey [role=tablist]"); if (!nav) return;
  if (!document.querySelector('link[href^="codex.css"]')) document.head.appendChild(mk("link", "", null, { rel: "stylesheet", href: "codex.css?v=52" }));
  var open = mk("button", "cx-open", "📜 Constitution", { type: "button", "aria-haspopup": "dialog", "aria-controls": "codex" });
  var demoA = nav.querySelector('a[href="?demo"]'); nav.insertBefore(open, demoA || null);
  var box = mk("div", "cx", null, { id: "codex", role: "dialog", "aria-modal": "true", "aria-label": "Codex: the rulebook" }); box.hidden = true;
  var top = mk("div", "cx-top"), h = mk("h2", "cx-h", "📜 Codex"), x = mk("button", "cx-x", "✕", { type: "button", "aria-label": "Close Codex" });
  top.append(h, mk("span", "cx-mode", OWN ? "🔓 Your rules" : "👀 Visitor · sample"), x);
  var day = mk("button", "cx-day", null, { type: "button" });
  var q = mk("input", "cx-q", null, { type: "search", placeholder: "Search rules", "aria-label": "Search rules", autocomplete: "off" });
  var tl = mk("div", "cx-tabs", null, { role: "tablist", "aria-label": "Rulebooks" });
  var body = mk("div", "cx-body", null, { role: "tabpanel" }), note = mk("p", "cx-note");
  if (!OWN) note.textContent = "Visitor view: Article 1 is real. Everything marked SAMPLE is an example. Shiv's full Codex is private.";
  box.append(top, note, day, q, tl, body); document.body.appendChild(box);
  var docs = {}, cur = "con", loading = null, tabBtns = {};
  TABS.forEach(function (t) {
    var b = mk("button", "cx-tab", null, { type: "button", role: "tab", "data-cx": t.id, "aria-selected": "false" });
    b.append(mk("span", "cx-ti", t.icon), mk("span", "cx-tn", t.name), mk("span", "cx-n", "")); tabBtns[t.id] = b; tl.appendChild(b);
  });
  function all() { var r = []; TABS.forEach(function (t) { var d = docs[t.id]; if (d && d.chapters) d.chapters.forEach(function (c) { c.cards.forEach(function (k) { r.push({ t: t, k: k }); }); }); }); return r; }
  function load() {
    if (loading) return loading;
    if (!OWN || !window.MGRLAWS) { TABS.forEach(function (t) { docs[t.id] = sample(t); }); return (loading = Promise.resolve()); }
    return (loading = Promise.all(TABS.map(function (t) {
      return window.MGRLAWS(t.file).then(function (md) { docs[t.id] = parse(md, t); }, function (s) { docs[t.id] = { err: "Couldn't load " + t.file + (s ? " (" + s + ")" : "") + ". Try again later." }; });
    })));
  }
  var match = function (k, s) { return !s || (k.title + " " + k.line + " " + k.detail + " " + (k.full || "") + " " + (k.date || "")).toLowerCase().indexOf(s) >= 0; };
  function counts(s) {
    TABS.forEach(function (t) { var d = docs[t.id], n = 0; if (d && d.chapters) d.chapters.forEach(function (c) { c.cards.forEach(function (k) { if (match(k, s) && (t.id !== "nev" || s || k.scar)) n++; }); });
      var el = tabBtns[t.id].querySelector(".cx-n"); el.textContent = d && d.chapters && (s || t.id === "nev") ? String(n) : ""; el.title = t.id === "nev" && !s ? n + " scars" : n + " matches"; });
  }
  function cardEl(t, k) {
    var li = mk("li", "cx-c" + (k.scar ? " scar" : "") + (k.sample ? " smp" : ""), null, { "data-id": k.id });
    var b = mk("button", "cx-cb", null, { type: "button", "aria-expanded": "false" }), tx = mk("span", "cx-ct");
    tx.append(mk("b", "", k.title)); if (k.line) tx.appendChild(mk("span", "cx-cl", k.line));
    b.append(mk("span", "cx-ci", k.icon, { "aria-hidden": "true" }), tx);
    var tags = mk("span", "cx-tags"); if (k.date) tags.appendChild(mk("span", "cx-date", k.date)); if (k.sample) tags.appendChild(mk("span", "cx-smp", "SAMPLE")); if (tags.childNodes.length) b.appendChild(tags);
    var det = mk("div", "cx-d"); det.hidden = true;
    (k.detail && k.detail !== k.line ? k.detail : "").split("\n").forEach(function (p) { if (p) det.appendChild(mk("p", "", p)); });
    if (k.line && k.scar) det.insertBefore(mk("p", "cx-now", "Rule now: " + k.line), det.firstChild);
    det.appendChild(mk("small", "cx-src", t.name + (k.id && !/^[a-z]{3}\d+$/.test(k.id) ? " · " + k.id : "")));
    b.onclick = function () { var on = b.getAttribute("aria-expanded") !== "true"; b.setAttribute("aria-expanded", on); det.hidden = !on; };
    li.append(b, det); return li;
  }
  function draw() {
    var s = q.value.trim().toLowerCase(), d = docs[cur]; counts(s);
    Object.keys(tabBtns).forEach(function (id) { tabBtns[id].setAttribute("aria-selected", id === cur); });
    body.textContent = "";
    if (!d) { body.appendChild(mk("p", "cx-empty", "Opening the Codex…")); return; }
    if (d.err) { body.appendChild(mk("p", "cx-empty", d.err)); return; }
    if (d.intro && !s) { var ip = mk("p", "cx-intro", d.intro, { tabindex: "0", title: "Tap to read all" }); ip.onclick = function () { ip.classList.toggle("all"); }; body.appendChild(ip); }
    var any = 0, t = TABS.filter(function (x) { return x.id === cur; })[0];
    d.chapters.forEach(function (c) {
      var ks = c.cards.filter(function (k) { return match(k, s); }); if (!ks.length) return; any += ks.length;
      var sec = mk("section", "cx-ch"), hd = mk("h3", "cx-chh");
      hd.append(mk("span", "", c.name || t.name), mk("small", "", ks.length + (ks.length === 1 ? " rule" : " rules")));
      var ul = mk("ul", "cx-l"); ks.forEach(function (k) { ul.appendChild(cardEl(t, k)); });
      sec.append(hd, ul); body.appendChild(sec);
    });
    if (d.foot && !s) body.appendChild(mk("p", "cx-foot", d.foot));
    if (!any) body.appendChild(mk("p", "cx-empty", s ? "No rule here matches \"" + q.value.trim() + "\". The numbers on the tabs show matches in other books." : "Nothing here yet."));
  }
  function today() {
    var r = all().filter(function (e) { return !e.k.sample || !OWN; }); if (!r.length) { day.hidden = true; return; }
    var d = new Date(), i = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5)) % r.length, e = r[i];
    day.hidden = false; day.textContent = ""; day.dataset.tab = e.t.id; day.dataset.id = e.k.id;
    var tx = mk("span", "cx-dt"); tx.append(mk("small", "", "⭐ Rule of the day · " + e.t.name + (e.k.sample ? " · sample" : "")), mk("b", "", e.k.title), mk("span", "", e.k.line || e.k.detail));
    day.append(mk("span", "cx-di", e.k.icon, { "aria-hidden": "true" }), tx);
  }
  day.onclick = function () {
    cur = day.dataset.tab; q.value = ""; draw();
    var li = body.querySelector('[data-id="' + day.dataset.id + '"]'); if (!li) return;
    var b = li.querySelector(".cx-cb"); if (b.getAttribute("aria-expanded") !== "true") b.click();
    li.classList.add("glow"); li.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); b.focus({ preventScroll: true });
  };
  tl.onclick = function (e) { var b = e.target.closest("[data-cx]"); if (!b) return; cur = b.dataset.cx; draw(); body.scrollTop = 0; };
  tl.onkeydown = function (e) { if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return; var i = TABS.map(function (t) { return t.id; }).indexOf(cur); i = (i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length; cur = TABS[i].id; draw(); tabBtns[cur].focus(); };
  q.oninput = draw;
  var pushed = false;
  function show() {
    box.hidden = false; document.documentElement.classList.add("cx-on"); open.setAttribute("aria-expanded", "true");
    try { history.pushState({ codex: 1 }, ""); pushed = true; } catch (e) {}
    draw(); load().then(function () { today(); draw(); }); x.focus();
  }
  function hide(fromPop) {
    if (box.hidden) return; box.hidden = true; document.documentElement.classList.remove("cx-on"); open.setAttribute("aria-expanded", "false");
    if (pushed && !fromPop) { pushed = false; try { history.back(); } catch (e) {} } pushed = false; open.focus();
    setTimeout(function () { if (box.hidden && document.activeElement === document.body) open.focus(); }, 60); // LE1: the history step back can drop focus to the page; give it back to the Codex button
  }
  open.onclick = show; x.onclick = function () { hide(); };
  addEventListener("popstate", function () { if (!box.hidden) hide(true); });
  box.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
  window.CODEX = { open: show, close: hide, parse: parse };
  if (/[?&]codex\b/.test(location.search)) show();
})();
