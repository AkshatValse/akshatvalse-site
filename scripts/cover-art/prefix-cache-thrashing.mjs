// Cover art for /research/prefix-cache-thrashing (Kaleido theme): "Seven fit". 1200 x 1600, full bleed.
// Usage: node scripts/cover-art/prefix-cache-thrashing.mjs [out.svg]
// Default output: public/research/prefix-cache-thrashing/cover-art.svg (resolved from this file's folder).
// Node built-ins only and no randomness: two runs give byte-identical output.
//
// Public idea (project page): agent sessions share one finite prefix cache. While the sessions in
// service fit in it, their prefixes stay cached; let in more and they evict one another. An
// admission cap sized to the pool holds the rest at the door. The emblem is a round pool packed
// exactly full by seven discs, with the surge queued along its rim. It shows no result or number
// from the paper beyond the idea that the pool has a size.

import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motionStyle } from '../cover-art-motion.mjs';

const W = 1200, H = 1600;
const CX = 600, CY = 690;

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
// POOL is the cache: a pale disc. Seven equal discs pack it exactly (one in the middle, six round
// it), so there is visibly no room for an eighth. The surge is a row of the same discs in warm
// colours, held outside along the lower rim and running off both edges of the frame.
const LOOK = {
  bg: [[0, P.cream], [0.5, tint(P.apricot, 'white', 4)], [1, P.pink]],  // vertical, top to bottom
  pool: { r: 430, fill: [P.white, tint(P.lilac, 'white', 6)] },
  disc: 128,          // radius of every disc, inside and out
  gap: 14,            // air between neighbouring discs, and between a disc and the rim
  // Inside, clockwise from 12 o'clock, then the centre. Each disc: [light, deep], lit from the upper left.
  held: [
    [tint(P.sky, 'white', 3), P.blue],
    [P.sky, tint(P.blue, 'navy', 2)],
    [P.blue, tint(P.violet, 'navy', 2)],
    [tint(P.violet, 'white', 2), tint(P.violet, 'navy', 4)],
    [tint(P.violet, 'white', 4), P.violet],
    [tint(P.lilac, 'white', 1), tint(P.violet, 'white', 1)],
  ],
  centre: [tint(P.navy, 'white', 3), P.navy],
  // Outside, left to right along the lower rim: deepest at the door, paling toward the edges.
  queue: [
    [tint(P.apricot, 'white', 3), P.apricot], [P.apricot, P.peach], [P.peach, tint(P.coral, 'white', 2)],
    [tint(P.coral, 'white', 3), P.coral],
    [P.peach, tint(P.coral, 'white', 2)], [P.apricot, P.peach], [tint(P.apricot, 'white', 3), P.apricot],
  ],
};

const defs = [];
const body = [];
const stops = (list) => list.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
let gid = 0;
// A disc lit from the upper left: a diagonal gradient from its light to its deep colour.
function disc([x, y], r, [light, deep], prefix) {
  const id = `${prefix}${gid++}`, k = r * 0.72;
  defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(x - k)}" y1="${f(y - k)}" x2="${f(x + k)}" y2="${f(y + k)}">${stops([[0, light], [1, deep]])}</linearGradient>`);
  return `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="url(#${id})"/>`;
}

// Background and the pool.
defs.push(`<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">${stops(LOOK.bg)}</linearGradient>`);
defs.push(`<linearGradient id="pool" x1="0" y1="0" x2="0" y2="1">${stops([[0, LOOK.pool.fill[0]], [1, LOOK.pool.fill[1]]])}</linearGradient>`);
body.push(`<rect width="${W}" height="${H}" fill="url(#bg)"/>`);
body.push(`<circle cx="${CX}" cy="${CY}" r="${LOOK.pool.r}" fill="url(#pool)"/>`);

// The seven in the pool.
const R = LOOK.disc, RING = 2 * R + LOOK.gap;
LOOK.held.forEach((c, i) => body.push(disc(pt(RING, (i / 6) * TAU), R, c, 'h')));
body.push(disc([CX, CY], R, LOOK.centre, 'h'));

// The surge outside: the same discs on a wider circle about the pool, centred on 6 o'clock.
const OUT = LOOK.pool.r + LOOK.gap * 2 + R;
const STEP = 2 * Math.asin((2 * R + LOOK.gap) / (2 * OUT));
const n = LOOK.queue.length;
body.push('<g class="m">');
LOOK.queue.forEach((c, i) => body.push(disc(pt(OUT, Math.PI + (i - (n - 1) / 2) * -STEP), R, c, 'q')));
body.push('</g>');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${motionStyle('prefix-cache-thrashing', { x: CX, y: CY })}<defs>${defs.join('')}</defs>${body.join('')}</svg>\n`;

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? resolve(here, '../../public/research/prefix-cache-thrashing/cover-art.svg');
writeFileSync(out, svg);
console.log('wrote', out, svg.length, 'bytes');
