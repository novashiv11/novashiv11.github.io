// The little shapes of the World as drawings (SVG nodes, never an HTML string): ISO("car") gives one picture; ISO.fill(el) puts a picture
// in the place of every <i data-ic="car">. This file, engine.js, nudge.js and stack.js draw with it (index.html loads this one first). Light falls from the left, like in world.js.
(function () {
  var NS = "http://www.w3.org/2000/svg", LIT = "#FFD48A", INK = "#F3EFE6", GOLD = "#C9A15A", DIM = "#8C97B8", PINK = "#FF4FA3", BLUE = "#5CB8FF";
  var WALL = [[78, 94, 138], [72, 84, 124], [100, 88, 132], [120, 100, 78], [140, 68, 58], [124, 66, 108], [60, 68, 92]]; // blue, slate, violet, wood, brick, plum, dark
  var rgb = function (c, k) { return "rgb(" + c.map(function (v) { return Math.min(255, Math.round(v * k)); }) + ")"; };
  var R = function (n) { return Math.round(n * 10) / 10; };
  // a box standing on (x, y = the middle of its base), half width r, height z. lit: how many floors have light on, 0 = none, null = no windows
  function box(x, y, r, z, c, lit) {
    c = WALL[c] || c; var h = r / 2, o = [["M" + (x - r) + " " + y + "L" + x + " " + (y + h) + "v" + -z + "L" + (x - r) + " " + (y - z) + "z", rgb(c, .8)], ["M" + (x + r) + " " + y + "L" + x + " " + (y + h) + "v" + -z + "L" + (x + r) + " " + (y - z) + "z", rgb(c, .5)],
      ["M" + x + " " + (y - h - z) + "L" + (x + r) + " " + (y - z) + "L" + x + " " + (y + h - z) + "L" + (x - r) + " " + (y - z) + "z", rgb(c, 1.2)]];
    if (lit == null) return o; var on = "", off = "", w = r * .26, n = Math.max(1, Math.floor((z - 3) / 10));
    for (var f = 0; f < n; f++) for (var s = 0; s < 4; s++) { var sd = s < 2 ? -1 : 1, u = s % 2 ? .6 : .16, px = x + sd * r * (1 - u), py = y + h * u - 4 - f * 10, d = "M" + R(px) + " " + R(py) + "l" + R(-sd * w) + " " + R(w / 2) + "v-5l" + R(sd * w) + " " + R(-w / 2) + "z"; if (f < lit && (f * 3 + s) % 4 !== 3) on += d; else off += d; }
    if (off) o.push([off, "#1B1F2A"]); if (on) o.push([on, LIT]); return o;
  }
  // a roof on a box top: its eaves at (x, y), half width r, height h
  var roof = function (x, y, r, h, a, b) { return [["M" + (x - r) + " " + y + "L" + x + " " + (y - h) + "V" + (y + r / 2) + "z", a || "#8A72AA"], ["M" + (x + r) + " " + y + "L" + x + " " + (y - h) + "V" + (y + r / 2) + "z", b || "#5B4A74"]]; };
  var P = function () { return box(24, 36, 20, 5, 6); }, all = function () { return [].concat.apply([], arguments); };
  var paper = [["M13 6l20 6v24l-20-6z", INK], ["M33 12l3-1.5v24L33 36z", "#A8A49A"], ["M17 13.5l12 3.600M17 19l12 3.600M17 24.5l7 2.100", "#5A6072", 1.8]];
  var ball = function (x, y, r) { return "M" + (x - r) + " " + y + "a" + r + " " + r + " 0 1 0 " + 2 * r + " 0a" + r + " " + r + " 0 1 0 " + -2 * r + " 0z"; };
  var PIC = {
    stack: function () { return all(box(24, 37, 19, 8, 0, 1), box(24, 27, 19, 8, 5, 1), box(24, 17, 19, 8, 3, 1)); },
    crane: function () { return all(box(19, 36, 16, 20, 1, 2), [["M40 42V6M45 10H11M40 4L22 10M15 10v5", GOLD, 2], ["M11 15h8v5h-8z", GOLD]]); },
    house: function () { return all(box(24, 34, 16, 14, 3, 1), roof(24, 21, 20, 17)); },
    dark: function () { return all(box(24, 34, 16, 14, 6, 0), roof(24, 21, 20, 17, "#4A5064", "#363C4E")); },
    flag: function () { return all(P(), [["M18 34V6", INK, 2.4], ["M19 6l19 6-19 7z", PINK]]); },
    bike: function () { return [["M24 32l22 8-22 8L2 40z", "#232938"], [ball(11, 33, 7) + ball(37, 33, 7), INK, 2.6], ["M11 33l8-11h12l6 11M30 22l-2-7h-5", DIM, 2.6], ["M15 22l5-6h13l3 5-7 8h-9z", "#B25B4B"], ["M36 18h5v4h-4z", LIT]]; },
    car: function () { return all([["M24 30l23 9-23 9L1 39z", "#232938"]], box(24, 36, 20, 9, 4), box(22, 27.5, 13, 8, [150, 176, 206]), [["M6 33l5 2.5v3L6 36zM15 37.5l5 2.5v3l-5-2.5z", LIT]]); },
    tax: function () { return all(box(24, 37, 21, 5, 6), [12, 20, 28, 36].reduce(function (a, x) { return a.concat(box(x, 33 - Math.abs(x - 24) * -.12, 2.6, 17, [170, 164, 146])); }, []), roof(24, 17, 21, 12, "#8C97B8", "#5F6A8C")); },
    exam: function () { return all(paper, [["M29 40L42 16l4 2-13 24-4 2z", GOLD]]); },
    plane: function () { return all([["M24 34l20 6.5-20 6.5L4 40.5z", "#232938"]], [["M3 22L45 5 31 34l-9-8z", INK], ["M45 5L22 26l1 11 5-6z", "#A8A49A"]]); },
    sign: function () { return [["M24 38l18 5-18 5-18-5z", "#232938"], ["M22 6h4v38h-4z", "#8A6248"], ["M20 9h18l6 5-6 5H20z", "#B98558"], ["M28 22H11l-6 5 6 5h17z", "#8A6248"]]; },
    steps: function () { return [["M4 40a8 4 0 1 0 16 0a8 4 0 1 0-16 0z", "#C9C0AC"], ["M20 31a7 3.5 0 1 0 14 0a7 3.5 0 1 0-14 0z", "#A89F8C"], ["M12 21a6 3 0 1 0 12 0a6 3 0 1 0-12 0z", "#8E8778"], ["M25 12.5a5 2.5 0 1 0 10 0a5 2.5 0 1 0-10 0z", "#6E6860"]]; },
    book: function () { return [["M24 14L4 22v17l20-8z", INK], ["M24 14l20 8v17l-20-8z", "#C9C3B4"], ["M4 39l20-8 20 8v3l-20-8L4 42z", "#B25B4B"], ["M9 25l11-4.400M9 30l11-4.400M28 20.600L39 25M28 25.600L39 30", "#8E8778", 1.8]]; },
    idea: function () { return all(P(), [[ball(24, 18, 11), LIT], [ball(20, 14, 3.4), "#FFF3D6"], ["M20 29h8v4h-8z", "#A8A49A"]]); },
    map: function () { return all(box(24, 32, 22, 4, 1), [["M10 28l8 2 6-5 8 2 6-3", LIT, 2.4], ["M33 24V9", INK, 2], ["M34 9l10 3.5L34 16z", INK]]); },
    check: function () { return all(P(), [["M13 18l8 9L37 6", INK, 5]]); },
    ship: function () { return all([["M24 34l22 7-22 7L2 41z", "#10263B"]], box(17, 27, 8, 9, 4), box(29, 30, 8, 9, 0, 1), box(20, 18.5, 7, 7, 3), [["M4 28l20 10 20-8-5 11-14 4-15-6z", "#8C97B8"], ["M24 38l20-8-5 11-14 4z", "#5F6A8C"]]); },
    phone: function () { return [["M13 5l19 6v34l-19-6z", "#2C3140"], ["M32 11l4-2v34l-4 2z", "#5A6072"], ["M16 11l13 4v23l-13-4z", LIT]]; },
    robot: function () { return all(box(24, 38, 13, 14, 0), box(24, 20, 10, 11, 1), [["M16.5 16l4 2v3l-4-2zM31.5 16l-4 2v3l4-2z", LIT], ["M24 5V1", INK, 2], ["M17 32l5 2.5", LIT, 2.4]]); },
    lock: function () { return all([["M15 24V13a9 8 0 0 1 18 0v11", "#A8A49A", 4]], box(24, 35, 16, 15, [201, 161, 90]), [["M15 30l4 2v6l-4-2z", "#12151D"]]); },
    log: function () { return all(box(24, 38, 19, 4, [150, 145, 130]), box(24, 30, 19, 4, [170, 164, 146]), box(24, 22, 19, 4, [190, 184, 168]), [["M15 17l10 5M20 14.5l10 5", "#5A6072", 1.8]]); },
    loop: function () { return all(P(), [["M12 21a12 8 0 1 1 6 7", LIT, 3.4], ["M21 23l-4 6 7 3z", LIT]]); },
    gate: function () { return all(box(10, 37, 6, 22, 5), box(38, 37, 6, 22, 5), [["M3 8h42v11H3z", "#7C3D6B"], ["M10 11h5v5h-5zM21.5 11h5v5h-5zM33 11h5v5h-5z", LIT]]); },
    key: function () { return all(P(), [[ball(16, 20, 6), GOLD, 4], ["M22 20h17M33 20v6M38 20v5", GOLD, 4]]); },
    bolt: function () { return all(P(), [["M28 2L13 21h9l-3 13 16-19h-9z", LIT]]); },
    post: function () { return all([["M22 28h4v18h-4z", "#8A6248"]], box(24, 24, 16, 13, 4), [["M12 18l8 4v2l-8-4z", "#0A0C12"], ["M38 20V8M38 8h7v5h-7z", INK, 2]]); },
    pair: function () { return all(box(12, 34, 10, 20, 0, 2), box(36, 34, 10, 20, 6, 0), [["M24 6v38", INK, 1.6]]); },
    person: function () { return all(P(), [["M20 26v8M28 26v8", "#0A0C12", 4], ["M16 14h16v14H16z", PINK], [ball(24, 9, 6), "#C98F68"], ["M18 8a6 6 0 0 1 12 0z", "#4A382E"]]); },
    wall: function () { return all(box(24, 26, 10, 9, 4), box(13, 32, 10, 9, 4), box(35, 32, 10, 9, 4), box(24, 38, 10, 9, 4), box(24, 19, 10, 9, 3, 1)); },
    shield: function () { return all(P(), [["M24 3l13 5v9c0 8-6 13-13 16z", "#5F6A8C"], ["M24 3L11 8v9c0 8 6 13 13 16z", "#A9B4D6"]]); },
    lens: function () { return all(P(), [["M27 21l10 10", "#A8A49A", 5], [ball(20, 14, 9), "#1C2C3D"], [ball(20, 14, 9), INK, 3], ["M14.5 13a6 6 0 0 1 5-5", LIT, 2]]); },
    scales: function () { return all(P(), [["M24 5v28M10 9h28M10 9L5 21M10 9l5 12M38 9l-5 12M38 9l5 12", INK, 2], ["M4 21h12a6 5 0 0 1-12 0zM32 21h12a6 5 0 0 1-12 0z", GOLD]]); },
    fence: function () { return all(box(9, 38, 5, 18, 6), box(39, 38, 5, 18, 6), [["M4 17h40v10H4z", INK], ["M8 17h7l-5 10H4v-2zM22 17h7l-5 10h-7zM36 17h7l-5 10h-7z", "#B25B4B"]]); },
    same: function () { return all(box(11, 24, 9, 12, 0, 1), box(24, 31, 9, 12, 0, 1), box(37, 38, 9, 12, 0, 1)); },
    tower: function () { return all(box(24, 40, 13, 4, 6), [["M16 38L24 12l8 26M18.5 30h11M20.5 23h7", DIM, 2.2], [ball(24, 11, 3), BLUE], ["M16 17a10 10 0 0 1 0-12M32 5a10 10 0 0 1 0 12", BLUE, 2.4]]); },
    info: function () { return [[ball(24, 24, 17), "currentColor", 3.4], ["M24 22v11M24 14.5v.5", "currentColor", 4.4]]; },
    out: function () { return [["M14 34l20-20M18 14h16v16", "currentColor", 5]]; }
  };
  function svg(parts, vb, cls) {
    var g = document.createElementNS(NS, "svg"); g.setAttribute("viewBox", vb || "0 0 48 48"); g.setAttribute("class", "iso" + (cls ? " " + cls : "")); g.setAttribute("aria-hidden", "true");
    parts.forEach(function (q) { var e = document.createElementNS(NS, "path"); e.setAttribute("d", q[0]); if (q[2]) { e.setAttribute("fill", "none"); e.setAttribute("stroke", q[1]); e.setAttribute("stroke-width", q[2]); e.setAttribute("stroke-linecap", "round"); e.setAttribute("stroke-linejoin", "round"); } else e.setAttribute("fill", q[1]); if (q[3]) e.setAttribute("class", q[3]); g.append(e); });
    return g;
  }
  var ISO = window.ISO = function (name, cls) { return svg((PIC[name] || PIC.flag)(), "", cls); };
  ISO.svg = svg; ISO.box = box; ISO.roof = roof; ISO.parts = function (name) { return (PIC[name] || PIC.flag)(); };
  ISO.fill = function (el) { [].forEach.call(el.querySelectorAll("i[data-ic]"), function (i) { i.replaceWith(ISO(i.getAttribute("data-ic"))); }); return el; };
})();
// Life path: what's behind you (ships and their lessons), where you are today, and the deadlines ahead with days left.
// Past stops come from walk.json plus the latest ships in Pulse; deadlines come from the Control Room queue (owner) or its demo sample.
// Stores nothing.
(function () {
  var root = document.querySelector("[data-walk]"); if (!root) return;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var GAP = 60, PAD = 40, LBL = { climb: "Climb", retreat: "Turned back", detour: "Side path", ahead: "Up ahead", ship: "Shipped", due: "Deadline" };
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var today = function () { var d = new Date(), two = function (n) { return ("0" + n).slice(-2); }; return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); }, built = ""; // asked every time: the page stays open past midnight
  var W = null, ships = [], dl = [], demo = false, N = [], T = 0, cur = -1, info = false;
  var days = function (d) { return Math.round((new Date(d) - new Date(today())) / 864e5); };
  var dm = function (d) { var x = new Date(d); return x.getDate() + " " + MON[x.getMonth()]; };
  var left = function (n) { return n === 0 ? "today" : n + "d"; };
  function ico(t) { return /bike|motor/i.test(t) ? "bike" : /driv|\bcar\b/i.test(t) ? "car" : /tax|refund|revenue/i.test(t) ? "tax" : /exam|test|theory/i.test(t) ? "exam" : /flight|trip|travel/i.test(t) ? "plane" : "flag"; } // a drawing by its name, above
  var ic = function (n) { return '<i data-ic="' + n + '"></i>'; }, ISO = window.ISO; // the pictures go in as nodes after the words (ISO.fill)
  // ---- the street: every stop is a little place of the World on its own piece of road. Behind you built and lit, a turn back dark, ahead only drawn
  var TILE = "M30 65L60 80L30 95L0 80z";
  function place(s, i) {
    var B = ISO.box, t = i % 4;
    var o = [[TILE, "#2A3144", 0, "tl"]];
    if (s.k === "climb") o = o.concat(B(30, 78, 20, [30, 48, 38, 58][t], i % 3, [2, 4, 3, 5][t]));
    else if (s.k === "ship") o = o.concat(B(30, 79, 15, 14, 3, 1), ISO.roof(30, 66, 19, 15));
    else if (s.k === "retreat") o = o.concat(B(24, 77, 16, 14, 6, 0), [["M50 84V56", "#8A6248", 3], ["M56 60H45a5 5 0 0 0 0 10h4M49 55l-5 5 5 5", "#F5B041", 3]]);
    else if (s.k === "detour") o = o.concat([["M18 82v-8M44 76v-8", "#6B4B38", 4], ["M18 46l10 17H8zM18 56l12 20H6zM44 42l9 15H35zM44 51l11 18H33z", "#2C6B4A"], ["M31 90V66", "#8A6248", 3], ["M24 62h14l6 5-6 5H24z", "#5CB8FF"]]);
    else if (s.k === "ahead") o = o.concat([["M12 78l18 9 18-9V46l-18-9-18 9zM12 46l18 9 18-9M30 55v32", "#7A8296", 1.6, "wire"]]);
    else if (s.k === "today") o = o.concat([["M28.5 34h3v44h-3z", "#8A6248"], ["M27 38h15l6 5-6 5H27z", "#B98558"], ["M33 51H18l-6 5 6 5h15z", "#8A6248"]]);
    else o = o.concat(ISO.parts(s.i).map(function (q) { return [q[0], q[1], q[2], "mv"]; })); // a deadline: its own thing, moved onto the tile (ui.css .mv)
    return ISO.svg(o, "0 0 60 110", "pl pl-" + s.k);
  }
  // the ground under it all: tiles in rows, the road in the middle, dim houses behind. Drawn once per build, wider than any screen
  function ground(w) {
    var d = ["", ""], far = [], col, r, x, y, n = Math.ceil(Math.max(w, 2700) / GAP) + 1;
    for (r = 1; r < 9; r++) for (col = -1; col < n; col++) { x = PAD + col * GAP + (r % 2 ? 0 : 30); y = 63 + r * 15; if (r === 3) continue; d[(col * 5 + r * 3 + 60) % 7 === 0 ? 1 : 0] += "M" + x + " " + (y - 15) + "l30 15-30 15-30-15z"; }
    for (col = -1; col < n; col++) { x = PAD + col * GAP + 30; r = (col * 7 + 14) % 5; if (r < 4) far = far.concat(ISO.box(x, 93, 17, 14 + r * 11, [38, 45, 64], (col + 2) % 3 ? 1 : 0)); }
    var g = ISO.svg([[d[0], "#181E2B"], [d[1], "#14271F"]].concat(far), "", "gd"); g.removeAttribute("viewBox"); return g; // one unit is one pixel, like the stops
  }
  function person() { return ISO.svg([["M3 41a11 4 0 1 0 22 0a11 4 0 1 0-22 0z", "#0A0C12"], ["M11 30v10M17 30v10", "#0A0C12", 4], ["M7 19a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v13H7z", "#FF4FA3"], ["M8 9a6 6 0 1 0 12 0a6 6 0 1 0-12 0z", "#C98F68"], ["M8 8a6 6 0 0 1 12 0z", "#4A382E"]], "0 0 28 46"); }
  function pup() { return ISO.svg([["M3 24a11 3.5 0 1 0 22 0a11 3.5 0 1 0-22 0z", "#0A0C12"], ["M8 16v8M19 16v8M5 12L1 6", "#D9A25F", 3], ["M4 11h17v8H4z", "#E3B06E"], ["M18 3h7l5 4v4H18z", "#E3B06E"], ["M18 2l4 1-1 7-4-1z", "#9A6E4C"], ["M25 6h1.5v1.5H25z", "#0A0C12"]], "0 0 32 28"); }
  // the owner's path has parts that come from GitHub: one that did not load is named, or the smaller number would read as the whole path
  var evAt = false, evBad = false, dlAt = false, own = function () { return document.documentElement.classList.contains("owner") && !demo && !(window.DEMO || {}).on; };
  function noDue() { var q = window.MGRQSTATE || {}; return own() && !dlAt && !q.ok && !!q.why && q.why !== "not loaded yet"; }
  function gone() { if (!own()) return ""; var a = evBad && !evAt, b = noDue();
    return a || b ? (a && b ? "Your latest ships and your deadlines are" : a ? "Your latest ships are" : "Your deadlines are") + " not loaded. Only part of the path is here." : ""; }
  function build() {
    WK.renders++; built = today(); say = gone(); var past = W.stops.filter(function (s) { return s.k !== "ahead"; }), ahead = W.stops.filter(function (s) { return s.k === "ahead"; });
    var due = dl.filter(function (x) { return days(x.d) >= 0; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }).map(function (x) { return { k: "due", d: x.d, t: x.t, next: x.next, link: x.link, n: days(x.d), i: ico(x.t) }; });
    N = past.concat(ships, [{ k: "today" }], due, ahead); T = past.length + ships.length;
    var lessons = N.filter(function (s) { return s.l; }).length;
    root.innerHTML = '<p class="wsub"' + (info ? "" : " hidden") + ">Behind you: every ship and what it taught. Ahead: your deadlines, with days left. Tap any stop.</p>" +
      '<div class="hud"><button class="info chip" type="button" data-winfo aria-label="What this is" aria-expanded="' + info + '">' + ic("info") + '</button><span class="chip">' + ic("steps") + ' <b>' + T + '</b> behind</span><span class="chip">' + ic("book") + ' <b>' + lessons + "</b> lessons</span>" +
      due.map(function (x, j) { return '<button type="button" class="chip due" data-i="' + (T + 1 + j) + '">' + ic(x.i) + " <b>" + left(x.n) + "</b> " + esc(x.t) + "</button>"; }).join("") + "</div>" +
      (gone() ? '<p class="wsub wgone" role="status">' + gone() + "</p>" : "") +
      '<div class="trail"><div class="road" style="width:' + ((N.length - 1) * GAP + PAD * 2) + 'px">' +
      N.map(function (s, i) { return '<button type="button" class="st ' + s.k + '" data-i="' + i + '" style="left:' + (PAD + i * GAP) + 'px" aria-label="' + esc(s.k === "today" ? "Today" : (s.k === "due" ? left(s.n) + " left: " : (s.d || "") + ": ") + s.t) + '">' + (s.k === "due" ? "<em>" + left(s.n) + "</em>" : "") + "</button>"; }).join("") +
      '<div class="who" aria-hidden="true"><i><span class="me"></span></i><i><span class="dog"></span></i></div></div></div><div class="wcard" aria-live="polite"></div>' +
      '<div class="ctl"><button class="btn" type="button" data-w="back">← Back</button><button class="btn" type="button" data-w="today">Today</button><button class="btn hot" type="button" data-w="next">Walk on →</button></div>';
    ISO.fill(root); root.querySelector(".road").prepend(ground(N.length * GAP + PAD)); root.querySelectorAll(".st").forEach(function (b, i) { b.prepend(place(N[i], i)); });
    root.querySelector(".me").append(person()); root.querySelector(".dog").append(pup());
    cur = -1; go(T, true);
  }
  function card(s) {
    if (s.k === "today") { var nx = N[T + 1] && N[T + 1].k === "due" ? N[T + 1] : null, d = new Date();
      return "<small>Today · " + DAY[d.getDay()] + " " + d.getDate() + " " + MON[d.getMonth()] + "</small><b>You and Nova are here</b><p>" + (nx ? "Next up: " + ic(nx.i) + " " + esc(nx.t) + '<em class="dleft">' + left(nx.n) + (nx.n ? " left" : "") + "</em>" : noDue() ? "Your deadlines are not loaded." : "Nothing due. Walk on.") + "</p>"; }
    if (s.k === "due") return "<small>" + dm(s.d) + " · Deadline</small><b>" + esc(s.t) + '<em class="dleft">' + left(s.n) + (s.n ? " left" : "") + "</em></b><p>" + ic("flag") + " " + esc(s.next) + '</p><div class="row">' + (s.link && !demo ? '<a class="btn go" target="_blank" rel="noopener" href="' + esc(SAFEURL(s.link)) + '">Go ' + ic("out") + '</a>' : "") + '<a class="btn" href="#control" data-tab="control">Tick it off in HQ ›</a></div>';
    return "<small>" + esc(s.d || "") + " · " + LBL[s.k] + "</small><b>" + esc(s.t) + "</b><p>" + esc(s.s || "") + "</p>" + (s.l ? '<p class="lesson">' + ic("book") + ' ' + esc(s.l) + "</p>" : "");
  }
  function go(i, quiet) {
    i = Math.max(0, Math.min(N.length - 1, i)); var who = root.querySelector(".who"), trail = root.querySelector(".trail"); if (!who) return;
    who.classList.toggle("back", i < cur); who.style.left = (PAD + i * GAP) + "px";
    if (!quiet) { who.classList.add("go"); setTimeout(function () { who.classList.remove("go"); }, 900); }
    cur = i; trail.scrollTo({ left: Math.max(0, PAD + i * GAP - trail.clientWidth / 2), behavior: quiet ? "instant" : "smooth" });
    root.querySelectorAll(".st").forEach(function (b, j) { b.classList.toggle("cur", j === i); });
    var w = root.querySelector(".wcard"), t = document.createElement("div"), m = place(N[i], i); w.innerHTML = card(N[i]); ISO.fill(w); // the card stands next to the place it talks about
    m.setAttribute("viewBox", "0 14 60 84"); t.append.apply(t, [].slice.call(w.childNodes)); w.append(m, t);
  }
  root.addEventListener("click", function (e) {
    if (e.target.closest("[data-winfo]")) { info = !info; var p = root.querySelector(".wsub"); p.hidden = !info; e.target.closest("[data-winfo]").setAttribute("aria-expanded", info); return; }
    var b = e.target.closest("[data-i]"); if (b) return go(+b.dataset.i);
    var w = e.target.closest("[data-w]"); if (w) go(w.dataset.w === "today" ? T : cur + (w.dataset.w === "next" ? 1 : -1));
  });
  var toShips = function (ev) { return (ev || []).filter(function (e) { return e && e.k === "ship" && e.t && e.d; }).slice(-5).map(function (e) { return { k: "ship", d: dm(e.d), t: window.MGRNEWS ? window.MGRNEWS(e) : e.t, s: e.x }; }); };
  var WK = window.WALK = { renders: 0, read: function () { return W ? { stops: N, past: T, gone: gone(), left: left, when: dm, word: LBL } : null; } }; // test hook: how many times the path was rebuilt
  // C63d: the owner's queue event also carries the pulse events the Control Room just reloaded (timer + sync beacon), so the
  // latest ships land on the path in the same single rebuild, with no request from this file.
  function queue(q) { if (!q || !q.dl) return; var own = document.documentElement.classList.contains("owner"); if (!q.demo && !own) return; dl = q.dl; dlAt = true; demo = !!q.demo;
    if (own && !q.demo && q.ev && q.ev.length) { ships = toShips(q.ev); evAt = true; } if (W) build(); }
  document.addEventListener("mgr-queue", function (e) { queue(e.detail); });
  var say = ""; document.addEventListener("mgr-queue-state", function () { if (W && gone() !== say) build(); });
  document.addEventListener("mgr-data", function (e) { if (e.detail.name !== "pulse.json" || e.detail.err || !W || !evBad) return; MGRDATA("pulse.json").then(function (j) { evAt = true; evBad = false; ships = toShips(j.events); build(); }, function () {}); });
  document.addEventListener("mgr-day", function () { if (W && built !== today()) build(); });
  // the tab may be hidden while this draws: centre again when it is opened (tabs.js says when)
  var recentre = function () { if (cur > -1 && root.querySelector(".trail").clientWidth) go(cur, true); };
  addEventListener("resize", recentre);
  // however it comes into view (a direct link, a door, a fold that opens), the moment it has a width it is centred
  var had = 0; new ResizeObserver(function () { var w = root.clientWidth; if (w && !had) recentre(); had = w; }).observe(root);
  // the calm list takes this part into itself while the page starts, and a moved part loses its sideways scroll
  new MutationObserver(function (l) { if (l.some(function (m) { return [].indexOf.call(m.addedNodes, root) > -1; })) recentre(); }).observe(root.parentNode, { childList: true, subtree: true });
  document.addEventListener("mgr-tab", function (e) { if (e.detail === "walk") recentre(); });
  Object.defineProperty(root, "_walk", { value: { go: function (i) { go(i); }, get today() { return T; } } });
  var base = document.currentScript ? document.currentScript.src : location.href;
  Promise.all([fetch(new URL("walk.json", base), { cache: "no-cache" }).then(function (r) { return r.json(); }),
    window.MGRDATA ? MGRDATA("pulse.json").catch(function () { return null; }) : null]).then(function (r) {
    W = r[0];
    if (r[1]) evAt = true; else evBad = true; ships = toShips((r[1] || {}).events);
    if (window.MGRQ) queue(window.MGRQ); if (!N.length) build();
  });
})();
