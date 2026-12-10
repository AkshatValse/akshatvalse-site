// Dark variants of the cover art: public/research/<slug>/cover-art-dark.svg.
// Run from the site root:  node scripts/cover-art-dark.mjs
// `npm run cover-art` runs it last, after the scripts in scripts/cover-art/ have written the
// light covers it reads.
//
// Each light cover is pastel on a pale ground. On the black page that glares, and dimming it
// with a CSS filter only makes it muddy. This script redraws the same SVG, shape for shape, with
// every colour moved in OKLab (perceptual lightness L and chroma C; the hue is kept). Each colour
// plays one of three roles:
//
//   ground - a pale colour that makes up the field: its lightness is turned over,
//            L' = lo + span * (1 - L)^gamma, so it becomes a deep, near-black version of its
//            own hue (lilac to plum, sky to navy). Deep orange reads as brown, so warm grounds
//            also turn part of the way toward wine: peach becomes plum-wine, not mud.
//   sink   - a ground that is already dark, or a plane that must stay below the motif:
//            L' = L * k.
//   motif  - the figure itself (the whirl's violet and blue arms, the purple figure-eight, the
//            blue column and stairs, the arcs, the peach bars): its lightness is kept, so it
//            glows out of the dark ground.
//
// A cover may first give near-gray colours (chroma under `neutral.maxC`) a role of their own,
// so gray cubes and white strokes sink while the coloured motif keeps its light. Otherwise it
// assigns roles either by lightness (colours above `pivot` are ground, below it motif,
// blended over +-0.06 so ramps stay smooth) or by the id of the gradient a colour sits in.
// Chroma is lifted a little everywhere, so the deep colours read rich rather than gray.
//
// Node built-ins only, no randomness: the output is byte-identical run to run.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../public/research');

const GROUND = { lo: 0.1, span: 0.9, gamma: 1.1 };

/** Per cover: how roles are assigned (see the header), and the chroma lift. */
export const DARK_ART = {
  'inside-the-trap':      { pivot: 0.78, chroma: 1.2 },
  'langevin':             { pivot: 0.7, below: { role: 'motif', k: 1.22 }, chroma: 1.2 },
  'large-deviations':     { neutral: { maxC: 0.03, role: 'sink', k: 0.4 }, pivot: 0.99, chroma: 1.15 },
  'neural-pde-stability': { pivot: 0.6, below: { role: 'sink', k: 0.5 }, above: { role: 'motif' }, chroma: 1.15 },
  'online-calibration':   { ids: { ground: { role: 'sink', k: 0.45 }, stair: { role: 'sink', k: 0.36 } }, rest: { role: 'motif', k: 0.92 }, chroma: 1.2 },
  'agent-reliability':    { neutral: { maxC: 0.02, role: 'ground' }, ids: { bg: { role: 'ground' }, halo: { role: 'ground' } }, rest: { role: 'motif' }, chroma: 1.15 },
};

// ---- sRGB <-> OKLab (Bjorn Ottosson) ----
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function toLab(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function toRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
const inGamut = (rgb) => rgb.every((c) => c >= -1e-4 && c <= 1 + 1e-4);
const toHex = (rgb) => '#' + rgb.map((c) => Math.round(255 * Math.min(1, Math.max(0, gam(c)))).toString(16).padStart(2, '0')).join('');

const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const lightness = (L, r) =>
  r.role === 'ground' ? GROUND.lo + GROUND.span * (1 - L) ** GROUND.gamma : r.role === 'sink' ? L * r.k : L * (r.k ?? 1);

/** One colour in the given role (or by the cover's pivot); chroma is lifted, then pulled back into sRGB. */
export function darkColour(hex, o, role) {
  const [L, a, b] = toLab(hex);
  const C = Math.hypot(a, b), h = Math.atan2(b, a);
  let L2, h2 = h;
  if (o.neutral && C < o.neutral.maxC) role = o.neutral;
  if (role) L2 = lightness(L, role);
  else {
    const w = smooth(o.pivot - 0.06, o.pivot + 0.06, L);
    L2 = (1 - w) * lightness(L, o.below ?? { role: 'motif' }) + w * lightness(L, o.above ?? { role: 'ground' });
  }
  // Warm hues (orange to yellow, 20-110 degrees) that end up deep turn toward wine (-5 degrees),
  // and deep colours carry a little less chroma, so the ground stays quiet.
  const deg = (h * 180) / Math.PI, deep = smooth(0.45, 0.25, L2);
  if (deg > 20 && deg < 110) h2 = h - deep * 0.7 * (((deg + 5) * Math.PI) / 180);
  let C2 = C * o.chroma * (1 - 0.25 * deep), rgb = toRgb([L2, C2 * Math.cos(h2), C2 * Math.sin(h2)]);
  while (!inGamut(rgb) && C2 > 1e-4) { C2 *= 0.97; rgb = toRgb([L2, C2 * Math.cos(h2), C2 * Math.sin(h2)]); }
  return toHex(rgb);
}

/** Every 6-digit hex colour in the SVG (fills, strokes, stops), moved; geometry untouched. */
export function darkSVG(svg, o) {
  const swap = (text, role) => text.replace(/#[0-9a-fA-F]{6}\b/g, (h) => darkColour(h.toLowerCase(), o, role));
  if (!o.ids) return swap(svg);
  // Gradients named in `ids` take their role; every other colour takes `rest`.
  const re = /<(linear|radial)Gradient id="([^"]+)"[\s\S]*?<\/\1Gradient>/g;
  let out = '', at = 0;
  for (const m of svg.matchAll(re)) {
    out += swap(svg.slice(at, m.index), o.rest);
    out += swap(m[0], o.ids[m[2]] ?? o.rest);
    at = m.index + m[0].length;
  }
  return out + swap(svg.slice(at), o.rest);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const [slug, o] of Object.entries(DARK_ART)) {
    const src = join(ROOT, slug, 'cover-art.svg');
    const dest = join(ROOT, slug, 'cover-art-dark.svg');
    const out = darkSVG(readFileSync(src, 'utf8'), o);
    writeFileSync(dest, out);
    console.log('wrote', dest, out.length, 'bytes');
  }
}
