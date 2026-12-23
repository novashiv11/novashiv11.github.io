// ShivOps Core, part 2 of 2: the picture and the hands. A full-screen layer of living shapes over the app, opened by #core or le-core = 1 (shell.js).
// Every place is a shape made of light. Tap = go in. The last tap always shows what is inside: the real rows from core_data.js.
// Settings sit behind one quiet button, are kept on this device only, and each one really changes the picture.
// An answer to something that needs him goes through MGRDECIDE / MGRDONE, the same buttons and the same words as on Quests and HQ.
// Text goes in as text nodes only. It asks for nothing over the network. It stops drawing when hidden, and with reduced motion it draws only when something changes.
(function () {
  "use strict";
  const W = window, D = document, DATA = W.COREDATA, TAU = Math.PI * 2;
  const motion = W.matchMedia("(prefers-reduced-motion: reduce)");
  let still = motion.matches;

  // ---------- 1. what is kept on this device ----------
  const KEEP = "le-core-look", KEEP_MORE = "le-core-more";
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* a full or closed store: the look lasts until the page closes */ } };
  let looks = read(KEEP, {});

  // ---------- 2. the options. Each is a row of steps, so one dial sets them all. Only options with a real effect are here ----------
  const COLOURS = ["#5CB8FF", "#6FD8F2", "#4FD1BD", "#B7E36B", "#F2D27A", "#D9B08C", "#FF9A73", "#E9C7D6", "#A88BFF", "#8FA8FF", "#CFE6F2"];
  const COLOUR_NAMES = ["Blue", "Cyan", "Teal", "Lime", "Sand", "Clay", "Coral", "Rose", "Violet", "Sky", "Ice"];
  const SHAPES = ["ico", "cube", "octa", "tower", "floors", "globe", "ring", "strand", "knot", "radar", "arch", "house", "book"];
  const SHAPE_NAMES = ["Star", "Cube", "Gem", "Tower", "Floors", "Globe", "Ring", "Strand", "Knot", "Radar", "Arch", "House", "Book"];
  const steps = n => Array.from({ length: n }, (_, i) => String(i + 1));
  const OPTIONS = [
    { g: "Look", k: "colour", l: "Colour", s: COLOUR_NAMES }, { g: "Look", k: "shape", l: "Shape", s: SHAPE_NAMES }, { g: "Look", k: "size", l: "Size", s: steps(9), d: 4 },
    { g: "Look", k: "glow", l: "Glow", s: steps(9), d: 4 }, { g: "Look", k: "spin", l: "Spin", s: ["Off"].concat(steps(8)), d: 3 }, { g: "Look", k: "solid", l: "Points of light", s: steps(9), d: 5 },
    { g: "Place", k: "near", l: "Distance", s: ["Closest", "Close", "Normal", "Far"], d: 2 }, { g: "Place", k: "text", l: "Words under it", s: ["Name only", "Name and number", "Everything"], d: 1 },
    { g: "Place", k: "show", l: "Show its links", s: ["Off", "On"], d: 0 }, { g: "Place", k: "lock", l: "Lock its look", s: ["Off", "On"], d: 0 }
  ];
  const optionsFor = n => OPTIONS.filter(o => o.k === "show" ? (n.near || []).length : o.k !== "spin" || !still); // only places have links to show; with less motion nothing spins, so no such switch
  const own = n => looks[n.id] || {};
  function get(n, k) {
    const v = own(n)[k]; if (v !== undefined) return v;
    if (k === "colour") return Math.max(0, COLOURS.indexOf(n.c)); if (k === "shape") return Math.max(0, SHAPES.indexOf(n.g || "cube"));
    return OPTIONS.find(o => o.k === k).d;
  }
  // a colour he gave a place is worn by everything inside it, until he gives that its own
  function colour(n) { for (let x = n; x; x = x.p) if (own(x).colour !== undefined) return COLOURS[own(x).colour]; return n.c || "#CFE6F2"; }
  const PINK = "#FF4FA3", RED = "#FF6B5E";
  const tone = n => n.s === "you" ? PINK : n.s === "bad" ? RED : colour(n);

  // ---------- 3. the shapes: lines, and points spread along them. Each is worked out the first time it is needed ----------
  const NP = 4800;
  const ringOf = (y, r, n, v, e) => { const b = v.length; for (let i = 0; i < n; i++) { v.push([Math.cos(i / n * TAU) * r, y, Math.sin(i / n * TAU) * r]); e.push([b + i, b + (i + 1) % n]); } return b; };
  const joinNear = (v, d) => { const e = []; v.forEach((a, i) => v.forEach((b, j) => { if (j > i && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < d) e.push([i, j]); })); return e; };
  const boxOf = (x0, x1, y0, y1, z0, z1, v, e) => { const b = v.length; for (const y of [y0, y1]) for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) v.push([x, y, z]); for (let i = 0; i < 4; i++) e.push([b + i, b + (i + 1) % 4], [b + 4 + i, b + 4 + (i + 1) % 4], [b + i, b + 4 + i]); return b; };
  function tubeOf(f, n, m, r) { // a pipe that follows a closed curve
    const v = [], e = []; for (let i = 0; i < n; i++) { const c = f(i / n * TAU), d = f((i + .5) / n * TAU), t = d.map((x, q) => x - c[q]); let l = Math.hypot(...t); const T = t.map(x => x / l); let u = [T[1], -T[0], 0]; l = Math.hypot(...u) || 1; u = u.map(x => x / l);
      const w = [T[1] * u[2] - T[2] * u[1], T[2] * u[0] - T[0] * u[2], T[0] * u[1] - T[1] * u[0]];
      for (let j = 0; j < m; j++) { const a = j / m * TAU; v.push(c.map((x, q) => x + r * (Math.cos(a) * u[q] + Math.sin(a) * w[q]))); e.push([i * m + j, i * m + (j + 1) % m], [i * m + j, (i + 1) % n * m + j]); } }
    return [v, e]; }
  const MAKE = {
    ico() { const p = (1 + Math.sqrt(5)) / 2, q = Math.hypot(1, p), v = []; for (const a of [-1, 1]) for (const b of [-p, p]) v.push([0, a / q, b / q], [a / q, b / q, 0], [b / q, 0, a / q]);
      const m = v.concat(joinNear(v, 1.1).map(([a, b]) => { const c = v[a].map((x, i) => x + v[b][i]), l = Math.hypot(...c); return c.map(x => x / l); })); return [m, joinNear(m, .63)]; },
    cube() { const v = [], e = []; boxOf(-.62, .62, -.62, .62, -.62, .62, v, e); boxOf(-.31, .31, -.31, .31, -.31, .31, v, e); for (let i = 0; i < 8; i++) e.push([i, i + 8]); return [v, e]; },
    octa() { const v = [[0, -1, 0], [0, 1, 0]], e = []; for (const r of [.8, .45]) { const b = ringOf(0, r, 6, v, e); for (let i = 0; i < 6; i++) e.push([0, b + i], [1, b + i]); } return [v, e]; },
    tower() { const v = [], e = []; for (let k = 0; k < 7; k++) { const b = ringOf(-.95 + k * .32, .66 - .42 * Math.sin(k / 6 * Math.PI), 14, v, e); if (k) for (let i = 0; i < 14; i += 2) e.push([b + i, b - 14 + i]); } return [v, e]; },
    floors() { const v = [], e = []; for (let k = 0; k < 4; k++) { const s = .74 - k * .13, y = .75 - k * .45; boxOf(-s, s, y, y - .34, -s, s, v, e); } return [v, e]; },
    globe() { const v = [], e = []; for (let k = 1; k < 8; k++) { const a = k / 8 * Math.PI; ringOf(-Math.cos(a) * .95, Math.sin(a) * .95, 16, v, e); } for (let k = 0; k < 6; k++) for (let i = 0; i < 16; i += 2) e.push([k * 16 + i, k * 16 + 16 + i]); return [v, e]; },
    ring: () => tubeOf(a => [Math.cos(a) * .7, Math.sin(a) * .7, 0], 20, 6, .27),
    knot: () => tubeOf(a => [(Math.sin(a) + 2 * Math.sin(2 * a)) * .31, (Math.cos(a) - 2 * Math.cos(2 * a)) * .31, -Math.sin(3 * a) * .36], 60, 5, .13),
    strand() { const v = [], e = []; for (let i = 0; i < 26; i++) { const a = i * .44, y = -1 + i / 12.5; v.push([Math.cos(a) * .55, y, Math.sin(a) * .55], [-Math.cos(a) * .55, y, -Math.sin(a) * .55]); if (i) e.push([i * 2, i * 2 - 2], [i * 2 + 1, i * 2 - 1]); if (i % 2) e.push([i * 2, i * 2 + 1]); } return [v, e]; },
    radar() { const v = [], e = []; for (let k = 0; k < 5; k++) ringOf(.55 - k * k * .06, .16 + k * .2, 20, v, e); const b = v.length; v.push([0, .62, 0], [0, -.75, 0]); e.push([b, b + 1]); for (let i = 0; i < 20; i += 5) e.push([b, 80 + i]); return [v, e]; },
    arch() { const v = [], e = []; for (const z of [-.22, .22]) for (const r of [.86, .52]) { const b = v.length; v.push([-r, .85, z]); for (let i = 0; i <= 14; i++) { const a = Math.PI + i / 14 * Math.PI; v.push([Math.cos(a) * r, -.05 + Math.sin(a) * r, z]); } v.push([r, .85, z]); for (let i = 0; i < 16; i++) e.push([b + i, b + i + 1]); }
      for (let i = 0; i < 17; i += 2) e.push([i, i + 17], [i, i + 34], [i + 17, i + 51], [i + 34, i + 51]); return [v, e]; },
    house() { const v = [], e = []; boxOf(-.62, .62, .8, -.1, -.5, .5, v, e); const b = v.length; v.push([0, -.8, -.5], [0, -.8, .5]); e.push([b, b + 1], [4, b], [5, b], [6, b + 1], [7, b + 1]); boxOf(-.16, .16, .8, .3, .5, .52, v, e); return [v, e]; },
    book() { const v = [], e = []; for (let k = 0; k < 7; k++) { const a = Math.PI * (1.08 + k / 6 * .84), x = Math.cos(a), y = Math.sin(a), b = v.length; v.push([0, .55, -.72], [0, .55, .72], [x * .95, .55 + y * .95, .72], [x * .95, .55 + y * .95, -.72]); e.push([b, b + 1], [b + 1, b + 2], [b + 2, b + 3], [b + 3, b]); } return [v, e]; }
  };
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const wires = {}, points = {};
  const wire = k => wires[k] || (wires[k] = MAKE[k]());
  function pointsOf(k) {
    if (points[k]) return points[k];
    const [v, e] = wire(k), L = e.map(([a, b]) => Math.hypot(...v[a].map((x, i) => x - v[b][i]))), total = L.reduce((a, b) => a + b), p = new Float32Array(NP * 3);
    for (let i = 0; i < NP; i++) { let t = rnd() * total, j = 0; while (j < L.length - 1 && t > L[j]) t -= L[j++]; const f = rnd(), [a, b] = e[j], q = i % 6 ? 1 : .35 + rnd() * .5; for (let d = 0; d < 3; d++) p[i * 3 + d] = (v[a][d] + (v[b][d] - v[a][d]) * f) * q + (rnd() - .5) * .03; }
    return points[k] = p;
  }

  // ---------- 4. the layer itself ----------
  const el = (tag, cls, text, at) => { const e = D.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; for (const k in at || {}) e.setAttribute(k, at[k]); return e; };
  const icon = d => { const N = "http://www.w3.org/2000/svg", s = D.createElementNS(N, "svg"), p = D.createElementNS(N, "path"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", d); s.append(p); return s; };
  const I = { close: "M6 6l12 12M18 6L6 18", look: "M4 8h9M17 8h3M4 16h3M11 16h9M15 5.5v5M9 13.5v5", go: "M9 5l7 7-7 7", left: "M15 5l-7 7 7 7" };
  const layer = el("div", "co-root", null, { role: "dialog", "aria-modal": "true", "aria-label": "ShivOps Core", tabindex: "-1", "data-testid": "core", hidden: "" });
  const glc = el("canvas"), flat = el("canvas"), stage = el("div", "co-stage"), names = el("div", "co-names");
  const centre = el("p", "co-centre", null, { "data-testid": "core-centre" }), cN = el("b"), cW = el("span"); centre.append(cN, cW); stage.append(glc, flat, names, centre);
  const top = el("header", "co-top"), crumbs = el("nav", "co-crumbs", null, { "aria-label": "You are here" }), sample = el("span", "co-sample", "Sample", { "data-testid": "core-sample" });
  const bLook = el("button", "co-ib", null, { type: "button", "aria-label": "Change the look", "data-testid": "core-look" }), bClose = el("button", "co-ib", null, { type: "button", "aria-label": "Close the Core", "data-testid": "core-close" }); bLook.append(icon(I.look)); bClose.append(icon(I.close)); top.append(crumbs, sample, bLook, bClose);
  const dial = el("div", "co-dial", null, { role: "slider", tabindex: "0", hidden: "" }), dialWords = el("p", "co-dialw", null, { hidden: "" }), dN = el("span"), dV = el("b"); dialWords.append(dN, dV);
  const dock = el("div", "co-dock"), said = el("p", "co-say", "", { role: "status", "data-testid": "core-say" }), side = el("div", "co-side", null, { hidden: "" }), tips = el("div", "co-tips", null, { hidden: "" });
  const timeRow = el("label", "co-time", null, { hidden: "" }), tWord = el("output", "", "Today"), tIn = el("input", "", null, { type: "range", min: "-14", max: "14", value: "0", "aria-label": "Time in days", "data-testid": "core-time" }); timeRow.append(tWord, tIn);
  const bar = el("div", "co-bar"), box = el("input", "", null, { placeholder: "Type or speak", "aria-label": "Type or speak: a place, a word to find, or a command", autocomplete: "off", enterkeyhint: "go", "data-testid": "core-box" }), bTime = el("button", "", "Time", { type: "button", "aria-pressed": "false", "data-testid": "core-time-on" }), bMore = el("button", "", "Calm", { type: "button", "aria-label": "How much to show", "data-testid": "core-more" }); bar.append(box, bTime, bMore); dock.append(said, side, tips, timeRow, bar);
  const panel = el("section", "co-panel", null, { "aria-label": "What is inside", "data-testid": "core-panel", hidden: "" });
  layer.append(stage, top, dial, dialWords, dock, panel); D.body.append(layer);

  // ---------- 5. where he is ----------
  let root = DATA.build(), cur = root, focus = null, mode = "", opt = OPTIONS[0], T = 0, detail = Math.min(3, Math.max(0, read(KEEP_MORE, 1))), open = false, depth = 0, deep = false, undo = [], picked = null;
  const known = id => { let n = DATA.get(id || ""); while (!n && id) { id = id.includes("/") ? id.slice(0, id.lastIndexOf("/")) : ""; n = DATA.get(id); } return n || root; };
  const now = n => DATA.when(n, T);
  const inside = (n, p) => { for (let x = n; x; x = x.p) if (x.id === p.id) return true; return false; };

  // ---------- 6. the light: WebGL. Without it the names, numbers and rows still work, over plain circles ----------
  let gl = null, prog, sky, blit, U = {}, K = {}, buf = {}, skyTex, skyFb, skySize = "", quality = 1, frames = 0, spent = 0, dpr = 1;
  const VS_CLOUD = `attribute vec3 a,b;attribute float s;uniform mat3 M;uniform vec2 c,z;uniform vec4 w3;uniform float r,m,sp,al,ps,ho,t;varying float v,w;
    void main(){vec3 p=mix(a,b,m);vec3 d=normalize(p+.6*sin(vec3(s*91.,s*47.+2.,s*73.+4.)+t*.35));p+=d*sp*(.15+s*1.5);p+=.012*sin(t*1.7+s*60.);p=M*p;float k=1./(1.-clamp(p.z,-2.,1.6)*.3);vec2 q=c+p.xy*r*k;vec2 o=q-w3.xy;float dd=length(o)+.01;q+=o/dd*w3.w*16.*exp(-pow((dd-w3.z)/46.,2.));gl_Position=vec4(q.x/z.x*2.-1.,1.-q.y/z.y*2.,0.,1.);
    gl_PointSize=ps*k*(.55+s*.9);float h=length(p.xy);w=smoothstep(.1,.0,abs(p.y-1.3*sin(t*.55)));v=al*(.18+.82*smoothstep(-.9,.9,p.z))*mix(1.,smoothstep(.28,.85,h),ho)*(.75+.25*sin(t*2.+s*40.));}`;
  const FS_CLOUD = `precision mediump float;uniform vec3 k;uniform float L;varying float v,w;void main(){float e=L>.5?1.:pow(max(0.,1.-2.*length(gl_PointCoord-.5)),1.4);vec3 c=mix(k,vec3(1.),clamp(v*.35+w*.6,0.,1.));gl_FragColor=vec4(c*v*e*(1.+w*.6),1.);}`;
  const VS_FLAT = "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";
  const FS_SKY = `precision highp float;uniform vec2 z,px,tl;uniform float t;uniform vec3 a,b;uniform vec4 f,w3;
    float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
    void main(){vec2 q=gl_FragCoord.xy/px*z;q.y=z.y-q.y;vec2 g=q/210.+tl;float c1=n(g+t*.03),c2=n(g*2.1-t*.04+c1*1.6),c=c1*.62+c2*.38;float d=distance(q,f.xy);float e=d+(c2-.5)*170.;float k=smoothstep(f.z,f.z-150.,e);
    float dr=distance(q,w3.xy);float ring=w3.w*exp(-pow((dr-w3.z)/30.,2.));float v=smoothstep(.34,.86,c+ring*.1);vec3 col=mix(a,b,k);vec3 o=vec3(.030,.036,.055)+col*(v*.25+.02)+b*f.w*.34*exp(-pow((e-f.z)/70.,2.))+b*ring*.13;gl_FragColor=vec4(o+(h(q)-.5)*.012,1.);}`;
  const FS_BLIT = "precision highp float;varying vec2 v;uniform sampler2D s;void main(){float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;gl_FragColor=vec4(texture2D(s,v).rgb+n*.014,1.);}";
  const store = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const feed = (i, b, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); };
  function program(vs, fs, attrs) {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); }
    attrs.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("no light"); return p;
  }
  function light() {
    gl = glc.getContext("webgl", { alpha: false, antialias: true, powerPreference: "low-power" }); layer.classList.toggle("co-dim", !gl); if (!gl) return;
    try {
      prog = program(VS_CLOUD, FS_CLOUD, ["a", "b", "s"]); sky = program(VS_FLAT, FS_SKY, ["a"]); blit = program(VS_FLAT, FS_BLIT, ["a"]); U = {}; K = {}; buf = {};
      "M c z r m sp al ps ho t k L w3".split(" ").forEach(u => { U[u] = gl.getUniformLocation(prog, u); }); "z px tl t a b f w3".split(" ").forEach(u => { K[u] = gl.getUniformLocation(sky, u); });
      buf.s = store(new Float32Array(NP).map(() => rnd())); buf.q = store(new Float32Array([-1, -1, 3, -1, -1, 3]));
      const dust = new Float32Array(1200); for (let i = 0; i < 400; i++) { const y = 1 - 2 * (i + .5) / 400, q = Math.sqrt(1 - y * y), a = i * 2.39996, d = 1 + rnd() * 1.6; dust.set([Math.cos(a) * q * d, y * d, Math.sin(a) * q * d], i * 3); } buf.d = store(dust);
      skyTex = gl.createTexture(); skyFb = gl.createFramebuffer(); skySize = ""; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    } catch (e) { gl = null; layer.classList.add("co-dim"); }
  }
  glc.addEventListener("webglcontextlost", e => { e.preventDefault(); gl = null; layer.classList.add("co-dim"); }); glc.addEventListener("webglcontextrestored", () => { light(); kick(); });
  const shapeBuf = k => { if (!buf[k]) { const [v, e] = wire(k), l = new Float32Array(e.flatMap(([a, b]) => [...v[a], ...v[b]])); buf[k] = [store(pointsOf(k)), store(l), l.length / 3]; } return buf[k]; };
  const turnBy = (ax, ay) => { const c = Math.cos(ay), s = Math.sin(ay), C = Math.cos(ax), Z = Math.sin(ax); return [c, s * Z, -s * C, 0, C, Z, s, -c * Z, c * C]; };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  // one shape of light
  function cloud(e) {
    if (e.a < .01 || e.r < 2) return; const f = SHAPES[get(e.n, "shape")]; if (e.shape !== f) { e.from = e.shape || f; e.shape = f; e.m = still || e.from === f ? 1 : 0; }
    const c = rgb(tone(e.n)), grey = (c[0] + c[1] + c[2]) / 3, fade = T < 0 ? Math.min(.75, -T * .06) : 0, B = shapeBuf(f), A = shapeBuf(e.from);
    gl.uniformMatrix3fv(U.M, false, turnBy(tilt.x + .12, tilt.y + e.rot)); gl.uniform2f(U.c, e.x, e.y); gl.uniform1f(U.r, e.r); gl.uniform1f(U.m, e.m); gl.uniform1f(U.sp, e.sp + Math.max(0, T) * .022); gl.uniform1f(U.ho, e.ho); gl.uniform3f(U.k, ...c.map(x => x + (grey - x) * fade));
    if (e.m > .98 && e.sp < .05) { gl.uniform1f(U.L, 1); gl.uniform1f(U.al, e.a * (T > 0 ? .1 : .34)); gl.uniform1f(U.ps, 1); feed(0, B[1], 3); feed(1, B[1], 3); gl.disableVertexAttribArray(2); gl.vertexAttrib1f(2, .3); gl.drawArrays(gl.LINES, 0, B[2]); }
    const dense = (get(e.n, "solid") + 1) / 6; gl.uniform1f(U.L, 0); gl.uniform1f(U.al, e.a * (.35 + get(e.n, "glow") * .13)); gl.uniform1f(U.ps, dpr * (e.r > 50 ? 3.1 : 2.3) * (1 + get(e.n, "glow") * .09)); feed(0, A[0], 3); feed(1, B[0], 3); feed(2, buf.s, 1);
    gl.drawArrays(gl.POINTS, 0, Math.min(NP, Math.round(Math.max(300, Math.min(3000, e.r * e.r * .5)) * dense * quality)));
  }
  // the sky is soft, so it is painted small (one pixel in nine, before the screen's own density) and stretched; lines and points stay sharp
  function paintLight() {
    const sw = Math.max(64, Math.ceil(vw / 3)), sh = Math.max(64, Math.ceil(vh / 3)); gl.bindTexture(gl.TEXTURE_2D, skyTex);
    if (skySize !== sw + "x" + sh) { skySize = sw + "x" + sh; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, sw, sh, 0, gl.RGB, gl.UNSIGNED_BYTE, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, skyFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, skyTex, 0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, skyFb); gl.viewport(0, 0, sw, sh); gl.useProgram(sky); gl.disable(gl.BLEND); feed(0, buf.q, 2); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
    gl.uniform2f(K.z, vw, vh); gl.uniform2f(K.px, sw, sh); gl.uniform2f(K.tl, tilt.y * .35 + 3, tilt.x * .35 + 5); gl.uniform1f(K.t, clock); gl.uniform3f(K.a, ...flood.a); gl.uniform3f(K.b, ...flood.b); gl.uniform4f(K.f, flood.x, flood.y, flood.r, flood.s); gl.uniform4f(K.w3, wave.x, wave.y, wave.r, wave.s); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, glc.width, glc.height); gl.useProgram(blit); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND);
    gl.useProgram(prog); gl.uniform4f(U.w3, wave.x, wave.y, wave.r, wave.s); gl.uniform2f(U.z, vw, vh); gl.uniform1f(U.t, clock);
    gl.uniformMatrix3fv(U.M, false, turnBy(tilt.x * .25, tilt.y * .25 + clock * .01)); gl.uniform2f(U.c, cx, cy); gl.uniform1f(U.r, Math.max(vw, vh) * .42); gl.uniform1f(U.m, 0); gl.uniform1f(U.sp, 0); gl.uniform1f(U.ho, 0); gl.uniform1f(U.al, .42); gl.uniform1f(U.ps, 1.7 * dpr); gl.uniform3f(U.k, .55, .7, .85); gl.uniform1f(U.L, 0);
    feed(0, buf.d, 3); feed(1, buf.d, 3); gl.disableVertexAttribArray(2); gl.vertexAttrib1f(2, .5); gl.drawArrays(gl.POINTS, 0, 400);
    for (const e of ents.values()) cloud(e);
  }

  // ---------- 7. the sky is his: colour floods from where he touched, and every decision he made is a star ----------
  const homeColour = () => DATA.needs().length ? "#7A4FA8" : "#3A93B8";
  const flood = { a: rgb("#3A93B8"), b: rgb("#3A93B8"), x: 0, y: 0, r: 9999, s: 0 }, wave = { x: 0, y: 0, r: 0, s: 0 }, tilt = { x: .3, y: 0, vx: 0, vy: 0 };
  let touchX = null, touchY = null, stars = [];
  function floodTo(c, x, y) { const n = rgb(c); if (n.join() === flood.b.join()) return; flood.a = flood.b; flood.b = n; flood.x = x === undefined ? touchX === null ? cx : touchX : x; flood.y = y === undefined ? touchY === null ? cy : touchY : y; flood.r = 0; }
  layer.addEventListener("pointerdown", e => { touchX = wave.x = e.clientX; touchY = wave.y = e.clientY; wave.r = 0; wave.s = 1; kick(); }, true);
  function readStars() {
    const l = DATA.stars().slice(-240), n = Math.max(113, l.length); if (l.length === stars.length && l.every((s, i) => s.t === stars[i].t && s.day === stars[i].day)) return;
    stars = l.map((s, i) => { const y = 1 - 2 * ((i * 37 % n) + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996; return Object.assign(s, { p: [Math.cos(a) * q, y * .9, Math.sin(a) * q], c: i % 9 ? "#DCEBF5" : COLOURS[i % 8], b: clock - 1.2, x: 0, y: 0 }); }); picked = null;
  }
  function onRecord() { if (!T) return ""; const d = new Date(); d.setDate(d.getDate() + T); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); } // a star is not there before its day
  function drawStars() {
    const ax = tilt.x * .3, ay = tilt.y * .3 + clock * .012, c = Math.cos(ay), s = Math.sin(ay), C = Math.cos(ax), Z = Math.sin(ax), far = Math.max(vw, vh) * .62, day = onRecord(); let prev = null;
    stars.forEach((z, i) => { z.on = !day || z.day <= day; if (!z.on) return; const p = z.p, d = -s * C * p[0] + Z * p[1] + c * C * p[2]; z.x = cx + (c * p[0] + s * p[2]) * far; z.y = cy + (s * Z * p[0] + C * p[1] - c * Z * p[2]) * far; const v = .3 + .7 * (d * .5 + .5), age = still ? 9 : clock - z.b, a = v * (focus ? .3 : .8) * Math.min(1, age) * (.72 + .28 * Math.sin(clock * 1.3 + i));
      if (prev && i % 4 && Math.hypot(prev.x - z.x, prev.y - z.y) < vw * .5) { ctx.globalAlpha = a * .13; ctx.strokeStyle = "#DCEBF5"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(z.x, z.y); ctx.stroke(); }
      prev = z; dot(z.x, z.y, 1 + v, z.c, a); dot(z.x, z.y, (1 + v) * 3.2, z.c, a * .12); if (z === picked) { ctx.globalAlpha = 1; ctx.strokeStyle = "#EAF3F8"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(z.x, z.y, 12, 0, TAU); ctx.stroke(); } });
  }
  function pickStar(x, y) { let m = null, d = 30; for (const z of stars) { if (!z.on) continue; const q = Math.hypot(z.x - x, z.y - y); if (q < d) { d = q; m = z; } } picked = m; if (m) say("You decided: " + m.t + (m.when ? ", " + m.when : "")); return m; }

  // ---------- 8. things ease to their places, so every move can be interrupted ----------
  let vw = 360, vh = 740, cx = 180, cy = 300, R = 80, topH = 60, foot = 640, clock = 0, last = 0, ctx = flat.getContext("2d");
  const ents = new Map();
  function ent(n, x, y, r, a, sp) { let e = ents.get(n.id); if (!e) { e = { n, x, y, r, a, sp: sp || 0, ho: 0, m: 1, rot: [...n.id].reduce((t, c) => t + c.charCodeAt(0), 0) % 7 }; ents.set(n.id, e); } e.n = n; return e; }
  const wide = () => vw >= 760 || vw > vh * 1.3, LABEL = 44;
  const orb = n => (cur.kids.length > 7 ? 25 : 30) * (.62 + get(n, "size") * .095) * (vh < 480 ? .72 : vw < 760 ? 1 : 1.35);
  // the places stand on a ring; a crowded ring is squarer, so names never touch
  let track = null, trackKey = "";
  function ring() {
    const n = cur.kids.length, full = n > 7, low = vh < 480, r = orb({ id: "" }), rx = Math.min(vw / 2 - 52, full || low ? Math.max(300, vw * .33) : 290), ry = Math.min((foot - LABEL - topH - 2 * r) / 2, 285), key = [n, rx, ry, full || low].join();
    if (key === trackKey) return track; trackKey = key; const p = full || low ? .5 : 1, pts = []; let len = 0, px, py;
    for (let i = 0; i <= 360; i++) { const a = i / 360 * TAU - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), x = Math.sign(c) * Math.abs(c) ** p * rx, y = Math.sign(s) * Math.abs(s) ** p * ry; if (i) len += Math.hypot(x - px, y - py); pts.push([x, y, len]); px = x; py = y; }
    return track = { pts, len, n };
  }
  function slot(i) {
    const t = ring(), n = cur.kids[i]; let at = (i / t.n + (vh < 480 || t.n < 5 && t.n % 2 === 0 ? .5 / t.n : 0) + tilt.y * .06) % 1; if (at < 0) at++; at *= t.len; let lo = 0, hi = 360; while (hi - lo > 1) { const m = lo + hi >> 1; if (t.pts[m][2] <= at) lo = m; else hi = m; }
    const a = t.pts[lo], b = t.pts[hi], f = (at - a[2]) / (b[2] - a[2] || 1), pull = [.8, .9, 1, 1.05][get(n, "near")]; return { x: cx + (a[0] + (b[0] - a[0]) * f) * pull, y: cy + (a[1] + (b[1] - a[1]) * f) * pull };
  }
  const dialX = () => wide() ? (vw - panelW()) / 2 : vw / 2, panelW = () => wide() ? Math.min(460, vw * .54) + 32 : 0;
  const dialR = () => mode === "look" ? wide() ? Math.min((vw - panelW()) / 2 - 30, vh * .34, 210) : Math.min(vw * .36, vh * .17) : wide() ? Math.min(vh * .24, 150) : Math.min(vh * .075, 70);
  const dialY = () => wide() ? vh / 2 + 10 : topH + dialR() + (mode === "look" ? 14 : 6);
  function aim() {
    for (const e of ents.values()) Object.assign(e, { gx: e.x, gy: e.y, gr: e.r, ga: 0, gs: e.gs || 0, gh: 0, live: false });
    Object.assign(ent(cur, cx, cy, R * 3, 0, 1), { gx: cx, gy: cy, gr: R * (.72 + get(cur, "size") * .07), ga: focus ? 0 : 1, gs: 0, gh: 1, live: true });
    cur.kids.forEach((k, i) => { const s = slot(i); Object.assign(ent(k, cx, cy, 3, 0), { gx: s.x, gy: s.y, gr: orb(k), ga: focus ? 0 : .95, gs: 0, gh: 0, live: true }); });
    if (focus) Object.assign(ent(focus, dialX(), dialY(), 4, 0), { gx: dialX(), gy: dialY(), gr: dialR() * (mode === "look" ? .5 : .8) * (.55 + get(focus, "size") * .11), ga: 1, gs: 0, gh: 0, live: true });
  }
  const snap = e => { if (!e.live) ents.delete(e.n.id); else Object.assign(e, { x: e.gx, y: e.gy, r: e.gr, a: e.ga, sp: e.gs, ho: e.gh, m: 1 }); };

  // ---------- 9. the loop ----------
  let raf = 0, quiet = 0, skip = false;
  const kick = () => { quiet = performance.now(); if (open && !raf && !D.hidden) raf = requestAnimationFrame(frame); };
  function frame(t) {
    raf = 0; if (!open || D.hidden) { last = 0; return; } if (!still) raf = requestAnimationFrame(frame);
    if (!still && t - quiet > 15000 && (skip = !skip)) return; // nobody has touched it for a while: every second picture is enough
    const real = last ? (t - last) / 1000 : 0, dt = Math.min(.05, real); last = t;
    if (!still && real > 0 && real < .5 && t - quiet < 15000) { spent += real; if (++frames > 40) { const a = spent / frames; quality = Math.max(.35, Math.min(1.5, a > .0215 ? quality * .8 : a < .0175 ? quality * 1.08 : quality)); if (quality < .4 && a > .03 && dpr > 1) { dpr = 1; size(); } frames = spent = 0; } } // a slow phone gets fewer points, a fast one more
    if (!still) clock += dt; tilt.x = Math.max(-1.2, Math.min(1.2, tilt.x + tilt.vx)); tilt.y += tilt.vy; tilt.vx *= .93; tilt.vy *= .93;
    const gone = [...ents.values()].filter(e => !e.live).map(e => [e, e.gx, e.gy, e.gr, e.gs]); aim(); for (const [e, x, y, r, s] of gone) if (!e.live) Object.assign(e, { gx: x, gy: y, gr: r, gs: s });
    const far = Math.hypot(vw, vh) + 400; flood.r = still ? far : Math.min(far, flood.r + dt * (380 + flood.r * 1.5)); flood.s = Math.max(0, 1 - flood.r / far); wave.r += dt * 620; wave.s = still ? 0 : Math.max(0, wave.s - dt * 1.15);
    const f = still ? 1 : 1 - Math.exp(-dt * 7);
    for (const e of ents.values()) { if (still) { snap(e); continue; } for (const [k, g] of [["x", "gx"], ["y", "gy"], ["r", "gr"], ["sp", "gs"], ["ho", "gh"]]) e[k] += (e[g] - e[k]) * f; e.a += (e.ga - e.a) * (1 - Math.exp(-dt * (e.live ? 5.5 : 8))); e.m = Math.min(1, e.m + dt * 1.5); e.rot += dt * get(e.n, "spin") * .11; if (!e.live && e.a < .015) ents.delete(e.n.id); }
    if (gl) paintLight(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); drawStars(); if (!gl) plain(); drawOver();
    for (const [id, b] of labels) { const e = ents.get(id); if (e) { b.style.transform = `translate(${e.x.toFixed(1)}px,${(e.y - 22).toFixed(1)}px)`; b.firstChild.style.height = (22 + e.gr * 1.1).toFixed(0) + "px"; b.style.opacity = Math.max(0, (e.a - .3) * 1.5).toFixed(2); } }
    const c = ents.get(cur.id); if (c) { centre.style.transform = `translate(${c.x.toFixed(1)}px,${cy}px) translate(-50%,-50%)`; centre.style.opacity = c.a.toFixed(2); }
  }
  D.addEventListener("visibilitychange", () => { last = 0; kick(); }); motion.addEventListener("change", () => { still = motion.matches; kick(); });

  // ---------- 10. over the light: work that flows, calls for him, links, the dial ----------
  function dot(x, y, r, c, a) { ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); ctx.fill(); }
  function halo(e, c, f, a) { ctx.globalAlpha = Math.max(0, a); ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(e.x, e.y, e.r * f, e.r * f * .42, -.25, 0, TAU); ctx.stroke(); }
  function plain() { for (const e of ents.values()) { if (e.a < .02) continue; dot(e.x, e.y, e.r, tone(e.n), e.a * .12); ctx.globalAlpha = e.a; ctx.strokeStyle = tone(e.n); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, TAU); ctx.stroke(); } }
  function beam(A, B, ca, cb, s) { const mx = (A.x + B.x) / 2 + (cy - (A.y + B.y) / 2) * .25, my = (A.y + B.y) / 2 + (cx - (A.x + B.x) / 2) * .25; for (let i = 0; i < 30; i++) { const q = (i / 30 + (still ? 0 : clock * .06)) % 1, a = (1 - q) ** 2, b = 2 * q * (1 - q), d = q * q; dot(a * A.x + b * mx + d * B.x, a * A.y + b * my + d * B.y, 1.5, q < .5 ? ca : cb, s * Math.sin(q * Math.PI) * Math.min(A.a, B.a)); } }
  function drawOver() {
    if (!focus) {
      const c = ents.get(cur.id); if (c) for (const n of cur.kids) { const e = ents.get(n.id); if (!e) continue;
        if (n.s === "run" && !T) for (let q = 0; q < 9; q++) { const f = still ? q / 9 : (clock * .3 + q / 9) % 1, h = .74 - f * .36; dot(cx + (e.x - cx) * h, cy + (e.y - cy) * h, 1.8, tone(n), e.a * Math.sin(f * Math.PI) * .8); }
        if (n.s === "you" && !T) for (let q = 0; q < 2; q++) { const f = still ? .4 + q * .3 : (clock * .42 + q / 2) % 1; halo(e, PINK, .9 + f, e.a * (1 - f) * .75); }
        if (get(n, "lock")) { ctx.globalAlpha = e.a * .8; ctx.strokeStyle = "#EAF3F8"; ctx.lineWidth = 1; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 1.12, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
        if (n.near && (detail > 2 || get(n, "show"))) for (const id of n.near) { const m = DATA.get(id), B = m && ents.get(id); if (B && B.live) beam(e, B, tone(n), tone(m), detail > 2 && !get(n, "show") ? .35 : .7); } }
      ctx.globalAlpha = 1; return;
    }
    const e = ents.get(focus.id); if (mode !== "look") { if (e && focus.s === "you") for (let q = 0; q < 3; q++) { const f = still ? .3 + q * .25 : (clock * .35 + q / 3) % 1; halo(e, PINK, 1 + f, (1 - f) * .7); } ctx.globalAlpha = 1; return; }
    const x = dialX(), y = dialY(), r = dialR(), n = opt.s.length, v = get(focus, opt.k), c = colour(focus), an = i => Math.PI * .75 + i / (n - 1) * Math.PI * 1.5;
    ctx.lineCap = "round"; ctx.globalAlpha = 1; ctx.lineWidth = 2; ctx.strokeStyle = "#2C3140"; ctx.beginPath(); ctx.arc(x, y, r, an(0), an(n - 1)); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r, an(0), an(v) + .0001); ctx.stroke();
    for (let i = 0; i < n; i++) dot(x + Math.cos(an(i)) * r, y + Math.sin(an(i)) * r, opt.k === "colour" ? 8 : i <= v ? 3.5 : 3, opt.k === "colour" ? COLOURS[i] : i <= v ? c : "#5B6672", 1);
    const px = x + Math.cos(an(v)) * r, py = y + Math.sin(an(v)) * r; dot(px, py, 15, "#0A0C12", 1); ctx.strokeStyle = "#EAF3F8"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(px, py, 14, 0, TAU); ctx.stroke(); dot(px, py, 6, c, 1);
  }

  // ---------- 11. the words ----------
  const labels = new Map(); let labelKey = "";
  const say = t => { said.textContent = t; };
  function buildNames() {
    const key = cur.id + "|" + cur.kids.map(k => k.id).join();
    if (key !== labelKey) { labelKey = key; names.textContent = ""; labels.clear(); cur.kids.forEach(n => { const b = el("button", "co-n", null, { type: "button", "data-core-id": n.id }); b.append(el("i"), el("b"), el("span"), el("small")); b.addEventListener("click", e => { if (!e.detail) enter(DATA.get(b.dataset.coreId) || n); }); names.append(b); labels.set(n.id, b); }); }
    crumbs.textContent = ""; const l = []; for (let n = focus || cur; n; n = n.p) l.unshift(n);
    l.forEach((p, i) => { if (i) crumbs.append(el("i", "", "/")); const here = i === l.length - 1, b = el("button", "", here && p.move ? "Your move" : p.n, { type: "button" }); if (here) b.setAttribute("aria-current", "page"); else b.addEventListener("click", () => go(p)); crumbs.append(b); });
    side.textContent = ""; side.hidden = !cur.p || !!focus; if (cur.p) { const S = cur.p.kids, i = S.findIndex(x => x.id === cur.id); for (const d of [-1, 1]) { const n = S[(i + d + S.length) % S.length], b = el("button", d < 0 ? "co-prev" : "co-next", null, { type: "button", "aria-label": "Go sideways to " + n.n }); b.append(icon(d < 0 ? I.left : I.go), el("b", "", n.n)); b.addEventListener("click", () => go(DATA.get(n.id) || n)); side.append(b); } }
    words();
  }
  function words() {
    const c = now(cur); cN.textContent = c.v || c.w; cN.classList.toggle("co-long", !c.v || c.v.length > 4); cW.textContent = c.v ? c.w : ""; cW.hidden = !c.v; centre.hidden = !!focus; names.hidden = !!focus; layer.classList.toggle("co-in", !!focus); layer.classList.toggle("co-tuning", mode === "look");
    for (const [id, b] of labels) { const n = DATA.get(id); if (!n) continue; const x = now(n), show = own(n).text === undefined ? detail : get(n, "text"), you = n.s === "you"; b.style.setProperty("--c", tone(n));
      b.children[1].textContent = n.n; b.children[2].textContent = x.v || x.w; b.children[2].hidden = !x.v && !x.w || show < 1 && !you; b.children[3].textContent = x.v ? x.w : ""; b.children[3].hidden = !x.v || show < 2; b.setAttribute("aria-label", [n.n + ",", x.v, x.w].filter(Boolean).join(" ")); }
    if (mode === "look" && focus) { dN.textContent = opt.l; dV.textContent = opt.s[get(focus, opt.k)]; dial.setAttribute("aria-label", opt.l); dial.setAttribute("aria-valuemin", "0"); dial.setAttribute("aria-valuemax", String(opt.s.length - 1)); dial.setAttribute("aria-valuenow", String(get(focus, opt.k))); dial.setAttribute("aria-valuetext", opt.s[get(focus, opt.k)]); }
    sample.hidden = DATA.own(); kick();
  }

  // ---------- 12. moving: in, out, sideways, back. Every move is one step of the phone's back button ----------
  // A browser keeps 50 steps. The Core takes at most 40 of them, so it can always leave in one jump; older steps wait in "over" and come back one by one.
  const CAP = 40; let over = [];
  const mark = () => ({ core: { d: depth, c: cur.id, f: focus ? focus.id : "", m: mode } });
  function move(to, leaf, m, back) { // to = the place he stands in; leaf = the thing he opened there, if any
    const was = cur, wasFocus = focus, here = mark().core, inn = to !== was && inside(to, was); ent(was, cx, cy, R, 1); W.LE.settle();
    cur = to; focus = leaf || null; mode = leaf ? m || "read" : ""; picked = null; deep = false; tips.hidden = true;
    if (!back) { const full = depth >= CAP; if (full) over.push(here); else depth++; try { history[full ? "replaceState" : "pushState"](mark(), "", "#core"); } catch (e) { if (!full) depth--; } }
    if (cur !== was) { aim(); for (const e of ents.values()) { if (e.live) continue; if (inn && e.n.id === was.id) { e.gr = R * 4; e.gs = 1.1; } else if (inn) { e.gx = cx + (e.x - cx) * 2.6; e.gy = cy + (e.y - cy) * 2.6; } else { const i = cur.kids.findIndex(k => k.id === was.id), t = i < 0 ? { x: cx, y: cy } : slot(i); e.gx = t.x; e.gy = t.y; e.gr = 3; } }
      const sib = was.p && to.p && was.p.id === to.p.id ? Math.sign(to.p.kids.findIndex(k => k.id === to.id) - to.p.kids.findIndex(k => k.id === was.id)) : 0; // a neighbour slides in from its side
      if (sib && !still) { for (const e of ents.values()) if (!e.live) { e.gx = e.x - sib * vw * 1.1; e.gy = e.y; e.gr = e.r; } const c = ents.get(to.id); Object.assign(c, { x: cx + sib * vw, y: cy, r: R, sp: 0 }); for (const k of to.kids) Object.assign(ents.get(k.id), { x: cx + sib * vw, y: cy }); } }
    floodTo(focus ? tone(focus) : cur === root ? homeColour() : tone(cur)); if (!back || !wasFocus) say("");
    drawPanel(); if ((focus || cur).wake) rouse(focus || cur); buildNames(); place(); if (still) { aim(); for (const e of [...ents.values()]) snap(e); }
    if (focus) { const h = panel.querySelector("h2"); if (h) h.focus({ preventScroll: true }); } else if (!layer.contains(D.activeElement) || D.activeElement === D.body || panel.contains(D.activeElement)) layer.focus({ preventScroll: true });
  }
  const go = n => { if (n === cur && !focus) return; n.kids.length ? move(n, null) : enter(n); };
  // the last tap always ends in what is inside
  function enter(n) { if (n.kids.length) return go(n); if (focus && focus.id === n.id && mode === "read") return; move(n.p || root, n, "read"); }
  // a place that reads its data only when he goes there (the Codex): its things take the place of the waiting line as soon as they are here
  function rouse(n) { n.wake(); let left = 40; const id = n.id, t = setInterval(() => { const x = open && DATA.get(id); if (!x || !x.wake || !--left) return clearInterval(t); refresh(); }, 200); }
  const look = n => move(n.p && !n.kids.length ? n.p : cur, n, "look");
  const backOne = () => history.back();
  function start() { const l = DATA.needs(); if (!l.length) { const q = DATA.get("quests"); return say(q && q.v === "\u2013" ? "Your list is not loaded yet" : "All clear. Nothing needs you now"); } enter(l[0]); }
  W.addEventListener("popstate", e => { const z = (e.state || {}).core; if (z) { if (!open) return show(z); if (over.length && z.d === depth - 1) { Object.assign(z, over.pop(), { d: depth }); try { history.pushState({ core: z }, "", "#core"); } catch (x) { /* one step fewer */ } } else over = []; depth = z.d; move(known(z.c), z.f || z.m ? DATA.get(z.f) || (z.f ? null : root) : null, z.m, true); } else if (open) hide(); });

  // ---------- 13. what is inside: the rows, one link, one door ----------
  let sig = "";
  const button = (cls, t, f, at) => { const b = el("button", cls, t, Object.assign({ type: "button" }, at || {})); b.addEventListener("click", f); return b; };
  const door = n => { let x = n; while (x && !x.act) x = x.p; return x ? x.act : null; };
  function drawPanel() {
    panel.hidden = !focus; dock.hidden = !!focus; dial.hidden = dialWords.hidden = mode !== "look"; bLook.hidden = !!focus; panel.className = "co-panel" + (mode ? " co-" + mode : ""); sig = ""; panel.textContent = ""; if (!focus) return;
    if (mode === "look") return drawLook(); fillPanel();
  }
  function fillPanel() {
    const n = focus, x = now(n), a = DATA.age(n), stats = !T && n.stats, k = stats ? "stats" + stats.list.length : JSON.stringify([x.head, x.v, x.w, x.rows, x.empty, x.note, a.t, T]); if (k === sig) return; if (n.move && sig) return nextUp(); sig = k; // an answer on its way keeps its own words
    const list = panel.querySelector(".co-rows"), y = list ? list.scrollTop : 0, had = panel.contains(D.activeElement) && D.activeElement.dataset.k; panel.textContent = ""; panel.style.setProperty("--c", n.s === "bad" ? colour(n) : tone(n)); // red only on the row that is red
    const body = el("div", "co-body"), meta = [T ? tWord.textContent : "", x.v && x.v + " " + x.w || x.w, T ? "" : a.t].filter(Boolean).join(" \u00b7 ");
    if (n.move) { const box2 = el("div", "co-move", null, { "data-testid": "core-move" }); box2.append(...W.MGRDECIDE.body(n.move, { title: n.head, close: () => leave() })); const t = box2.querySelector(".dz-t"); if (t) { const h = el("h2", "dz-t", t.textContent, { tabindex: "-1" }); t.replaceWith(h); } body.append(box2, el("p", "co-meta" + (a.old ? " co-old" : ""), a.t)); }
    else if (stats) drawVersions(body, n);
    else {
      body.append(el("h2", "", T ? n.n : n.head || n.n, { tabindex: "-1" }), el("p", "co-meta" + (a.old ? " co-old" : ""), meta)); if (n.sub) body.append(el("p", "co-sub", n.sub)); if (n.note && !T) body.append(el("p", "co-sub", n.note));
      const ul = el("ul", "", null, { "data-testid": "core-rows" }); x.rows.forEach(r => { const li = el("li", r.s ? "co-r-" + r.s : ""); li.append(el("span", "", r.t)); if (r.v !== "" && r.v != null) li.append(el("b", "", String(r.v))); ul.append(li); }); if (!x.rows.length) ul.append(el("li", "co-none", x.empty)); body.append(ul);
    }
    const to = DATA.get(n.link), foot2 = el("div", "co-foot"), act = door(n); if (to && to.id !== n.id) { const l = button("co-link", null, () => enter(DATA.get(to.id) || to), { "data-k": "link", "data-testid": "core-link" }); l.append(el("span", "", "Goes with"), el("b", "", to.p && to.p !== root ? to.p.n + ", " + to.n : to.n), icon(I.go)); body.append(l); }
    body.classList.add("co-rows"); panel.append(body);
    const lk = button("co-ib", null, () => look(n), { "aria-label": "Change its look", "data-k": "look", "data-testid": "core-look-leaf" }); lk.append(icon(I.look)); foot2.append(button("", "Back", backOne, { "data-k": "back", "data-testid": "core-back" })); if (act) foot2.append(button("co-main", act.l, () => leave(act), { "data-k": "act", "data-testid": "core-act" })); foot2.append(lk); panel.append(foot2);
    body.scrollTop = y; if (had) { const f = panel.querySelector(`[data-k="${had}"]`); if (f) f.focus({ preventScroll: true }); } nextUp();
  }
  // the last level of Releases: one version at a time, big; a bar for each version to slide over; every number about it. Not recorded is said, never 0
  const BARS = [["checks", "Checks"], ["runs", "Tries"], ["hours", "Hours"], ["added", "Lines"]]; let bars = "checks", chosen = 0;
  const count = x => x.toLocaleString("en-IE"), hours = h => h < .1 ? "under 5 min" : h < 1 ? Math.round(h * 60) + " min" : h < 48 ? +h.toFixed(1) + " h" : Math.round(h / 24) + " days", minutes = m => m < 90 ? Math.round(m) + " min" : +(m / 60).toFixed(1) + " h", plural = (n, one, more) => n + " " + (n === 1 ? one : more);
  function drawVersions(body, n) {
    const S = n.stats, L = S.list, newest = L.length - 1; let i = L.findIndex(x => x.v === chosen); if (i < 0) i = newest;
    const h = el("h2", "co-big", "", { tabindex: "-1", "data-testid": "core-ver" }), older = button("co-ib", null, () => pick(i - 1), { "aria-label": "Older version", "data-k": "older", "data-testid": "core-older" }), newer = button("co-ib", null, () => pick(i + 1), { "aria-label": "Newer version", "data-k": "newer", "data-testid": "core-newer" }); older.append(icon(I.left)); newer.append(icon(I.go));
    const head = el("div", "co-vh"), since = el("p", "co-meta"), words2 = el("p", "co-sub"), tabs = el("div", "co-tabs", null, { role: "group", "aria-label": "What the bars show" }), chart = el("canvas", "co-bars", null, { role: "slider", tabindex: "0", "aria-label": "All versions, oldest left", "aria-valuemin": String(L[0].v), "aria-valuemax": String(L[newest].v), "data-testid": "core-bars" }), ends = el("p", "co-ends"), list = el("dl", "co-nums", null, { "data-testid": "core-rows" });
    head.append(h, older, newer); ends.append(el("span", "", "v" + L[0].v), el("span", "", "v" + L[newest].v));
    BARS.forEach(([k, t]) => tabs.append(button("", t, () => { bars = k; paint(); }, { "data-bars": k, "data-k": "bars-" + k })));
    const line = (t, v, more, red) => { const d = el("div"), dd = el("dd", v == null ? "co-no" : red ? "co-red" : "", v == null ? "not recorded" : String(v)); if (v != null && more) dd.append(el("small", "", more)); d.append(el("dt", "", t), dd); list.append(d); };
    function pick(k) { k = Math.max(0, Math.min(newest, k)); if (k !== i) { i = k; chosen = L[i].v; fill(); } }
    function fill() {
      const x = L[i], p = L[i - 1], when = new Date(x.at), late = i === newest && DATA.own() && n.v !== "\u2013" && n.v !== "v" + x.v; h.textContent = "v" + x.v;
      since.textContent = (i === newest && !late ? "Newest. " : "") + "Live since " + when.toLocaleString("en-IE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + (DATA.own() ? "" : " \u00b7 Made-up sample") + (late ? ". " + n.v + " is live, its numbers are not counted yet" : ""); words2.textContent = x.note || "No note was written for this one."; list.textContent = "";
      line("Checks passed", x.checks == null ? null : count(x.checks), x.checks != null && p && p.checks != null ? (x.checks >= p.checks ? "+" : "\u2212") + count(Math.abs(x.checks - p.checks)) + " on v" + p.v : ""); line("Test sets", x.suites, "");
      line("Tries to go live", x.runs, x.runs === 1 ? "first time right" : [x.red && x.red + " failed" + ((x.red_by || []).length ? " (" + x.red_by.join(", ") + ")" : ""), x.wasted && x.wasted + " passed, not sent"].filter(Boolean).join(", "), x.runs > 1); line("Test time", x.test_min == null ? null : minutes(x.test_min), x.timed_runs ? "over " + plural(x.timed_runs, "run", "runs") : "");
      line("Shaky tests", x.flaky, x.flaky ? "failed, then passed alone" : ""); line(p ? "Time since v" + p.v : "Time since the one before", x.hours == null ? null : hours(x.hours), ""); line("Lines written", x.added == null ? null : "+" + count(x.added), x.removed == null ? "" : "\u2212" + count(x.removed) + " removed"); line("Files changed", x.files, x.commits == null ? "" : "in " + plural(x.commits, "saved step", "saved steps"));
      older.disabled = !i; newer.disabled = i === newest; paint();
    }
    function paint() {
      [...tabs.children].forEach(b => b.setAttribute("aria-pressed", String(b.dataset.bars === bars))); const x = L[i], name = BARS.find(b => b[0] === bars)[1].toLowerCase(); chart.setAttribute("aria-valuenow", String(x.v)); chart.setAttribute("aria-valuetext", "v" + x.v + ", " + (x[bars] == null ? name + " not recorded" : count(x[bars]) + " " + name));
      const r = chart.getBoundingClientRect(), g = chart.getContext("2d"); if (!r.width) return; chart.width = Math.round(r.width * dpr); chart.height = Math.round(r.height * dpr); g.scale(dpr, dpr);
      const known2 = L.map(y => y[bars]).filter(y => y != null).sort((a, b) => a - b), tops = bars === "hours" || bars === "added" ? known2[Math.floor(known2.length * .95)] : known2[known2.length - 1], w = r.width / L.length, room = r.height - 22, c = colour(n); // one giant must not flatten the rest
      L.forEach((y, k) => { const on = k === i, v = y[bars], gap = Math.min(1, w * .15); g.fillStyle = on ? "#F3EFE6" : v == null ? "#2C3140" : bars === "runs" && v > 1 ? RED : c; const t = v == null ? 3 : Math.max(3, Math.min(1, v / (tops || 1)) * room); g.globalAlpha = on || v == null ? 1 : .7; g.fillRect(k * w + gap, r.height - t, Math.max(1, w - 2 * gap), t); });
      g.globalAlpha = 1; g.fillStyle = "#F3EFE6"; g.font = "600 " + 14 * parseFloat(getComputedStyle(D.documentElement).fontSize) / 16 + "px " + getComputedStyle(layer).fontFamily; g.textAlign = "center"; const t = "v" + x.v, z = g.measureText(t).width / 2; g.fillText(t, Math.max(z, Math.min(r.width - z, (i + .5) * w)), 13);
    }
    const slide = e => { const r = chart.getBoundingClientRect(); pick(Math.floor((e.clientX - r.left) / r.width * L.length)); };
    chart.addEventListener("pointerdown", e => { chart.setPointerCapture(e.pointerId); slide(e); }); chart.addEventListener("pointermove", e => { if (chart.hasPointerCapture(e.pointerId)) slide(e); });
    chart.addEventListener("keydown", e => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -1e6, End: 1e6 }[e.key]; if (d) { e.preventDefault(); pick(i + d); } });
    body.append(head, since, words2, tabs, chart, ends, list, el("p", "co-sub co-total", plural(L.length, "version", "versions") + ". " + (S.tried ? S.first + " of " + S.tried + " went live on the first try since tries are counted. " : "") + count(S.lines) + " lines written. Older versions have gaps because nothing was logged then."));
    redrawBars = paint; requestAnimationFrame(fill); fill();
  }
  let redrawBars = null;
  // after an answer: the next thing that needs him is one tap away
  function nextUp() {
    if (!focus || !focus.move) return; const f = panel.querySelector(".co-foot"), left = DATA.needs().filter(n => n.id !== focus.id), old = panel.querySelector("[data-k=next]"), t = left.length ? "Next, " + left.length + " more" : "";
    if (old) { if (old.textContent !== t) old.remove(); else return; } if (t) f.insertBefore(button("co-next1", t, () => enter(DATA.needs().filter(n => n.id !== focus.id)[0] || root), { "data-k": "next", "data-testid": "core-next" }), f.children[1] || null);
  }
  // out of the Core, to the screen that holds the full detail
  function leave(act) { const d = depth; hide(); if (d) W.LE.back(d); if (!act) return; if (act.go) act.go(); if (act.then) { let done = false; const f = () => { if (!done) { done = true; setTimeout(act.then, 40); } }; if (d) { W.addEventListener("popstate", f, { once: true }); setTimeout(f, 950); } else f(); } }

  // ---------- 14. the look: one dial, a few chips ----------
  function drawLook() {
    const n = focus, all = optionsFor(n); if (!all.includes(opt)) opt = all[0]; panel.style.setProperty("--c", colour(n)); const head = el("div", "co-tabs", null, { role: "group", "aria-label": "Kind of option" }), chips = el("div", "co-chips"), foot2 = el("div", "co-foot");
    [...new Set(all.map(o => o.g))].forEach(g => head.append(button("", g, () => { opt = all.find(o => o.g === g); redraw(); }, { "aria-pressed": String(opt.g === g) })));
    all.filter(o => o.g === opt.g).forEach(o => { const b = button("", null, () => { if (o === opt) set(n, o, (get(n, o.k) + 1) % o.s.length); opt = o; redraw(); }, { "aria-pressed": String(o === opt), "data-opt": o.k }); b.append(el("span", "", o.l), el("b", "", o.s[get(n, o.k)])); chips.append(b); });
    const u = button("", "Undo", () => { undoOne(); redraw(); }, { "data-testid": "core-undo" }); u.disabled = !undo.length; foot2.append(u); if (n.kids.length) foot2.append(button("", "All inside too", e => { deep = !deep; e.currentTarget.setAttribute("aria-pressed", String(deep)); }, { "aria-pressed": String(deep) }));
    foot2.append(button("co-main", "Done", backOne, { "data-testid": "core-done" })); panel.append(el("h2", "co-lookh", "The look of " + n.n, { tabindex: "-1" }), el("p", "co-meta", "Kept on this device only"), head, chips, foot2); words();
  }
  const redraw = () => { const k = D.activeElement && D.activeElement.dataset.opt; panel.textContent = ""; drawLook(); if (k) { const f = panel.querySelector(`[data-opt="${k}"]`); if (f) f.focus({ preventScroll: true }); } kick(); };
  function set(n, o, v, more) { // more = the same turn of the dial goes on: one Undo for the whole turn
    if (get(n, "lock") && o.k !== "lock") { dN.textContent = "Locked. Open Place to unlock"; return false; }
    const l = deep ? [n, ...n.kids] : [n]; if (!more) undo.push(l.map(x => [x.id, Object.assign({}, looks[x.id])])); undo = undo.slice(-40); l.forEach(x => { looks[x.id] = Object.assign({}, looks[x.id], { [o.k]: v }); }); write(KEEP, looks);
    if (o.k === "colour") skyNow(); trackKey = ""; words(); return true;
  }
  function undoOne() { const u = undo.pop(); if (u) { u.forEach(([id, o]) => { if (Object.keys(o).length) looks[id] = o; else delete looks[id]; }); write(KEEP, looks); skyNow(); } words(); return !!u; }
  const skyNow = () => floodTo(focus ? tone(focus) : cur === root ? homeColour() : tone(cur), focus ? dialX() : cx, focus ? dialY() : cy); // the sky wears the colour of the place he is in
  let turning = 0, spinFrom = null;
  function turnDial(e) { const n = opt.s.length; let a = (Math.atan2(e.clientY - dialY(), e.clientX - dialX()) - Math.PI * .75 + TAU * 2) % TAU; if (a > Math.PI * 1.5) a = a > Math.PI * 1.75 ? 0 : Math.PI * 1.5; const v = Math.round(a / (Math.PI * 1.5) * (n - 1)); if (v !== get(focus, opt.k) && set(focus, opt, v, turning)) { turning = 1; redraw(); if (navigator.vibrate) try { navigator.vibrate(6); } catch (x) { /* no buzz here */ } } }
  dial.addEventListener("pointerdown", e => { dial.setPointerCapture(e.pointerId); turning = 0; spinFrom = Math.hypot(e.clientX - dialX(), e.clientY - dialY()) < dialR() * .6 ? [e.clientX, e.clientY] : null; if (!spinFrom) turnDial(e); });
  dial.addEventListener("pointermove", e => { if (!dial.hasPointerCapture(e.pointerId)) return; if (spinFrom) { tilt.vy = (e.clientX - spinFrom[0]) * .005; tilt.vx = -(e.clientY - spinFrom[1]) * .004; spinFrom = [e.clientX, e.clientY]; kick(); } else turnDial(e); });
  dial.addEventListener("keydown", e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); set(focus, opt, Math.max(0, Math.min(opt.s.length - 1, get(focus, opt.k) + d))); redraw(); });
  bLook.addEventListener("click", () => look(cur)); bClose.addEventListener("click", () => leave());

  // ---------- 15. hands: tap in, hold for its look, drag to turn, pinch in and out, tap the middle to go out ----------
  const fingers = new Map(); let sx = 0, sy = 0, moved = false, hold = 0, pinch = 0, hit = null;
  function at(x, y) { let m = null, d = 58; for (const n of cur.kids) { const e = ents.get(n.id); if (!e) continue; const q = Math.hypot(e.x - x, (e.y + 14 - y) * .85); if (q < d) { d = q; m = n; } } return m; }
  stage.addEventListener("pointerdown", e => { if (focus) return; box.blur(); stage.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e); clearTimeout(hold); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); moved = true; return; }
    sx = e.clientX; sy = e.clientY; moved = false; hit = at(sx, sy); hold = setTimeout(() => { if (moved || focus) return; moved = true; fingers.clear(); if (navigator.vibrate) try { navigator.vibrate(14); } catch (x) { /* no buzz here */ } look(hit || cur); }, 450); });
  stage.addEventListener("pointermove", e => { const o = fingers.get(e.pointerId); if (!o) return; fingers.set(e.pointerId, e);
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch && d > pinch * 1.35) { const n = at((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2) || cur.kids[0]; pinch = 0; if (n) enter(n); } else if (pinch && d < pinch * .7) { pinch = 0; if (cur.p) go(cur.p); } return; }
    if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) > 9) { clearTimeout(hold); moved = true; } if (moved) { tilt.vy = (e.clientX - o.clientX) * .004; tilt.vx = -(e.clientY - o.clientY) * .003; kick(); } });
  const lift = e => { fingers.delete(e.pointerId); clearTimeout(hold); if (e.type !== "pointerup" || moved || focus) return; if (hit) return enter(hit); if (Math.hypot(e.clientX - cx, e.clientY - cy) < R) return cur.p ? go(cur.p) : start(); pickStar(e.clientX, e.clientY); };
  stage.addEventListener("pointerup", lift); stage.addEventListener("pointercancel", lift);
  let wheelAt = 0; stage.addEventListener("wheel", e => { if (focus || Math.abs(e.deltaY) < 40 || performance.now() - wheelAt < 500) return; wheelAt = performance.now(); if (e.deltaY < 0) { const n = at(e.clientX, e.clientY); if (n) enter(n); } else if (cur.p) go(cur.p); }, { passive: true });
  // while the Core is open its keys are its own: Escape goes one step out, nothing under it hears a letter he types
  W.addEventListener("keydown", e => { if (!open) return; quiet = performance.now(); if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (D.activeElement === box) return box.blur(); if (focus) backOne(); else if (cur.p) go(cur.p); else leave(); return; }
    if (e.key === "Tab") { const f = [...layer.querySelectorAll("button,input,[tabindex='0']")].filter(x => !x.disabled && x.getClientRects().length), i = f.indexOf(D.activeElement); if (f.length && (e.shiftKey ? i <= 0 : i === f.length - 1 || i < 0)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } } if (!layer.contains(e.target)) e.stopPropagation(); }, true);
  layer.addEventListener("keydown", e => e.stopPropagation());

  // ---------- 16. words he types or speaks: a place, a word to find anywhere, or a plain command ----------
  const MORE = ["Bare", "Calm", "More", "All"];
  function setMore(d) { detail = d; write(KEEP_MORE, d); bMore.textContent = MORE[d]; words(); }
  function setTime(d) { T = Math.max(-14, Math.min(14, d)); timeRow.hidden = false; bTime.setAttribute("aria-pressed", "true"); tIn.value = String(T); tWord.textContent = T ? Math.abs(T) + (Math.abs(T) > 1 ? " days" : " day") + (T > 0 ? " ahead" : " ago") : "Today"; tIn.setAttribute("aria-valuetext", tWord.textContent); size(); words(); }
  const plainOf = t => " " + String(t || "").toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, " ").trim() + " ";
  const chip = (t, f) => { const b = el("button", "", t, { type: "button" }); b.addEventListener("pointerdown", e => e.preventDefault()); b.addEventListener("click", () => { tips.hidden = true; box.blur(); f(); }); return b; };
  function run(text) {
    let s = plainOf(text); if (!s.trim()) return; const has = w => s.includes(" " + w + " "); let m;
    if (has("undo")) return say(undoOne() ? "Undone" : "Nothing to undo");
    if (m = / (\d+) days? (ago|back|ahead|later) /.exec(s)) { setTime(+m[1] * (/ago|back/.test(m[2]) ? -1 : 1)); return say(T > 0 ? "Only dates are known ahead. The rest is not guessed" : "What is on record for that day"); }
    if (/^ (today|now) $/.test(s) && T) { setTime(0); return say("Back to today"); } if (/^ (show )?(all|everything) $/.test(s)) { setMore(3); return say("Showing everything"); } if (/^ (calm|less) $/.test(s)) { setMore(1); return say("Calm again"); }
    if (/^ (go )?back $/.test(s)) return backOne(); if (/^ (go )?(out|start) $/.test(s)) return go(root); if (/ needs? me | waits? for me | waiting /.test(s)) return start(); if (/^ (close|exit|leave) $/.test(s)) return leave();
    const all = DATA.all(), found = all.filter(n => n.p && has(plainOf(n.n).trim())).sort((a, b) => b.n.length - a.n.length || (b.p === root) - (a.p === root) || inside(b, cur) - inside(a, cur) || a.id.length - b.id.length), n = found[0]; if (n) s = s.replace(plainOf(n.n), "  ").replace(/ +/g, " ");
    const who = n || cur, rest = s.trim().split(" ").filter(w => w && !/^(the|a|an|to|go|open|show|make|set|is|of|in|its|it|me|my)$/.test(w));
    if (rest.length || !n) { // an option by its name or by one of its steps: "Soulforge coral", "Plan size 9"
      const quick = { bigger: ["size", 2], smaller: ["size", -2], lock: ["lock", 1], unlock: ["lock", 0], brighter: ["glow", 2] }, q = rest.find(w => quick[w]), opts = optionsFor(who); let o = null, v = -1;
      if (q) { o = OPTIONS.find(x => x.k === quick[q][0]); v = o.k === "lock" ? quick[q][1] : Math.max(0, Math.min(o.s.length - 1, get(who, o.k) + quick[q][1])); }
      else { const by = opts.find(x => has(x.l.toLowerCase())), step = x => x.s.findIndex(y => has(y.toLowerCase())); o = by || opts.find(x => !/^(\d|off|on)/i.test(x.s[0]) && step(x) >= 0); if (o) v = step(o); if (by && v < 0) { opt = by; return look(who); } }
      if (o && v >= 0 && (n || rest.length < 4)) return say(set(who, o, v) ? who.n + ": " + o.l.toLowerCase() + " is " + o.s[v].toLowerCase() : who.n + " is locked. Say unlock " + who.n);
      if (has("options") || has("look")) return look(who);
    }
    if (n) return n === cur && !focus ? say("You are here") : enter(n);
    // anything else is a word to find: in the names, the headlines and every row
    const w = plainOf(text).trim(), hits = all.filter(x => x.p && !x.kids.length && (plainOf([x.n, x.head].concat(x.rows.map(r => r.t)).join(" ")).includes(w))); if (hits.length === 1) { enter(hits[0]); return; }
    if (hits.length) { say("Found in " + hits.length + " places"); tips.textContent = ""; hits.slice(0, 8).forEach(x => tips.append(chip((x.p === root ? "" : x.p.n + ", ") + x.n, () => enter(DATA.get(x.id) || x)))); tips.hidden = false; return; }
    say("Nothing here says that. Try one of these"); tipsDraw(); tips.hidden = false;
  }
  function tipsDraw() { tips.textContent = ""; ["What needs me", "Limits", "Soulforge coral", "7 days ago", "Show everything", "Calm", "Undo"].forEach(t => tips.append(chip(t, () => run(t)))); }
  box.addEventListener("focus", () => { tipsDraw(); tips.hidden = false; }); box.addEventListener("blur", () => setTimeout(() => { if (D.activeElement !== box && !/^Found|^Nothing/.test(said.textContent)) tips.hidden = true; }, 150));
  box.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing) { const t = box.value; box.value = ""; tips.hidden = true; box.blur(); run(t); } });
  bTime.addEventListener("click", () => { if (timeRow.hidden) setTime(T); else { setTime(0); timeRow.hidden = true; bTime.setAttribute("aria-pressed", "false"); size(); } }); tIn.addEventListener("input", () => setTime(+tIn.value)); bMore.addEventListener("click", () => setMore((detail + 1) % 4));

  // ---------- 17. size, fresh data, open and close ----------
  function size() {
    vw = layer.clientWidth || innerWidth; vh = layer.clientHeight || innerHeight; if (!vw || !vh) return; for (const c of [glc, flat]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); }
    const f = dock.getBoundingClientRect(), hidden = dock.hidden; dock.hidden = false; const t = hidden ? dock.getBoundingClientRect().top : f.top; dock.hidden = hidden; topH = top.getBoundingClientRect().bottom + 6; foot = vh < 480 || !cur.p ? t : bar.getBoundingClientRect().top - 78; if (!hidden && !cur.p) foot = Math.min(foot, t); if (!(foot > topH + 100)) foot = vh - 90;
    const r = orb({ id: "" }); cy = (topH + r + foot - LABEL - r) / 2; cx = vw / 2; R = Math.min(vw * .235, (foot - topH) * (vh < 480 ? .18 : .2), 150); trackKey = ""; place(); if (redrawBars && focus && focus.stats) redrawBars(); kick();
  }
  function place() { const r = dialR() + 24; Object.assign(dial.style, { left: dialX() - r + "px", top: dialY() - r + "px", width: 2 * r + "px", height: 2 * r + "px" }); Object.assign(dialWords.style, { left: dialX() + "px", top: dialY() + dialR() * .66 + "px" }); panel.style.top = wide() ? "" : dialY() + dialR() + (mode === "look" ? 18 : 10) + "px"; }
  let boxW = 0; W.addEventListener("resize", () => { if (!open || D.activeElement === box && innerWidth === boxW) return; boxW = innerWidth; size(); }); // the phone's keyboard does not move the picture
  let timer = 0; function soon() { clearTimeout(timer); timer = setTimeout(refresh, 90); }
  function refresh() {
    if (!open) return; root = DATA.build(); const id = cur.id; cur = known(id); if (!cur.kids.length && cur.p) cur = cur.p; if (focus) focus = DATA.get(focus.id) || (focus.move ? focus : null); else if (!focus && mode === "read") mode = "";
    if (focus && mode === "read" && focus.kids.length) { cur = focus; focus = null; mode = ""; try { history.replaceState(mark(), "", "#core"); } catch (e) { /* the address stays as it is */ } }
    for (const e of ents.values()) { const n = DATA.get(e.n.id); if (n) e.n = n; } readStars(); trackKey = ""; if (!focus && !panel.hidden && mode !== "look") drawPanel(); buildNames(); if (focus && mode === "read") fillPanel(); kick();
  }
  let beat = 0, fromFocus = null;
  function show(z) {
    if (open) return; open = true; fromFocus = D.activeElement; layer.hidden = false; D.documentElement.classList.add("core-on"); dpr = Math.min(2, devicePixelRatio || 1); if (!gl) light(); DATA.wake(); DATA.on(soon); root = DATA.build(); ents.clear(); labelKey = "";
    const s = z || (history.state || {}).core; if (s) { depth = s.d; } else { depth = 0; cur = root; focus = null; }
    cur = s ? known(s.c) : root; focus = s && s.m ? DATA.get(s.f) || null : null; mode = focus ? s.m : "";
    if (!s) { depth = 1; try { history[location.hash === "#core" ? "replaceState" : "pushState"](mark(), "", "#core"); } catch (e) { depth = 0; } } else if (location.hash !== "#core") try { history.replaceState(mark(), "", "#core"); } catch (e) { /* the address stays as it is */ }
    bMore.textContent = MORE[detail]; drawPanel(); if ((focus || cur).wake) rouse(focus || cur); buildNames(); size(); readStars(); floodTo(cur === root ? homeColour() : tone(cur), cx, cy); if (cur === root) say(DATA.needs().length ? "Tap the number to clear what needs you" : gl ? "" : "Names and numbers work. The light needs a newer browser"); boxW = innerWidth; aim(); last = 0; kick(); if (!layer.contains(D.activeElement)) layer.focus({ preventScroll: true });
    clearInterval(beat); beat = setInterval(() => { if (!D.hidden) refresh(); }, 4000); setTimeout(refresh, 400);
  }
  function hide() { if (!open) return; open = false; layer.hidden = true; D.documentElement.classList.remove("core-on"); DATA.off(soon); clearInterval(beat); clearTimeout(timer); clearTimeout(hold); fingers.clear(); if (raf) cancelAnimationFrame(raf); raf = 0; depth = 0; over = []; focus = null; mode = ""; if (T) { T = 0; timeRow.hidden = true; bTime.setAttribute("aria-pressed", "false"); } if (fromFocus && fromFocus.isConnected && fromFocus !== D.body) fromFocus.focus({ preventScroll: true }); }

  // open = the switch in shell.js; the rest is read by the tests
  W.CORE = { open: () => show(), close: () => leave(), run, isOpen: () => open, where: () => ({ at: cur.id, leaf: focus ? focus.id : "", mode, depth, T, light: !!gl, drawing: !!raf }), at: id => { const e = ents.get(id); return e ? { x: e.gx, y: e.gy, r: e.gr } : null; }, centre: () => ({ x: cx, y: cy, r: R }), tree: () => DATA.all(), quality: () => quality, stars: () => stars.filter(s => s.on !== false).length };
})();
