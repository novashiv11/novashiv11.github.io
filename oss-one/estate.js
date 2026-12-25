// OSS ONE estate: the whole idea in one picture. Before: loose apps, each with its own sign-in and server, and people who copy data between them. After: one app, everything hangs on one line.
// The apps are real buttons laid out by the page, so nothing can lie on top of a name; the lines are drawn behind them. window.OSSESTATE(api) gives { view, mount, open, icon, mini }.
// api = { apps, mods, can(id), signedIn(), go(hash), ask(id), esc(text) }.
window.OSSESTATE = (api) => {
  "use strict";
  const e = api.esc, calm = matchMedia("(prefers-reduced-motion: reduce)");
  const G = { bill: ["Money", "#5fe6a8"], serve: ["Customers", "#6cb8ff"], field: ["Field work", "#ffc46b"], net: ["Network", "#c3a2ff"], team: ["People", "#ff9ec4"] };
  // name: [group, what it is for, what it gives data to, icon]
  const A = {
    "Job Billing": ["bill", "Turns finished extra work into an invoice line.", ["Billing Disputes", "KPI Reports"], "M6 3h9l4 4v14H6zM9 12h7M9 16h5"],
    "Quote Calculator": ["bill", "Prices a job before anybody says yes to it.", ["Job Billing", "Contract Lookup"], "M5 3h14v18H5zM8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"],
    "Billing Disputes": ["bill", "Follows an invoice the customer does not agree with.", ["Customer Contacts"], "M4 5h16v11H9l-5 4zM12 8v3M12 13.5v.2"],
    "Contract Lookup": ["bill", "Shows what was agreed with a customer.", ["Quote Calculator", "Service Dashboard"], "M6 3h12v18H6zM9 8h6M9 12h6M9 17c2-3 3 2 6-1"],
    "Supplier Portal": ["bill", "Where suppliers send offers and invoices.", ["Spares Stock"], "M3 9l2-5h14l2 5M4 9v11h16V9M10 20v-6h4v6"],
    "Service Dashboard": ["serve", "Every incident and change, with the most urgent first.", ["Job Billing", "Outage Notices", "KPI Reports"], "M4 18a8 8 0 1 1 16 0M12 18l4-6"],
    "Fault Reporter": ["serve", "Where a customer says that something is broken.", ["Service Dashboard"], "M12 4l9 16H3zM12 10v4M12 17v.2"],
    "Outage Notices": ["serve", "Tells customers about an outage before they call.", ["Customer Contacts"], "M4 10v4h4l7 5V5l-7 5zM18 9c1.500 2 1.500 4 0 6"],
    "Order Tracker": ["serve", "Shows where an order is, from signed to switched on.", ["Engineer Rota", "Job Billing"], "M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10"],
    "Number Porting Log": ["serve", "Follows a phone number that moves to another provider.", ["Order Tracker"], "M4 8h13l-3-3M20 16H7l3 3"],
    "Customer Contacts": ["serve", "Who to call at each customer.", ["Service Dashboard", "Site Survey Tracker"], "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c1-5 4-6 8-6s7 1 8 6"],
    "Site Survey Tracker": ["field", "Books a visit and keeps what was found on site.", ["Quote Calculator", "Field Photos"], "M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11M12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4"],
    "Engineer Rota": ["field", "Who works where, and who is on call.", ["Service Dashboard"], "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M8 14h3"],
    "Field Photos": ["field", "Pictures of the work, kept with the job.", ["Job Billing"], "M3 7h4l2-3h6l2 3h4v12H3zM12 16a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7"],
    "Wayleave Tracker": ["field", "Permission to cross somebody's land with a cable.", ["Site Survey Tracker"], "M4 20V8M10 20V8M16 20V8M22 20V8M2 12h20M2 16h20"],
    "Spares Stock": ["field", "What is on the shelf and in the vans.", ["Engineer Rota"], "M3 7h12v10H3zM15 10h4l2 3v4h-6M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4M17 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4"],
    "Circuit Inventory": ["net", "Every circuit, and the route it runs.", ["Service Dashboard", "Change Calendar"], "M5 5h5v5H5zM14 14h5v5h-5zM10 7.500h6.500V14"],
    "Asset Register": ["net", "What the company owns, and where it stands.", ["Circuit Inventory", "Spares Stock"], "M4 4h16v6H4zM4 14h16v6H4zM8 7v.2M8 17v.2"],
    "Change Calendar": ["net", "Planned work, so two teams never collide.", ["Outage Notices"], "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M9 15l2 2 4-4"],
    "KPI Reports": ["net", "The numbers of the month, from all the others.", [], "M4 20V4M4 20h16M8 17v-5M12 17V8M16 17v-7"],
    "Access Requests": ["team", "Asks for a right, and records who gave it.", ["Training Records"], "M14 10a4 4 0 1 1-4-4 4 4 0 0 1 4 4M13 13l7 7M17 17l2-2"],
    "Training Records": ["team", "Who may do which work, and until when.", ["Engineer Rota"], "M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0V11"],
  };
  const icon = (n, c) => { const a = A[n]; return `<svg class="es-i" viewBox="0 0 24 24" aria-hidden="true"${c ? ` style="color:${G[a[0]][1]}"` : ""}><path d="${a ? a[3] : "M5 5h14v14H5z"}"/></svg>`; };
  const app = (n) => api.apps.find((a) => a.name === n), live = (n) => { const a = app(n); return !!a && api.mods.some((m) => m.id === a.mod && m.live); };
  const names = Object.keys(A).filter(app), nLive = names.filter(live).length, from = (n) => names.filter((x) => A[x][2].includes(n));
  const STOPS = [["Before", () => false], ["Now", live], ["In 3 months", () => true]];
  let stop = 1, sel = "", run = 0, box = null, obs = null;
  const inside = (n) => STOPS[stop][1](n);

  function view() {
    return `<div class="es-h"><h1>Many apps become one</h1><p class="sub">Tap an app to see what it does and what changes for it.</p></div>
    <section class="es" aria-label="All apps in one picture"><canvas class="es-c" aria-hidden="true"></canvas>
     <div class="es-top"><div class="es-stops" role="group" aria-label="Moment in the plan">${STOPS.map((s, i) => `<button type="button" data-es-stop="${i}" aria-pressed="${i === stop}">${s[0]}</button>`).join("")}</div><p class="es-say" aria-live="polite"></p></div>
     <div class="es-core"><i>1</i><b>OSS ONE</b></div>
     <div class="es-gs">${Object.entries(G).map(([k, g]) => `<div class="es-g" style="--c:${g[1]}"><h2>${g[0]}</h2><div class="es-as">${names.filter((n) => A[n][0] === k).sort((a, b) => live(b) - live(a)).map((n) => `<button type="button" class="es-a" data-es="${e(n)}" aria-pressed="false">${icon(n)}<b>${e(n)}</b></button>`).join("")}</div></div>`).join("")}</div>
     <div class="es-card" hidden></div></section>
    <p class="sub es-plan"><b>The plan:</b> Launch, 1 week, Job Billing first. Orbit, 15 days, incidents and changes. Constellation, 3 months, all the others. After each one a go or no-go.</p>`;
  }
  function card() {
    const c = box.querySelector(".es-card"), a = app(sel); c.hidden = !a; if (!a) return; const d = A[sel], f = from(sel), lv = live(sel), m = a.mod, may = lv && api.can(m), apps = (k) => k + (k === 1 ? " app" : " apps"), say = f.length && d[2].length ? `${apps(f.length)} feed${f.length === 1 ? "s" : ""} it, and it feeds ${d[2].length}.` : f.length ? `${apps(f.length)} feed${f.length === 1 ? "s" : ""} it.` : `It feeds ${apps(d[2].length)}.`;
    c.style.setProperty("--c", G[d[0]][1]);
    c.innerHTML = `<div class="es-ch">${icon(sel)}<div><h2>${e(sel)}</h2><p>${d[1]} <span title="${e([...f, ...d[2]].join(", "))}">${say}</span></p></div><button type="button" data-es-x aria-label="Close">Close</button></div>
     <div class="es-ba"><div><small>Before</small><p>Its own sign-in, on ${e(a.fw)} and a ${e(a.os)}.${d[2].length ? " People copy its data by hand." : ""}</p></div><div><small>In OSS ONE</small><p>The same sign-in and one patch for all.${d[2].length ? " It passes its data on by itself." : ""}</p></div></div>
     <div class="es-do">${may ? `<button type="button" class="es-go" data-es-go="m-${m}">Open ${e(sel)}</button>` : lv ? `<button type="button" class="es-go" data-es-ask="${m}">Ask for access</button><span>Your role can not open it yet.</span>` : `<span>Moves in during ${a.stage}, within 3 months.</span>`}</div>`;
  }
  // before, the apps lie in any order; from the first launch on, each one waits under its own heading and only what is inside hangs on the line
  function place() {
    const el = [...box.querySelectorAll(".es-a")], out = el.filter((b) => !inside(b.dataset.es)), at = new Map(el.map((b) => { const s = b.style.transform; b.style.transform = "none"; const r = [b.offsetLeft, b.offsetTop]; let p = b.offsetParent; while (p && p !== box) { r[0] += p.offsetLeft; r[1] += p.offsetTop; p = p.offsetParent; } b.style.transform = s; return [b, r]; }));
    if (!stop) out.forEach((b, i) => { const t = at.get(out[(i * 7 + 5) % out.length]), o = at.get(b); b.style.transform = `translate(${t[0] - o[0] + (i % 3 - 1) * 5}px,${t[1] - o[1] + (i * 5 % 9 - 4)}px)`; });
    el.forEach((b) => { const on = inside(b.dataset.es); if (on || stop) b.style.transform = "none"; b.classList.toggle("in", on); b.setAttribute("aria-pressed", b.dataset.es === sel); const n = b.dataset.es; b.classList.toggle("far", !!sel && n !== sel && !A[sel][2].includes(n) && !from(sel).includes(n)); });
    const k = names.filter(inside).length, o = names.length - k, w = box.querySelector(".es-say");
    w.innerHTML = o === names.length ? `<b>${o}</b> apps, <b>${o}</b> sign-ins, <b>${o}</b> places to patch` : o ? `<b>${k}</b> are inside, <b>${o}</b> are still loose` : `<b>1</b> app, <b>1</b> sign-in, <b>1</b> place to patch`;
    box.dataset.stop = stop; box.classList.toggle("pick", !!sel); box.querySelectorAll("[data-es-stop]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.esStop === stop)); start();
  }
  function draw(t) {
    const cv = box.querySelector("canvas"), R = box.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1), W = box.clientWidth, H = box.clientHeight; if (cv.width !== Math.round(W * q) || cv.height !== Math.round(H * q)) { cv.width = Math.round(W * q); cv.height = Math.round(H * q); }
    const x = cv.getContext("2d"); x.setTransform(q, 0, 0, q, 0, 0); x.clearRect(0, 0, W, H); const pos = {}; box.querySelectorAll(".es-a").forEach((b) => { const r = b.getBoundingClientRect(); pos[b.dataset.es] = [r.left - R.left + 20, r.top - R.top + r.height / 2, r.left - R.left, r.top - R.top, r.right - R.left, r.bottom - R.top]; });
    const cr = box.querySelector(".es-core").getBoundingClientRect(), cx = cr.left - R.left + cr.width / 2, cy = cr.bottom - R.top, wide = W >= 900;
    const pulse = (p, k) => { if (calm.matches) return; const L = p.length - 1, s = ((t / 2600 + k) % 1) * L, i = Math.min(L - 1, Math.floor(s)), f = s - i; x.beginPath(); x.arc(p[i][0] + (p[i + 1][0] - p[i][0]) * f, p[i][1] + (p[i + 1][1] - p[i][1]) * f, 2.4, 0, 7); x.fillStyle = "#fff"; x.fill(); };
    const line = (p, c, w, a, dash) => { x.beginPath(); x.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length - 1; i++) x.arcTo(p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], 9); x.lineTo(p[p.length - 1][0], p[p.length - 1][1]); x.strokeStyle = c; x.lineWidth = w; x.globalAlpha = a; x.setLineDash(dash || []); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; };
    let k = 0; box.querySelectorAll(".es-g").forEach((g) => { const r = g.getBoundingClientRect(), hx = r.left - R.left + 6, hy = r.top - R.top + 14, col = getComputedStyle(g).getPropertyValue("--c"), own = [...g.querySelectorAll(".es-a.in")]; if (!own.length) return;
      const root = wide ? [[cx, cy], [cx, cy + 22], [hx, cy + 22], [hx, hy]] : [[cx, cy], [cx, cy + 12], [hx - 14, cy + 12], [hx - 14, hy], [hx, hy]]; line(root, "#00a862", 2.2, sel ? .35 : 1); if (!sel) pulse(root, k++ * .19);
      own.forEach((b) => { const p = pos[b.dataset.es], y = p[3] - 6, path = p[2] - hx < 24 ? [[hx, hy], [hx, p[1]], [p[2] + 4, p[1]]] : [[hx, hy], [hx, y], [p[0], y], [p[0], p[3] + 4]]; line(path, col, 1.6, sel ? .15 : .7); if (!sel) pulse(path, k++ * .13); });
      x.beginPath(); x.arc(hx, hy, 5, 0, 7); x.fillStyle = col; x.fill(); });
    // nothing is drawn between apps until one is tapped (C251); then the others step back and only its own threads run, from picture to picture
    if (!sel) return; const on = (b, X, Y) => X > b[2] - 2 && X < b[4] + 2 && Y > b[3] + 2 && Y < b[5] - 2, thread = (a, b, c, i) => { const p = pos[a], z = pos[b], dx = z[0] - p[0], dy = z[1] - p[1], L = Math.hypot(dx, dy) || 1, bend = Math.min(26, L * .12), mx = (p[0] + z[0]) / 2 + dy / L * bend, my = (p[1] + z[1]) / 2 - dx / L * bend, q = [];
      for (let u = 0; u <= 60; u++) { const v = u / 60, w = 1 - v, X = w * w * p[0] + 2 * w * v * mx + v * v * z[0], Y = w * w * p[1] + 2 * w * v * my + v * v * z[1]; if (!on(p, X, Y) && !on(z, X, Y)) q.push([X, Y]); }
      if (q.length < 3) return; x.beginPath(); q.forEach((k, n) => n ? x.lineTo(k[0], k[1]) : x.moveTo(k[0], k[1])); x.strokeStyle = c; x.lineWidth = 1.8; x.globalAlpha = .9; x.stroke(); x.globalAlpha = 1; pulse(q, i * .21); const e = q[q.length - 1]; x.beginPath(); x.arc(e[0], e[1], 3.2, 0, 7); x.fillStyle = c; x.fill(); };
    [...A[sel][2].map((m) => [sel, m]), ...from(sel).map((n) => [n, sel])].forEach(([n, m], i) => thread(n, m, inside(n) && inside(m) ? "#ffffff" : "#ffb39a", i));
  }
  let last = 0; function start() { last = performance.now(); if (!run) run = requestAnimationFrame(loop); }
  function loop(t) { run = 0; if (!box || !box.isConnected) return; draw(t); if (performance.now() - last < (calm.matches ? 300 : 20000) && !document.hidden) run = requestAnimationFrame(loop); }
  // the app that was tapped stays in sight, above its card
  function inSight() { const b = [...box.querySelectorAll(".es-a")].find((x) => x.dataset.es === sel), c = box.querySelector(".es-card"); if (!b) return; const r = b.getBoundingClientRect(), k = c.getBoundingClientRect(), d = r.bottom + 14 - k.top; if (d > 0 && k.bottom > r.top) scrollBy({ top: d, behavior: calm.matches ? "auto" : "smooth" }); }
  function mount(root) {
    box = root.querySelector(".es"); if (obs) { obs.disconnect(); obs = null; } if (!box) return; card(); place(); if (typeof ResizeObserver === "function") { let w = 0; obs = new ResizeObserver(() => { if (box && box.isConnected && box.clientWidth !== w) { w = box.clientWidth; place(); } else start(); }); obs.observe(box); }
    box.addEventListener("click", (ev) => { const b = ev.target.closest("[data-es],[data-es-stop],[data-es-x],[data-es-go],[data-es-ask]"); if (!b) { if (sel && !ev.target.closest(".es-card")) { sel = ""; card(); place(); } return; } const d = b.dataset;
      if (d.esGo) return api.go(d.esGo); if (d.esAsk) return api.ask(d.esAsk); const was = sel, inCard = !!b.closest(".es-card");
      if (d.esStop !== undefined) stop = +d.esStop; else if ("esX" in d) sel = ""; else sel = d.es === sel ? "" : d.es; card(); place(); if (sel) inSight();
      if (inCard) { const f = sel ? box.querySelector("[data-es-x]") : [...box.querySelectorAll(".es-a")].find((x) => x.dataset.es === was); if (f) f.focus({ preventScroll: true }); } });
  }
  // the sign-in picture: loose lights find their place around one, once, and rest
  function mini(cv) {
    const x = cv.getContext("2d"), q = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return; cv.width = W * q; cv.height = H * q; x.scale(q, q); const t0 = performance.now(), cx = W / 2, cy = H / 2, r = Math.min(H * .4, W * .3), cols = Object.values(G).map((g) => g[1]);
    const P = names.map((n, i) => { const a = i / names.length * Math.PI * 2 - 1.57, z = i % 2 ? 1 : .68; return { x0: 14 + (i * 97 % 101) / 101 * (W - 28), y0: 12 + (i * 61 % 89) / 89 * (H - 24), x1: cx + Math.cos(a) * r * z * 1.5, y1: cy + Math.sin(a) * r * z, c: cols[Object.keys(G).indexOf(A[n][0])] }; });
    const f = (t) => { if (!cv.isConnected) return; const s = calm.matches ? 1 : Math.min(1, Math.max(0, (t - t0 - 900) / 1800)), k = s * s * (3 - 2 * s); x.clearRect(0, 0, W, H); P.forEach((p) => { p.x = p.x0 + (p.x1 - p.x0) * k; p.y = p.y0 + (p.y1 - p.y0) * k; });
      x.lineWidth = 1.2; P.forEach((p, i) => { const o = P[(i * 5 + 3) % P.length]; x.globalAlpha = (1 - k) * .35; x.strokeStyle = "#ff8f6b"; x.setLineDash([4, 6]); x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(o.x, o.y); x.stroke(); x.setLineDash([]); x.globalAlpha = k * .7; x.strokeStyle = p.c; x.beginPath(); x.moveTo(cx, cy); x.lineTo(p.x, p.y); x.stroke(); }); x.globalAlpha = 1;
      P.forEach((p) => { x.beginPath(); x.arc(p.x, p.y, 5, 0, 7); x.fillStyle = p.c; x.fill(); }); x.globalAlpha = k; x.beginPath(); x.arc(cx, cy, 17, 0, 7); x.fillStyle = "#00a862"; x.fill(); x.fillStyle = "#fff"; x.font = "800 18px system-ui"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("1", cx, cy + 1); x.globalAlpha = 1; if (s < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }
  // Home: one light in the middle, a thread to each of your apps, and the apps that are still loose drift around them. Buttons and words belong to the page, this only draws behind them
  let halt = null;
  function hub(root) {
    if (halt) halt(); const cv = root.querySelector("canvas"), x = cv.getContext("2d"), core = root.querySelector(".esb i"), K = [...root.querySelectorAll(".kpi")].map((b, i) => ({ el: b.querySelector("svg"), c: getComputedStyle(b).getPropertyValue("--c").trim() || "#5fe6a8", k: i })); if (!x) return;
    const ball = Array.from({ length: 54 }, (_, i) => { const y = 1 - 2 * (i + .5) / 54, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), loose = names.filter((n) => !live(n)).map((n, i) => ({ u: (i * 61 % 97) / 97, v: (i * 37 % 89) / 89, c: G[A[n][0]][1], p: i * 1.7 }));
    let W = 0, H = 0, q = 1, raf = 0, last = 0, awake = performance.now(), T = 0, wave = null, C = [0, 0];
    const size = () => { const R = root.getBoundingClientRect(), mid = (e) => { const r = e.getBoundingClientRect(); return [r.left - R.left + r.width / 2, r.top - R.top + r.height / 2]; }; q = Math.min(2, devicePixelRatio || 1); W = R.width; H = R.height; cv.width = Math.round(W * q); cv.height = Math.round(H * q); C = mid(core); K.forEach((n) => { n.at = mid(n.el); }); };
    const at = (a, m, b, s) => { const w = 1 - s; return [w * w * a[0] + 2 * w * s * m[0] + s * s * b[0], w * w * a[1] + 2 * w * s * m[1] + s * s * b[1]]; }, dot = (X, Y, r, c, a) => { x.globalAlpha = a; x.fillStyle = c; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); };
    const near = (X, Y) => { if (!wave) return 0; const d = Math.hypot(X - wave.x, Y - wave.y) - wave.r; return Math.max(0, 1 - Math.abs(d) / 46) * wave.a; };
    function globe([X, Y], r, c, k) { const g = x.createRadialGradient(X, Y, 0, X, Y, r * 1.9); g.addColorStop(0, c); g.addColorStop(1, "transparent"); x.globalAlpha = .2; x.fillStyle = g; x.fillRect(X - r * 2, Y - r * 2, r * 4, r * 4); const a = T * .35 + k, s = Math.sin(a), o = Math.cos(a); for (const p of ball) { const z = p[2] * o - p[0] * s, px = X + (p[0] * o + p[2] * s) * r, py = Y + p[1] * r; dot(px, py, 1.1 + (z + 1) * .45, c, .25 + (z + 1) * .32 + near(px, py) * .4); } }
    function draw() { x.setTransform(q, 0, 0, q, 0, 0); x.clearRect(0, 0, W, H); const tall = K.length > 1 && Math.abs(K[0].at[1] - K[K.length - 1].at[1]) > 40;
      loose.forEach((l) => { const X = 10 + ((l.u + Math.sin(T * .07 + l.p) * .03) * (W - 20)), Y = 8 + ((l.v + Math.cos(T * .06 + l.p) * .02) * (H - 16)); dot(X, Y, 2, l.c, .3 + near(X, Y) * .7); });
      K.forEach((n) => { const s = n.at[0] < C[0] ? 1 : -1, end = tall ? [n.at[0] + s * 34, n.at[1]] : [n.at[0], n.at[1] - 34], a = tall ? [C[0], Math.max(C[1] + 24, n.at[1] - 46)] : [C[0], C[1] + 22], m = tall ? [C[0], n.at[1]] : [n.at[0], C[1] + 22]; x.globalAlpha = .55; x.lineWidth = 1.2; x.strokeStyle = n.c; x.beginPath(); x.moveTo(C[0], C[1] + 22); x.lineTo(a[0], a[1]); x.quadraticCurveTo(m[0], m[1], end[0], end[1]); x.stroke();
        const u = (T * .16 + n.k * .17) % 1, d = Math.max(0, a[1] - C[1] - 22), L = d + Math.hypot(end[0] - a[0], end[1] - a[1]), g = u * L, p = g < d ? [C[0], C[1] + 22 + g] : at(a, m, end, (g - d) / Math.max(1, L - d)); if (!calm.matches) dot(p[0], p[1], 2.3, "#fff", .95); globe(n.at, 27, n.c, n.k); });
      const g = x.createRadialGradient(C[0], C[1], 0, C[0], C[1], 64); g.addColorStop(0, "#00a862"); g.addColorStop(1, "transparent"); x.globalAlpha = .4; x.fillStyle = g; x.fillRect(C[0] - 64, C[1] - 64, 128, 128); if (wave) { x.globalAlpha = wave.a * .25; x.strokeStyle = "#9ff0c8"; x.lineWidth = 1.4; x.beginPath(); x.arc(wave.x, wave.y, wave.r, 0, 7); x.stroke(); } x.globalAlpha = 1; }
    function loop(t) { raf = 0; if (!cv.isConnected) return halt(); const dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t; T += dt; if (wave) { wave.r += dt * 420; wave.a -= dt * .9; if (wave.a <= 0) wave = null; } draw(); if (!calm.matches && t - awake < 20000 && !document.hidden) raf = requestAnimationFrame(loop); else last = 0; }
    const wake = () => { awake = performance.now(); if (!raf) raf = requestAnimationFrame(loop); }, tap = (ev) => { const r = root.getBoundingClientRect(); if (!calm.matches) wave = { x: ev.clientX - r.left, y: ev.clientY - r.top, r: 0, a: 1 }; wake(); }, fit = () => { size(); wake(); };
    halt = () => { cancelAnimationFrame(raf); raf = 0; removeEventListener("resize", fit); removeEventListener("scroll", wake); document.removeEventListener("visibilitychange", wake); halt = null; };
    root.addEventListener("pointerdown", tap, { passive: true }); addEventListener("resize", fit); addEventListener("scroll", wake, { passive: true }); document.addEventListener("visibilitychange", wake); size(); wake();
  }
  const colour = (n) => A[n] ? G[A[n][0]][1] : "#5fe6a8";
  return { view, mount, icon, mini, hub, colour, open: (n, s) => { sel = names.includes(n) ? n : ""; if (s !== undefined) stop = s; }, state: () => ({ stop: STOPS[stop][0], sel, apps: names.length, listed: api.apps.length, live: nLive, broken: names.filter((n) => A[n][2].some((m) => !A[m])) }) };
};
