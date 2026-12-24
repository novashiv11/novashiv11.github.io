// Deep sea: living lights in deep water, with light falling from above and specks drifting up (theme "sea"). It moves on lights.js.
window.LETHEME.lights("sea", {
  col: { quests: "#FF7FBF", hq: "#59C8FF", dak: "#FFC070", apps: "#4DE8C2", you: "#B09CFF" }, home: "#1F6E8C", tall: /kelp|jelly/, swing: /ray|shell|star|eel/, glow: .62,
  // the living thing of every screen
  shape: { quests: "jelly", hq: "urchin", dak: "ray", apps: "coral", you: "shell", road: "kelp", plan: "star", walk: "eel", pulse: "ripple", soul: "bloom" },
  // a slow wave runs down every body: what hangs lowest sways most. The loose specks rise
  move: "if(up>0.)p.y=mod(p.y-t*(.02+.05*s)+2.4,4.8)-2.4;else{float g=smoothstep(-1.,1.2,p.y);p.x+=.075*g*sin(t*.9-p.y*2.6);p.z+=.05*g*cos(t*.7-p.y*2.1);p.xz*=1.+.045*sin(t*1.5+p.y*2.);}",
  dust: { c: [.42, .78, .82], vary: true },
  // rays from the surface that thin out with depth, and the light of the place he is in
  sky: "float y=q.y/z.y;vec2 l=q-vec2(z.x*.5,-z.y*.4);float an=atan(l.x,l.y);float ry=n(vec2(an*8.+tl.x,t*.1))*.6+n(vec2(an*21.-tl.x,t*.17+7.))*.4;ry=pow(ry,3.)*(1.-smoothstep(0.,.8,y));o=mix(vec3(.010,.062,.088),vec3(.008,.016,.034),smoothstep(0.,.9,y))+vec3(.10,.38,.44)*ry*.62+col*(v*.17+.015)+b*f.w*.3*exp(-pow((e-f.z)/70.,2.))+b*ring*.13;",
  make: ({ ringOf, joinNear, tubeOf, TAU }) => {
    const line = (v, e, n, f) => { const b = v.length; for (let i = 0; i < n; i++) { v.push(f(i / (n - 1))); if (i) e.push([b + i - 1, b + i]); } return b; }; // a curve
    const lean = (v, a, b) => v.map(([x, y, z]) => { const X = x * Math.cos(a) - y * Math.sin(a), Y = x * Math.sin(a) + y * Math.cos(a); return [X, Y * Math.cos(b) + z * Math.sin(b), z * Math.cos(b) - Y * Math.sin(b)]; }); // lay it over
    return {
      jelly() { // a bell, its rim, long threads and four soft arms
        const v = [], e = [], N = 16; for (let k = 1; k < 8; k++) { const a = k / 7 * 1.75, b = ringOf(-.22 - Math.cos(a) * .72, Math.sin(a) * .82, N, v, e); if (k > 1) for (let i = 0; i < N; i++) e.push([b + i, b - N + i]); }
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, l = .8 + .25 * Math.sin(i * 2.4); line(v, e, 9, f => [Math.cos(a + f * .5) * (.78 - f * .22), -.08 + f * l, Math.sin(a + f * .5) * (.78 - f * .22)]); }
        for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; for (const o of [-.05, .05]) line(v, e, 14, f => [Math.cos(a) * (.24 - f * .1) + o + .07 * Math.sin(f * 17), -.3 + f * 1.1, Math.sin(a) * (.24 - f * .1) + .07 * Math.cos(f * 17)]); }
        return [v, e]; },
      urchin() { // a small globe with a spine on every knot
        const v = [], n = 64; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; v.push([Math.cos(a) * r * .5, y * .5, Math.sin(a) * r * .5]); }
        const e = joinNear(v, .235); for (let i = 0; i < n; i++) { const l = i % 3 ? 1.5 : 1.95; v.push(v[i].map(x => x * l)); e.push([i, n + i]); } return [v, e]; },
      ray() { // a manta: two wings that bend down, and a tail
        const v = [], e = [], A = 17, B = 6; for (let i = 0; i < A; i++) { const x = i / (A - 1) * 2 - 1, w = Math.pow(1 - Math.abs(x), .75), m = .32 * Math.abs(x); for (let j = 0; j < B; j++) { const f = j / (B - 1) - .5; v.push([x, .34 * x * x - .14 * w * (1 - 4 * f * f) - .1, m + f * (1.05 * w + .04)]); if (i) e.push([(i - 1) * B + j, i * B + j]); if (j) e.push([i * B + j - 1, i * B + j]); } }
        line(v, e, 10, f => [0, -.1 + f * .25, .5 + f * .75]); for (const x of [-.13, .13]) line(v, e, 4, f => [x, -.12, -.5 - f * .2]); return [lean(v, 0, .75), e]; },
      coral() { // a tree that splits, in three directions
        const v = [[0, .95, 0]], e = []; const grow = (from, d, len, left) => { const p = v[from], q = p.map((x, i) => x + d[i] * len), at = v.push(q) - 1; e.push([from, at]); if (!left) return; const turn = left * 1.9 + from; for (const s of left > 3 ? [-1, 0, 1] : [-1, 1]) { const t = [d[0] + s * .62 * Math.cos(turn), d[1] - .12, d[2] + s * .62 * Math.sin(turn)], l = Math.hypot(...t); grow(at, t.map(x => x / l), len * .79, left - 1); } };
        grow(0, [0, -1, 0], .5, 5); return [v, e]; },
      shell() { // a nautilus: a pipe that winds inwards, with its rooms
        const v = [], e = [], N = 46, M = 10; for (let i = 0; i < N; i++) { const a = i / N * TAU * 1.8, r = .62 * Math.exp(-a * .17), w = r * .5, c = [Math.cos(a) * r + .1, Math.sin(a) * r - .06]; const b = v.length; for (let j = 0; j < M; j++) { const g = j / M * TAU; v.push([c[0] + Math.cos(a) * w * Math.cos(g), c[1] + Math.sin(a) * w * Math.cos(g), w * .95 * Math.sin(g)]); if (i % 2 === 0) e.push([b + j, b + (j + 1) % M]); if (i && j % 2 === 0) e.push([b - M + j, b + j]); } } return [v, e]; },
      kelp() { // three stems with leaves
        const v = [], e = []; for (let s = 0; s < 3; s++) { const x = (s - 1) * .5, z = (s % 2) * .3 - .15, top = .75 + .22 * (s % 2), at = f => [x + .13 * Math.sin(f * 6 + s * 2), .95 - f * (.95 + top), z + .1 * Math.cos(f * 5 + s)]; line(v, e, 16, at);
          for (let k = 1; k < 9; k++) { const p = at(k / 9), d = k % 2 ? 1 : -1, b = v.length; v.push(p, [p[0] + d * .17, p[1] - .13, p[2] + .05], [p[0] + d * .33, p[1] - .15, p[2] + .02], [p[0] + d * .18, p[1] - .02, p[2] - .05]); e.push([b, b + 1], [b + 1, b + 2], [b + 2, b + 3], [b + 3, b]); } } return [v, e]; },
      star() { // a sea star with five arms
        const v = [], e = [], N = 40; for (let k = 1; k < 7; k++) { const b = v.length, q = k / 6; for (let i = 0; i < N; i++) { const a = i / N * TAU - Math.PI / 2, r = q * (.36 + .6 * Math.pow(Math.abs(Math.cos(a * 2.5 + Math.PI / 4 * 5)), 3)); v.push([Math.cos(a) * r, Math.sin(a) * r, .22 * (1 - q * q)]); e.push([b + i, b + (i + 1) % N]); if (k > 1 && i % 2 === 0) e.push([b + i, b - N + i]); } } return [v, e]; },
      eel() { // one long swimmer: a pipe along a wave, thin at both ends, with a fin on its back
        const v = [], e = [], N = 34, M = 7, at = f => [-1 + f * 2, .36 * Math.sin(f * 8.2 + .5) * (.45 + f * .55), .2 * Math.cos(f * 8.2)]; for (let i = 0; i < N; i++) { const f = i / (N - 1), c = at(f), r = .015 + .15 * Math.pow(Math.sin(Math.PI * Math.min(1, f * .93 + .07)), .7) * (1 - f * .55), b = v.length;
          for (let j = 0; j < M; j++) { const g = j / M * TAU; v.push([c[0], c[1] + r * Math.sin(g), c[2] + r * Math.cos(g)]); if (i % 2 === 0) e.push([b + j, b + (j + 1) % M]); if (i && j % 2 === 0) e.push([b - M + j, b + j]); } }
        line(v, e, 24, f => { const c = at(.2 + f * .78); return [c[0], c[1] - .2 * Math.sin(Math.PI * (.12 + f * .8)) , c[2]]; }); return [v, e]; },
      ripple() { // rings on the water, one drop above them
        const v = [], e = []; for (let k = 1; k < 8; k++) ringOf(.3 + .13 * Math.cos(k * 1.7) * (1.1 - k * .09), k * .137, 12 + k * 4, v, e); const b = ringOf(-.42, .13, 10, v, e), c = ringOf(-.55, .08, 10, v, e); v.push([0, -.78, 0], [0, -.33, 0]); const n = v.length; for (let i = 0; i < 10; i++) e.push([b + i, c + i], [c + i, n - 2], [b + i, n - 1]); return [v, e]; },
      bloom() { // an anemone: a foot and a crown of arms
        const v = [], e = []; for (let k = 0; k < 5; k++) { const b = ringOf(.9 - k * .16, .34 - .07 * Math.sin(k), 14, v, e); if (k) for (let i = 0; i < 14; i += 2) e.push([b + i, b - 14 + i]); }
        for (let i = 0; i < 34; i++) { const a = i * 2.39996, r = Math.sqrt((i + .5) / 34); line(v, e, 7, f => [Math.cos(a) * r * (.3 + f * .62), .26 - f * (1.1 - r * .55) + .12 * r * f * f, Math.sin(a) * r * (.3 + f * .62)]); } return [v, e]; }
    };
  }
});
