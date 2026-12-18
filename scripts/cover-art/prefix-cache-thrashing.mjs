// Cover art for /research/prefix-cache-thrashing (MTAN theme): "The ripple".
// Run from the site root:  node scripts/cover-art/prefix-cache-thrashing.mjs [out.svg]
// Writes public/research/prefix-cache-thrashing/cover-art.svg by default (path resolved from this file).
// Node built-ins only, no randomness: running it twice gives byte-identical output.
//
// Idea (public, from the project page): sessions share a finite pool of cached prefixes. Held to
// the pool's size, the system stays calm; past it, sessions evict one another and the disturbance
// grows without bound. The emblem is a loose metaphor: a set of concentric bands around a navy
// core. The inner bands are perfect circles, cool and still (navy, blue, violet); further out the
// rims begin to ripple, the ripples swell and twist ring after ring, and the colour warms through
// lilac and pink to peach as the order gives way. It is an art shape, not data: no number or
// curve from the paper is drawn, and the cap is only implied by where the calm circles end.
//
// Sibling of Inside the Trap (same cool-to-warm ramp, same lit-from-one-corner bands) and of
// Langevin (nested contours), but the figure is a ring, and the story runs outward.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motionStyle } from '../cover-art-motion.mjs';

// ---- CANVAS + PALETTE (MTAN family: Kaleido pastels with the deep navy accent) ----
const W = 1200, H = 1600;
const P = {
  sky: '#9bd4e5', blue: '#5fa9d4', pink: '#f8c7d8', lilac: '#e1c4f4',
  cream: '#fff4d6', navy: '#0f2540', white: '#ffffff', coral: '#f08b95',
  peach: '#f4b798', apricot: '#f7ca9d', violet: '#9180e8',
};

const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const mix = (a, b, k) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * k)); };
const f = (n) => String(Math.round(n * 10) / 10);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// ---- CONFIG ----
const CFG = {
  c: { x: 600, y: 830 },     // centre of the figure (px)
  core: 92,                  // navy core radius (px)
  step: 64,                  // radial width of one band (px)
  calm: 2,                   // bands that are still perfect circles
  growth: 0.075,            // ripple amplitude (fraction of radius) added per band after the calm ones
  maxAmp: 0.85,              // cap on that amplitude
  turn: 0.7,                // phase twist per band (rad): the ripples spiral outward
  harmonics: [[3, 1.0, 0.0], [5, 0.7, 1.9], [8, 0.55, 4.1], [11, 0.4, 2.6]],   // [lobes, weight, phase]
  ramp: [
    [0.00, mix(P.blue, P.navy, 0.35)], [0.12, P.blue], [0.28, P.violet], [0.44, P.lilac],
    [0.60, P.pink], [0.76, P.coral], [0.90, P.peach], [1.00, P.apricot],
  ],
};

const rampAt = (t) => {
  const s = CFG.ramp;
  if (t <= s[0][0]) return s[0][1];
  for (let i = 1; i < s.length; i++) {
    if (t <= s[i][0]) return mix(s[i - 1][1], s[i][1], (t - s[i - 1][0]) / (s[i][0] - s[i - 1][0]));
  }
  return s[s.length - 1][1];
};

// ---- GEOMETRY ----
const { c } = CFG;
// Band k has width step * (1 + amp_k * wave), so rim k is rim k-1 plus that width: the rims
// can never cross, and the ripples add up outward as the bands thicken and thin in turn.
const NS = 144;
const widthAt = (k, th) => {
  const amp = Math.min(CFG.maxAmp, Math.max(0, k - CFG.calm + 1) * CFG.growth);
  let w = 0;
  for (const [m, a, ph] of CFG.harmonics) w += a * Math.sin(m * th + ph + k * CFG.turn);
  return CFG.step * Math.max(0.18, 1 + amp * w / 1.6);
};
const radii = [];                       // radii[k][i]: rim k at sample i
for (let k = 0, prev = new Array(NS).fill(CFG.core); k < 40; k++) {
  prev = prev.map((r, i) => r + widthAt(k, (i / NS) * 2 * Math.PI));
  radii.push(prev);
}
// A closed smooth curve through N samples (Catmull-Rom -> cubic Bezier).
function rim(k) {
  const N = NS, pts = [];
  for (let i = 0; i < N; i++) {
    const th = (i / N) * 2 * Math.PI, r = radii[k][i];
    pts.push([c.x + r * Math.cos(th), c.y + r * Math.sin(th)]);
  }
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  for (let i = 0; i < N; i++) {
    const p0 = pts[(i + N - 1) % N], p1 = pts[i], p2 = pts[(i + 1) % N], p3 = pts[(i + 2) % N];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ` +
      `${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
  }
  return d + 'Z';
}

const far = Math.hypot(Math.max(c.x, W - c.x), Math.max(c.y, H - c.y));
let K = 0;
while (Math.min(...radii[K]) < far * 1.05) K++;
K += 1;

// ---- SVG ----
let defs = '', bands = '';
for (let k = K - 1; k >= 0; k--) {
  const t = clamp01(k / (K - 2));
  const col = rampAt(t), lit = mix(rampAt(t + 0.1), P.white, 0.12);
  const R = CFG.core + (k + 1) * CFG.step;
  // each band is lit from the upper left and takes its colour toward the lower right
  defs += `<linearGradient id="r${k}" gradientUnits="userSpaceOnUse" x1="${f(c.x - R * 0.75)}" y1="${f(c.y - R * 0.75)}" x2="${f(c.x + R * 0.75)}" y2="${f(c.y + R * 0.75)}">` +
    `<stop offset="0" stop-color="${lit}"/><stop offset="1" stop-color="${col}"/></linearGradient>\n`;
  bands += `<path d="${rim(k)}" fill="url(#r${k})"/>\n`;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
${motionStyle('prefix-cache-thrashing', c)}
<defs>
<linearGradient id="ground" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">
<stop offset="0" stop-color="${P.cream}"/><stop offset="1" stop-color="${P.apricot}"/></linearGradient>
${defs}</defs>
<rect width="${W}" height="${H}" fill="url(#ground)"/>
<g class="m">
${bands}<circle cx="${c.x}" cy="${c.y}" r="${CFG.core}" fill="${P.navy}"/>
</g>
</svg>
`;

const dest = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '../../public/research/prefix-cache-thrashing/cover-art.svg');
writeFileSync(dest, svg);
console.log('wrote', dest, svg.length, 'bytes,', K, 'bands');
