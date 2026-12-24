// Space: shapes of light that float in the dark, behind the whole app (theme "space", theme.js loads it). One canvas under every screen.
// It draws where the page says: a [.bk-art] on Home or in the top of a page is a place for a shape. Home to page = the same points fly from one place to the other.
// The colour of the sky is the colour of the place he is in, and it spreads from his finger. It reads nothing, stores nothing and asks for nothing.
// It rests when nobody touches the screen for 30 seconds and when the page is hidden; with reduced motion it draws only when something changed.
(function () {
  "use strict";
  const W = window, D = document, root = D.documentElement, TAU = Math.PI * 2, motion = W.matchMedia("(prefers-reduced-motion: reduce)");
  let still = motion.matches, on = true;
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

  // the colour of a door, and the shape of every screen (a room inside a door has its own shape: the points rearrange)
  const COL = { quests: "#FF6BB3", hq: "#5CB8FF", dak: "#FFB45C", apps: "#45E0B8", you: "#A98FFF" };
  const SHAPE = { quests: "ico", hq: "tower", dak: "globe", apps: "ring", you: "knot", road: "floors", plan: "octa", walk: "strand", pulse: "radar", soul: "book" };
  const canvas = D.createElement("canvas"); canvas.className = "sp-cv"; canvas.setAttribute("aria-hidden", "true"); D.body.prepend(canvas);

  let gl = null, prog, sky, blit, U = {}, K = {}, buf = {}, skyTex, skyFb, skySize = "", quality = 1, frames = 0, spent = 0, dpr = 1, vw = 360, vh = 740;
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
    gl = canvas.getContext("webgl", { alpha: false, antialias: true, powerPreference: "low-power" }); root.classList.toggle("sp-dim", !gl); if (!gl) return;
    try {
      prog = program(VS_CLOUD, FS_CLOUD, ["a", "b", "s"]); sky = program(VS_FLAT, FS_SKY, ["a"]); blit = program(VS_FLAT, FS_BLIT, ["a"]); U = {}; K = {}; buf = {};
      "M c z r m sp al ps ho t k L w3".split(" ").forEach(u => { U[u] = gl.getUniformLocation(prog, u); }); "z px tl t a b f w3".split(" ").forEach(u => { K[u] = gl.getUniformLocation(sky, u); });
      buf.s = store(new Float32Array(NP).map(() => rnd())); buf.q = store(new Float32Array([-1, -1, 3, -1, -1, 3]));
      const dust = new Float32Array(1800); for (let i = 0; i < 600; i++) { const y = 1 - 2 * (i + .5) / 600, q = Math.sqrt(1 - y * y), a = i * 2.39996, d = .5 + rnd() * 1.9; dust.set([Math.cos(a) * q * d, y * d, Math.sin(a) * q * d], i * 3); } buf.d = store(dust);
      skyTex = gl.createTexture(); skyFb = gl.createFramebuffer(); skySize = ""; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    } catch (e) { gl = null; root.classList.add("sp-dim"); }
  }
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); gl = null; root.classList.add("sp-dim"); }); canvas.addEventListener("webglcontextrestored", () => { light(); size(); kick(); });
  const shapeBuf = k => { if (!buf[k]) { const [v, e] = wire(k), l = new Float32Array(e.flatMap(([a, b]) => [...v[a], ...v[b]])); buf[k] = [store(pointsOf(k)), store(l), l.length / 3]; } return buf[k]; };
  const turnBy = (ax, ay) => { const c = Math.cos(ay), s = Math.sin(ay), C = Math.cos(ax), Z = Math.sin(ax); return [c, s * Z, -s * C, 0, C, Z, s, -c * Z, c * C]; };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  // ---------- one shape for each door ----------
  const ents = Object.keys(COL).map((id, i) => ({ id, c: rgb(COL[id]), shape: SHAPE[id], from: SHAPE[id], m: 1, rot: i * 1.7, x: 0, y: 0, r: 0, a: 0, sp: 1.2, ho: 0, gx: 0, gy: 0, gr: 0, ga: 0, gs: 1.2, gh: 0 }));
  const flood = { a: rgb("#3B3A78"), b: rgb("#3B3A78"), x: 0, y: 0, r: 9999, s: 0 }, wave = { x: 0, y: 0, r: 0, s: 0 }, tilt = { x: .25, y: 0, vx: 0, vy: 0 }, HOME = "#4A3F8F";
  let clock = 0, last = 0, raf = 0, quiet = performance.now(), skip = false, hand = null, at = "", pace = 1;
  function floodTo(c) { const n = rgb(c); if (n.join() === flood.b.join()) return; flood.a = flood.b; flood.b = n; flood.x = hand ? hand[0] : vw / 2; flood.y = hand ? hand[1] : vh / 3; flood.r = 0; }
  // where the page wants them, read from the page itself: it scrolls, grows with his text and turns with the phone
  function aim() {
    const tab = D.body.dataset.tab, home = tab === "world", pt = D.querySelector(".pt:not([hidden]) .bk-art");
    for (const e of ents) {
      const s = home ? D.querySelector('#world .wd-tag[data-place="' + e.id + '"] .bk-art') : pt && pt.dataset.art === e.id ? pt : null, r = s && s.getBoundingClientRect(), live = r && r.width > 4 && r.bottom > -60;
      const want = live && !home && SHAPE[tab] || SHAPE[e.id]; if (live && want !== e.shape) { e.from = e.shape; e.shape = want; e.m = still ? 1 : 0; }
      if (live) { const tall = !home && /tower|floors|strand/.test(e.shape) ? .84 : 1, nr = Math.min(r.width, r.height) * .46 * tall, cy = r.top + r.height / 2 + (1 - tall) * r.height * .4; /* the tall ones stay clear of the buttons above */ if (e.a < .02 && !e.live) { e.x = r.left + r.width / 2; e.y = cy; e.r = nr * .7; } e.gx = r.left + r.width / 2; e.gy = cy; e.gr = nr; e.ga = 1; e.gs = 0; e.gh = home && e.id === "quests" ? 1 : 0; if (!home && e.live && at === tab) { e.y += e.gy - (e.py === undefined ? e.gy : e.py); } e.py = e.gy; }
      else { e.ga = 0; e.gs = 1.6; e.py = undefined; }
      e.live = !!live;
    }
    if (at !== tab) { at = tab; const p = pt && pt.dataset.art; floodTo(home ? HOME : COL[p] || HOME); }
  }
  function cloud(e) {
    if (e.a < .01 || e.r < 2) return; const B = shapeBuf(e.shape), A = shapeBuf(e.from), big = e.r > 90;
    gl.uniformMatrix3fv(U.M, false, turnBy(tilt.x + .12, tilt.y + e.rot)); gl.uniform2f(U.c, e.x, e.y + (still ? 0 : Math.sin(clock * .7 + e.rot * 3) * Math.min(7, e.r * .06))); gl.uniform1f(U.r, e.r); gl.uniform1f(U.m, e.m); gl.uniform1f(U.sp, e.sp); gl.uniform1f(U.ho, e.ho); gl.uniform3f(U.k, ...e.c);
    if (e.m > .98 && e.sp < .05) { gl.uniform1f(U.L, 1); gl.uniform1f(U.al, e.a * .34); gl.uniform1f(U.ps, 1); feed(0, B[1], 3); feed(1, B[1], 3); gl.disableVertexAttribArray(2); gl.vertexAttrib1f(2, .3); gl.drawArrays(gl.LINES, 0, B[2]); }
    gl.uniform1f(U.L, 0); gl.uniform1f(U.al, e.a * (big ? .8 : .92)); gl.uniform1f(U.ps, dpr * (e.r > 50 ? 3.4 : 2.5) * 1.3); feed(0, A[0], 3); feed(1, B[0], 3); feed(2, buf.s, 1);
    gl.drawArrays(gl.POINTS, 0, Math.min(NP, Math.round(Math.max(500, Math.min(4200, e.r * e.r * .55)) * quality)));
  }
  function paint() {
    const sw = Math.max(64, Math.ceil(vw / 3)), sh = Math.max(64, Math.ceil(vh / 3)); gl.bindTexture(gl.TEXTURE_2D, skyTex);
    if (skySize !== sw + "x" + sh) { skySize = sw + "x" + sh; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, sw, sh, 0, gl.RGB, gl.UNSIGNED_BYTE, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, skyFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, skyTex, 0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, skyFb); gl.viewport(0, 0, sw, sh); gl.useProgram(sky); gl.disable(gl.BLEND); feed(0, buf.q, 2); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
    gl.uniform2f(K.z, vw, vh); gl.uniform2f(K.px, sw, sh); gl.uniform2f(K.tl, tilt.y * .35 + 3, tilt.x * .35 + 5); gl.uniform1f(K.t, clock); gl.uniform3f(K.a, ...flood.a); gl.uniform3f(K.b, ...flood.b); gl.uniform4f(K.f, flood.x, flood.y, flood.r, flood.s); gl.uniform4f(K.w3, wave.x, wave.y, wave.r, wave.s); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(blit); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND);
    gl.useProgram(prog); gl.uniform4f(U.w3, wave.x, wave.y, wave.r, wave.s); gl.uniform2f(U.z, vw, vh); gl.uniform1f(U.t, clock);
    gl.uniformMatrix3fv(U.M, false, turnBy(tilt.x * .25, tilt.y * .25 + clock * .012)); gl.uniform2f(U.c, vw / 2, vh / 2); gl.uniform1f(U.r, Math.max(vw, vh) * .42); gl.uniform1f(U.m, 0); gl.uniform1f(U.sp, 0); gl.uniform1f(U.ho, 0); gl.uniform1f(U.al, .5); gl.uniform1f(U.ps, 2 * dpr); gl.uniform3f(U.k, .55, .7, .85); gl.uniform1f(U.L, 0);
    feed(0, buf.d, 3); feed(1, buf.d, 3); gl.disableVertexAttribArray(2); gl.vertexAttrib1f(2, .5); gl.drawArrays(gl.POINTS, 0, 600);
    for (const e of ents) cloud(e);
  }
  function size() { vw = W.innerWidth; vh = W.innerHeight; dpr = Math.min(quality < .4 ? 1 : 2, W.devicePixelRatio || 1); canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr); }
  const covered = () => root.classList.contains("cx-on") || root.classList.contains("core-on");
  function kick() { quiet = performance.now(); if (on && gl && !raf && !D.hidden) raf = requestAnimationFrame(frame); }
  function frame(t) {
    raf = 0; if (!on || !gl || D.hidden) { last = 0; return; } const idle = t - quiet, real = last ? (t - last) / 1000 : 0, dt = Math.min(.05, real);
    pace = idle > 28000 ? Math.max(0, pace - dt * .5) : Math.min(1, pace + dt * 2); if (still || covered() || pace <= 0) { last = 0; if (covered()) return; } else raf = requestAnimationFrame(frame);
    if (!still && idle > 6000 && (skip = !skip)) return; last = still || pace <= 0 ? 0 : t;
    if (!still && real > 0 && real < .5 && idle < 6000) { spent += real; if (++frames > 40) { const a = spent / frames; quality = Math.max(.3, Math.min(1.4, a > .0215 ? quality * .8 : a < .0175 ? quality * 1.08 : quality)); if (quality < .4 && dpr > 1) size(); frames = spent = 0; } } // a slow phone gets fewer points
    if (!still) clock += dt * pace; tilt.x = Math.max(-.6, Math.min(.9, tilt.x + tilt.vx)); tilt.y += tilt.vy; tilt.vx *= .93; tilt.vy *= .93; aim();
    const far = Math.hypot(vw, vh) + 400, f = still ? 1 : 1 - Math.exp(-dt * 6.5); flood.r = still ? far : Math.min(far, flood.r + dt * (420 + flood.r * 1.6)); flood.s = Math.max(0, 1 - flood.r / far); wave.r += dt * 620; wave.s = still ? 0 : Math.max(0, wave.s - dt * 1.15);
    for (const e of ents) { for (const [k, g] of [["x", "gx"], ["y", "gy"], ["r", "gr"], ["sp", "gs"], ["ho", "gh"]]) e[k] += (e[g] - e[k]) * f; e.a += (e.ga - e.a) * (still ? 1 : 1 - Math.exp(-dt * (e.live ? 6 : 7))); e.m = still ? 1 : Math.min(1, e.m + dt * 1.4); e.rot += dt * .3 * pace; }
    paint();
  }
  // his hand: a touch sends a ring through the points, a drag turns them
  addEventListener("pointerdown", e => { hand = [e.clientX, e.clientY]; wave.x = e.clientX; wave.y = e.clientY; wave.r = 0; wave.s = 1; kick(); }, { capture: true, passive: true });
  addEventListener("pointermove", e => { if (hand && e.buttons && D.body.dataset.tab === "world") { tilt.vy = Math.max(-.05, Math.min(.05, (e.clientX - hand[0]) * .0012)); tilt.vx = Math.max(-.03, Math.min(.03, (e.clientY - hand[1]) * .0008)); hand = [e.clientX, e.clientY]; } kick(); }, { passive: true });
  addEventListener("scroll", kick, { passive: true }); addEventListener("keydown", kick, { passive: true }); addEventListener("resize", () => { size(); kick(); }); D.addEventListener("mgr-tab", kick); addEventListener("mgr-world", kick); D.addEventListener("visibilitychange", () => { last = 0; kick(); }); motion.addEventListener("change", () => { still = motion.matches; kick(); });
  new MutationObserver(kick).observe(root, { attributes: true, attributeFilter: ["class"] });
  W.LETHEME.scene("space", { on: v => { on = v; canvas.hidden = !v; if (v) { size(); kick(); } }, state: () => ({ on, gl: !!gl, running: !!raf, pace, quality, shapes: ents.filter(e => e.live).map(e => ({ id: e.id, shape: e.shape, x: Math.round(e.x), y: Math.round(e.y), r: Math.round(e.r), a: +e.a.toFixed(2) })) }) });
  light(); size(); kick();
})();
