// Cover art for /research/prefix-cache-thrashing (Kaleido theme): "Iris". 1200 x 1600, full bleed.
// Usage: node scripts/cover-art/prefix-cache-thrashing.mjs [out.svg]
// Default output: public/research/prefix-cache-thrashing/cover-art.svg (resolved from this file's folder).
// Node built-ins only and no randomness: two runs give byte-identical output.
//
// Public idea (project page): sessions that share one finite cache evict one another, each
// overwriting what the last one stored, and the work goes round without getting anywhere. What keeps
// the system stable is a limit on how many are let in at once. The emblem is an iris: seven blades
// in a ring, each lying over the next all the way round, so none is on top, and the opening they
// leave between them is the size of what gets through. It shows no result or number from the paper.

import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motionStyle } from '../cover-art-motion.mjs';

const W = 1200, H = 1600;
const CX = 600, CY = 780;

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
const TAU = Math.PI * 2;
// Angle phi runs clockwise from 12 o'clock.
const pt = (r, phi) => [CX + r * Math.sin(phi), CY - r * Math.cos(phi)];

// ---- the picture ----
// Blade k is everything outside a large circle D_k whose centre sits a little off the middle, in
// direction k. The opening is where all the circles overlap: a curved heptagon. Blade k lies over
// blade k+1, and the last lies over the first, so the part of blade k that shows is the part
// inside D_(k-1). Each blade is lit along its own edge and deepens away from it.
const LOOK = {
  n: 7,
  rho: 1010,          // radius of each circle D_k
  off: 760,           // distance of its centre from the middle; the opening is about rho - off across
  turn: 12,           // degrees: rotates the whole iris so no blade edge is level
  // Each blade: [colour at its lit edge, colour far from it], round the ring.
  blades: [
    [P.cream, P.apricot],
    [tint(P.apricot, 'white', 3), P.peach],
    [tint(P.peach, 'white', 3), P.coral],
    [P.pink, tint(P.coral, 'white', 1)],
    [tint(P.lilac, 'white', 3), P.lilac],
    [P.lilac, P.violet],
    [tint(P.violet, 'white', 4), tint(P.violet, 'navy', 1)],
  ],
  depth: 620,         // how far from its edge a blade reaches its deep colour
  eye: [[0, P.blue], [0.5, tint(P.blue, 'navy', 5)], [1, P.navy]],  // the opening, centre outwards
};

const defs = [];
const body = [];
const stops = (list) => list.map(([o, c]) => `<stop offset="${f(o * 1000) / 1000}" stop-color="${c}"/>`).join('');
const centre = (k) => pt(LOOK.off, (LOOK.turn / 360) * TAU + (k / LOOK.n) * TAU);

// The opening: seen through the blades, deepening to navy at its rim.
const EYE_R = LOOK.rho - LOOK.off;
defs.push(`<radialGradient id="eye" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${CY}" r="${f(EYE_R * 1.25)}">${stops(LOOK.eye)}</radialGradient>`);
body.push(`<rect width="${W}" height="${H}" fill="url(#eye)"/>`);

// The blades.
body.push('<g class="m">');
for (let k = 0; k < LOOK.n; k++) {
  const [x, y] = centre(k), [px, py] = centre((k + LOOK.n - 1) % LOOK.n);
  const [edge, deep] = LOOK.blades[k];
  const r1 = LOOK.rho + LOOK.depth;
  defs.push(`<radialGradient id="b${k}" gradientUnits="userSpaceOnUse" cx="${f(x)}" cy="${f(y)}" r="${r1}">${stops([[0, edge], [LOOK.rho / r1, edge], [1, deep]])}</radialGradient>`);
  defs.push(`<clipPath id="c${k}"><circle cx="${f(px)}" cy="${f(py)}" r="${LOOK.rho + 1.5}"/></clipPath>`);  // 1.5 over, so no hairline shows between neighbours
  // The frame with D_k cut out of it (even-odd), shown only inside D_(k-1).
  const R = LOOK.rho;
  const hole = `M${f(x - R)} ${f(y)}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0Z`;
  body.push(`<path clip-path="url(#c${k})" fill-rule="evenodd" fill="url(#b${k})" d="M-400 -400H${W + 400}V${H + 400}H-400Z${hole}"/>`);
}
body.push('</g>');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${motionStyle('prefix-cache-thrashing', { x: CX, y: CY })}<defs>${defs.join('')}</defs>${body.join('')}</svg>\n`;

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? resolve(here, '../../public/research/prefix-cache-thrashing/cover-art.svg');
writeFileSync(out, svg);
console.log('wrote', out, svg.length, 'bytes');
