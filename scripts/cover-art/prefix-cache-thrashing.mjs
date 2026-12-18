// Cover art for /research/prefix-cache-thrashing (Kaleido theme): "Residency". 1200 x 1600, full bleed.
// Usage: node scripts/cover-art/prefix-cache-thrashing.mjs [out.svg]
// Default output: public/research/prefix-cache-thrashing/cover-art.svg (resolved from this file's folder).
// Node built-ins only; the only "chance" is a fixed-seed generator, so two runs give byte-identical output.
//
// Public idea (project page): the frame is the cache, seen through time. Its width is the memory,
// time runs down the page, and each ribbon is the share of the cache one session's prefix holds.
// While few sessions are in service each keeps a broad ribbon for a long time. A surge lets in
// too many: every one evicts another, nobody keeps a place, and the ribbons are shredded into
// short slivers. With the number in service capped again, broad ribbons re-form. The picture is
// a stylised drawing of that mechanism. It is not a plot of data from the paper.

import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motionStyle } from '../cover-art-motion.mjs';

const W = 1200, H = 1600;

// ---- palette (Kaleido + its optional deep accents) ----
const P = {
  sky: '#9bd4e5', blue: '#5fa9d4', pink: '#f8c7d8', lilac: '#e1c4f4', cream: '#fff4d6',
  butter: '#fceabb', navy: '#0f2540', white: '#ffffff',
  coral: '#f08b95', peach: '#f4b798', apricot: '#f7ca9d', violet: '#9180e8',
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
// A palette colour mixed toward white or navy in 10% steps.
const tint = (c, toward, steps) => {
  const a = rgb(c), b = rgb(toward === 'navy' ? P.navy : P.white), k = steps / 10;
  return hex(a.map((v, i) => v + (b[i] - v) * k));
};
const f = (n) => String(Math.round(n * 10) / 10);

// A fixed-seed generator (mulberry32): the same numbers on every run.
let seed = 20261218;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ---- the picture ----
const LOOK = {
  ground: P.cream,                // shows as the fine seams between ribbons
  seam: 3,                        // width of a seam
  step: 8,                        // the ribbons are sampled every `step` px down the page
  // The held ribbons, left to right: [top colour, bottom colour]. Used above and below the surge.
  held: [
    [tint(P.violet, 'navy', 4), tint(P.violet, 'navy', 2)],
    [P.violet, tint(P.violet, 'white', 2)],
    [tint(P.blue, 'navy', 2), P.blue],
    [P.blue, P.sky],
    [tint(P.sky, 'navy', 1), P.sky],
    [tint(P.lilac, 'navy', 1), P.lilac],
    [tint(P.violet, 'white', 3), P.lilac],
  ],
  // The slivers of the surge take these, by turn.
  torn: [P.coral, P.peach, P.pink, P.apricot, P.cream, tint(P.coral, 'white', 3), P.butter, P.lilac, tint(P.peach, 'white', 3)],
  surge: [470, 1130],             // the stretch of the page in which slivers are born
  slivers: 150,
};

// Each ribbon has a place in the left-to-right order (key), a life [y0, y1], a weight, and a taper:
// the length over which it swells in and thins out. At every height the weights of the ribbons
// alive there are scaled to fill the width exactly, since the cache is always full.
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const ribbons = [];
const n = LOOK.held.length;
for (let i = 0; i < n; i++) {
  const key = (i + 0.5) / n, w = 0.62 + 0.8 * rnd(), ph = 6.283 * rnd();
  // Before the surge: each holds from above the frame until the surge takes it, one after another.
  ribbons.push({ key, y0: -400, y1: LOOK.surge[0] + 60 + 190 * rnd(), amp: w, ph, in: 1, out: 170, fill: LOOK.held[i] });
  // After it: each re-forms, one after another, and holds to below the frame.
  ribbons.push({ key: key + 1e-3, y0: LOOK.surge[1] - 170 + 190 * rnd(), y1: H + 400, amp: 0.62 + 0.8 * rnd(), ph: 6.283 * rnd(), in: 190, out: 1, fill: LOOK.held[(i + 3) % n] });
}
for (let j = 0; j < LOOK.slivers; j++) {
  const life = 70 + 150 * rnd() * rnd();
  const y0 = LOOK.surge[0] - 60 + (LOOK.surge[1] - LOOK.surge[0] - 20) * ((j + rnd()) / LOOK.slivers);
  const c = LOOK.torn[j % LOOK.torn.length];
  ribbons.push({ key: rnd(), y0, y1: y0 + life, amp: 0.16 + 0.5 * rnd(), in: life * 0.45, out: life * 0.45, fill: [c, c] });
}
ribbons.sort((a, b) => a.key - b.key);
// A held ribbon also swells and thins slowly as it goes (ph is its phase); a sliver does not.
const weight = (r, y) => r.amp * (r.ph === undefined ? 1 : 1 + 0.2 * Math.sin(y / 210 + r.ph)) * smooth((y - r.y0) / r.in) * smooth((r.y1 - y) / r.out);

// Sample the left and right edge of every ribbon down the page.
const rows = [];
for (let y = -LOOK.step; y <= H + LOOK.step; y += LOOK.step) rows.push(y);
const edges = ribbons.map(() => []);
for (const y of rows) {
  const w = ribbons.map((r) => weight(r, y));
  const sum = w.reduce((a, b) => a + b, 0);
  let x = 0;
  w.forEach((v, k) => {
    const wd = (v / sum) * W;
    if (wd > 0.01) edges[k].push([y, x, x + wd]);
    x += wd;
  });
}

const defs = [];
const body = [];
body.push(`<rect width="${W}" height="${H}" fill="${LOOK.ground}"/>`);
body.push('<g class="m">');
ribbons.forEach((r, k) => {
  const e = edges[k];
  if (e.length < 2) return;
  // Inset each side by half a seam; where the ribbon is thinner than the seam it closes to nothing.
  const h = LOOK.seam / 2;
  const pts = e.map(([y, a, b]) => (b - a > LOOK.seam ? [y, a + h, b - h] : [y, (a + b) / 2, (a + b) / 2]));
  let d = `M${f(pts[0][1])} ${pts[0][0]}`;
  for (let i = 1; i < pts.length; i++) d += `L${f(pts[i][1])} ${pts[i][0]}`;
  for (let i = pts.length - 1; i >= 0; i--) d += `L${f(pts[i][2])} ${pts[i][0]}`;
  let fill = r.fill[0];
  if (r.fill[0] !== r.fill[1]) {
    const ya = Math.max(0, e[0][0]), yb = Math.min(H, e[e.length - 1][0]);
    defs.push(`<linearGradient id="r${k}" gradientUnits="userSpaceOnUse" x1="0" y1="${ya}" x2="0" y2="${yb}"><stop offset="0" stop-color="${r.fill[0]}"/><stop offset="1" stop-color="${r.fill[1]}"/></linearGradient>`);
    fill = `url(#r${k})`;
  }
  body.push(`<path d="${d}Z" fill="${fill}"/>`);
});
body.push('</g>');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${motionStyle('prefix-cache-thrashing', { x: W / 2, y: H / 2 })}<defs>${defs.join('')}</defs>${body.join('')}</svg>\n`;

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? resolve(here, '../../public/research/prefix-cache-thrashing/cover-art.svg');
writeFileSync(out, svg);
console.log('wrote', out, svg.length, 'bytes');
