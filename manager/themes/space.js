// Space: shapes of light that float in the dark (theme "space"). It moves on lights.js.
window.LETHEME.lights("space", {
  col: { quests: "#FF6BB3", hq: "#5CB8FF", dak: "#FFB45C", apps: "#45E0B8", you: "#A98FFF" }, home: "#4A3F8F", tall: /tower|floors|strand/,
  // the shape of every screen (a room inside a door has its own shape: the points rearrange)
  shape: { quests: "ico", hq: "tower", dak: "globe", apps: "ring", you: "knot", road: "floors", plan: "octa", walk: "strand", pulse: "radar", soul: "book" },
  sky: "o=vec3(.030,.036,.055)+col*(v*.25+.02)+b*f.w*.34*exp(-pow((e-f.z)/70.,2.))+b*ring*.13;",
  make: ({ ringOf, joinNear, boxOf, tubeOf }) => ({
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
  }),
});
