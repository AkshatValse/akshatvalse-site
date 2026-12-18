// Cover art for /research/prefix-cache-thrashing (MTAN theme): "The Gate".
// Run from the site root:  node scripts/cover-art/prefix-cache-thrashing.mjs [out.svg]
// Writes public/research/prefix-cache-thrashing/cover-art.svg by default.
// Node built-ins only, no randomness: running it twice gives byte-identical output.
//
// Idea (public, from the preprint): an arriving burst of multi-turn agent traffic sweeps toward a
// serving pool; without admission control it overwhelms KV-cache capacity and cascades across
// replicas, whereas a bounded admission gate checks the surge at the boundary and keeps the
// four serving lanes calm, separated, and in the high-hit regime.
//
// Art shape only, not data: layered warm coral-peach-apricot surge ribbons crowd from the left
// edge into a luminous vertical cream-white admission gate at x = 592; to the right of the gate,
// four evenly spaced rounded horizontal channels step calmly across the frame to the right edge
// in lilac, sky-blue, apricot, and peach on a deep navy-to-plum ground.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motionStyle } from '../cover-art-motion.mjs';

const W = 1200;
const H = 1600;
const f = (v) => String(Math.round(v * 10) / 10);

// MTAN palette with the allowed sky/lilac/cream accents from Kaleido.
const P = {
  navy: '#0f2540',
  indigo: '#24355a',
  plum: '#4a1b46',
  purple: '#63328a',
  coral: '#f08b95',
  peach: '#f4b798',
  apricot: '#f7ca9d',
  cream: '#fff4d6',
  white: '#ffffff',
  sky: '#9bd4e5',
  blue: '#5fa9d4',
  lilac: '#e1c4f4',
  violet: '#9180e8',
};

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) =>
  '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');

