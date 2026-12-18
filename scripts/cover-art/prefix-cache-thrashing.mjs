// Cover art for /research/prefix-cache-thrashing (Kaleido theme): "Residency". 1200 x 1600, full bleed.
// Usage: node scripts/cover-art/prefix-cache-thrashing.mjs [out.svg]
// Default output: public/research/prefix-cache-thrashing/cover-art.svg (resolved from this file's folder).
// Node built-ins only and no randomness: two runs give byte-identical output.
//
// Public idea (project page): each row is one slot of a shared prefix cache, and time runs from left
// to right. A long bar is a prefix that stays cached, so every follow-up turn reuses it. Once too
// many sessions share the cache they evict one another: a prefix is held for a shorter and shorter
// time, and the bars break into dashes and then dots. The break spreads from row to row along a
// front. The picture is a stylised drawing of that mechanism. It is not a plot of the paper's data.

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

// OKLab interpolation for the colour ramps (smooth, no muddy midpoints).
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const unlin = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const toLab = (h) => {
  const [r, g, b] = rgb(h).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const fromLab = ([L, A, B]) => {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return hex([4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(unlin));
};
const ramp = (stops) => {
  const labs = stops.map(toLab);
  return (t) => {
    const x = Math.max(0, Math.min(1, t)) * (labs.length - 1);
    const i = Math.min(labs.length - 2, Math.floor(x)), u = x - i;
    return fromLab(labs[i].map((v, k) => v + (labs[i + 1][k] - v) * u));
  };
};
const f = (n) => String(Math.round(n * 10) / 10);

// ---- the picture ----
const LOOK = {
  bg: [[0, tint(P.sky, 'white', 8)], [0.55, tint(P.lilac, 'white', 7)], [1, P.cream]],  // upper left to lower right
  rows: 10, h: 96, gap: 44,       // the slots: bar height and the air between rows
  front: [300, 905],              // where the top row and the bottom row break
  bow: 1.35,                      // > 1 bows the front: the lower rows hold on longer
  air: 36,                        // the space between a bar and its first piece
  // After the break, the same for every row, so the pieces line up along echoes of the front.
  // Lengths as multiples of h: two dashes, a full dot, then dots that shrink away.
  pieces: [2.5, 1.62, 1, 0.84, 0.68, 0.54, 0.42, 0.32, 0.23, 0.16],
  held: ramp([P.navy, tint(P.violet, 'navy', 4), P.violet, P.blue]),                    // along a bar, left edge to break
  lost: ramp([P.blue, P.sky, P.lilac, P.pink, P.coral, P.peach, P.apricot, P.butter]),  // along the pieces, break to last dot
};

const defs = [];
const body = [];
const stops = (list) => list.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
defs.push(`<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">${stops(LOOK.bg)}</linearGradient>`);
body.push(`<rect width="${W}" height="${H}" fill="url(#bg)"/>`);

const { rows, h, gap } = LOOK;
const Y0 = (H - (rows * h + (rows - 1) * gap)) / 2;
// The space before piece p: it closes up as the pieces get small.
const air = (p) => LOOK.air * Math.min(1, 0.45 + 0.55 * p);
// The run of the pieces, from the break to the end of the last dot (the same in every row).
const RUN = LOOK.pieces.reduce((s, p) => s + air(p) + p * h, 0);

const bars = [];
const bits = [];
for (let i = 0; i < rows; i++) {
  const u = i / (rows - 1);
  const y = Y0 + i * (h + gap);
  const xb = LOOK.front[0] + (LOOK.front[1] - LOOK.front[0]) * (1 - (1 - u) ** LOOK.bow);
  // The held bar: enters from the left edge and ends, rounded, at the break. Lower rows are a little
  // lighter at the left, so the block of bars is not one flat band.
  defs.push(`<linearGradient id="h${i}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${f(xb)}" y2="0">${stops([[0, LOOK.held(0.06 + 0.2 * u)], [0.5, LOOK.held(0.5 + 0.12 * u)], [1, LOOK.held(1)]])}</linearGradient>`);
  bars.push(`<rect x="${-h}" y="${f(y)}" width="${f(xb + h)}" height="${h}" rx="${h / 2}" fill="url(#h${i})"/>`);
  // The pieces: each shorter than the last, then dots that shrink on the row's centre line.
  let x = xb;
  LOOK.pieces.forEach((p, j) => {
    x += air(p);
    const len = p * h, d = Math.min(h, len);
    if (x < W + 10) {
      const t0 = (x - xb) / RUN, t1 = (x + len - xb) / RUN, id = `p${i}_${j}`;
      defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(x)}" y1="0" x2="${f(x + len)}" y2="0">${stops([[0, LOOK.lost(t0)], [1, LOOK.lost(t1)]])}</linearGradient>`);
      bits.push(`<rect x="${f(x)}" y="${f(y + (h - d) / 2)}" width="${f(len)}" height="${f(d)}" rx="${f(d / 2)}" fill="url(#${id})"/>`);
    }
    x += len;
  });
}
body.push(bars.join(''));
// The pieces are one group (class m; see cover-art-motion.mjs); the held bars stay put.
body.push(`<g class="m">${bits.join('')}</g>`);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${motionStyle('prefix-cache-thrashing', { x: W / 2, y: H / 2 })}<defs>${defs.join('')}</defs>${body.join('')}</svg>\n`;

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? resolve(here, '../../public/research/prefix-cache-thrashing/cover-art.svg');
writeFileSync(out, svg);
console.log('wrote', out, svg.length, 'bytes');