const stops = (list) =>
  list
    .map(
      ([o, c, a]) =>
        `<stop offset="${f(o)}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${f(a)}"`}/>`
    )
    .join('');

const GATE_X = 592;
const GATE_W = 24;
const GATE_TOP = 150;
const GATE_BOT = 1450;

// Left side: seven sweeping surge ribbons pressing toward the admission gate.
const surgeSpecs = [
  { yL: 165, yR: 350, hL: 145, hR: 62, c0: P.purple, c1: P.coral },
  { yL: 345, yR: 485, hL: 155, hR: 66, c0: P.coral, c1: P.peach },
  { yL: 535, yR: 625, hL: 165, hR: 70, c0: P.peach, c1: P.apricot },
  { yL: 735, yR: 770, hL: 175, hR: 74, c0: P.apricot, c1: P.cream },
  { yL: 940, yR: 920, hL: 165, hR: 70, c0: P.peach, c1: P.apricot },
  { yL: 1140, yR: 1070, hL: 155, hR: 66, c0: P.coral, c1: P.peach },
  { yL: 1330, yR: 1220, hL: 145, hR: 62, c0: P.purple, c1: P.coral },
];

function ribbonPath(s) {
  const x0 = -40;
  const x1 = GATE_X - 18;
  const cx1 = 210;
  const cx2 = 420;
  const topL = s.yL - s.hL / 2;
  const botL = s.yL + s.hL / 2;
  const topR = s.yR - s.hR / 2;
  const botR = s.yR + s.hR / 2;
  const r = s.hR / 2;
  return (
    `M${f(x0)},${f(topL)} ` +
    `C${f(cx1)},${f(topL)} ${f(cx2)},${f(topR)} ${f(x1 - r)},${f(topR)} ` +
    `A${f(r)},${f(r)} 0 0 1 ${f(x1 - r)},${f(botR)} ` +
    `C${f(cx2)},${f(botR)} ${f(cx1)},${f(botL)} ${f(x0)},${f(botL)} Z`
  );
}

// Right side: four calm, equally spaced horizontal channels (the four bounded replicas).
const laneY = [370, 656, 944, 1230];
const laneH = 152;
const laneX0 = GATE_X + GATE_W + 46;
const laneColors = [
  [P.sky, P.blue],
  [P.lilac, P.violet],
  [P.cream, P.apricot],
  [P.peach, P.coral],
];

function lanePath(cy, h) {
  const r = h / 2;
  const x0 = laneX0;
  const x1 = W + 40;
  const y0 = cy - r;
  const y1 = cy + r;
  return `M${f(x1)},${f(y0)} H${f(x0 + r)} A${f(r)},${f(r)} 0 0 0 ${f(x0 + r)},${f(y1)} H${f(x1)} Z`;
}

let defs = '';
defs += `<linearGradient id="ground" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="${H}">` +
  stops([[0, P.navy], [0.48, P.indigo], [0.82, P.plum], [1, mix(P.navy, P.plum, 0.5)]]) +
  '</linearGradient>\n';
defs += `<radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="${GATE_X}" cy="800" r="560">` +
  stops([[0, P.purple, 0.45], [0.55, P.plum, 0.18], [1, P.navy, 0]]) +
  '</radialGradient>\n';
defs += `<linearGradient id="gate" gradientUnits="userSpaceOnUse" x1="${GATE_X}" y1="${GATE_TOP}" x2="${GATE_X}" y2="${GATE_BOT}">` +
  stops([[0, P.apricot], [0.22, P.cream], [0.5, P.white], [0.78, P.cream], [1, P.apricot]]) +
  '</linearGradient>\n';

let surgeSvg = '';
surgeSpecs.forEach((s, i) => {
  defs += `<linearGradient id="s${i}" gradientUnits="userSpaceOnUse" x1="0" y1="${f(s.yL)}" x2="${GATE_X}" y2="${f(s.yR)}">` +
    stops([[0, s.c0], [0.72, s.c1], [1, mix(s.c1, P.cream, 0.35)]]) +
    '</linearGradient>\n';
  surgeSvg += `<path d="${ribbonPath(s)}" fill="url(#s${i})"/>\n`;
});

let lanesSvg = '';
laneY.forEach((cy, i) => {
  const [c0, c1] = laneColors[i];
  defs += `<linearGradient id="l${i}" gradientUnits="userSpaceOnUse" x1="${laneX0}" y1="${cy}" x2="${W}" y2="${cy}">` +
    stops([[0, mix(c0, P.white, 0.25)], [0.35, c0], [1, c1]]) +
    '</linearGradient>\n';
  lanesSvg += `<path d="${lanePath(cy, laneH)}" fill="url(#l${i})"/>\n`;
  // Inner calm cache-line highlight inside each channel
  const innerH = 26;
  lanesSvg += `<path d="${lanePath(cy, innerH)}" fill="${P.white}" fill-opacity="0.28"/>\n`;
});

const gatePath =
  `M${f(GATE_X)},${f(GATE_TOP + GATE_W / 2)} ` +
  `A${f(GATE_W / 2)},${f(GATE_W / 2)} 0 0 1 ${f(GATE_X + GATE_W)},${f(GATE_TOP + GATE_W / 2)} ` +
  `V${f(GATE_BOT - GATE_W / 2)} ` +
  `A${f(GATE_W / 2)},${f(GATE_W / 2)} 0 0 1 ${f(GATE_X)},${f(GATE_BOT - GATE_W / 2)} Z`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
${motionStyle('prefix-cache-thrashing', { x: 260, y: 800 })}
<defs>
${defs}</defs>
<rect width="${W}" height="${H}" fill="url(#ground)"/>
<rect width="${W}" height="${H}" fill="url(#glow)"/>
<g class="m">
${surgeSvg}</g>
<path d="${gatePath}" fill="url(#gate)"/>
${lanesSvg}</svg>
`;

const dest =
  process.argv[2] ||
  join(dirname(fileURLToPath(import.meta.url)), '../../public/research/prefix-cache-thrashing/cover-art.svg');
writeFileSync(dest, svg);
console.log('wrote', dest, svg.length, 'bytes');
