// Night editions of the cover art: public/research/<slug>/cover-art-dark.svg.
// Run from the site root:  node scripts/cover-art-dark.mjs
// `npm run cover-art` runs it last, after the scripts in scripts/cover-art/ have written the
// light covers it reads.
//
// The light covers are pastel prints on a pale ground. The dark page is true black, so the night
// edition is the same drawing, shape for shape, lit the other way round: the field falls to
// night and the figure is the light. Every colour is moved in OKLab (lightness L, chroma C,
// hue h) according to the role it plays in its cover:
//
//   ground - the pale field. Its lightness is turned over, L' = lo + span * (1 - L)^gamma (capped), so
//            the palest bands end nearest black and the deeper ones keep a low glow.
//   sink   - a plane that is already dark, or that must stay under the figure: L' = L * k.
//   motif  - the figure (the whirl, the figure-eight, the column, the bars, the stairs, the
//            arcs). It keeps its own colour and lightness, times `k` when it has to lift.
//
// Three rules keep the six covers one family on black, the family of the figures' dusk map
// (src/sim/seq.js: indigo, violet, lavender, orchid):
//
//   1. Night hues. A deep orange is brown and a deep pink is maroon, and both look like mud on
//      a black page. So field colours on the warm side (pink through peach to cream) are turned
//      onto the arc from plum to indigo, in the same order: pink becomes plum, peach violet,
//      cream indigo. Lilac, violet and blue are already night hues and stay.
//   2. No dead gray. A neutral field colour takes a faint indigo tint.
//   3. No yellow. A figure colour between apricot and cream is turned toward peach, so the
//      lightest warm tones glow pink-white and never yellow.
//
// Last, a soft vignette is laid over the whole cover, so its edges fall away into the page's
// black and the figure stands in its own light.
//
// A cover assigns roles by lightness (colours above `pivot` are `above`, below it `below`,
// blended over +-0.06 so ramps stay smooth), or by the id of the gradient a colour sits in
// (`ids`, with `rest` for everything else). `neutral` gives near-gray colours a role of their own.
//
// Node built-ins only, no randomness: the output is byte-identical run to run.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../public/research');

const GROUND = { lo: 0.085, span: 1.5, gamma: 1.2, max: 0.4 };
/** Field chroma is lifted a little so the deep colours read rich, and capped so none turns neon. */
const FIELD_CHROMA = 1.15, FIELD_CHROMA_MAX = 0.12;
/** The tint of a neutral field colour: indigo, hue 278 degrees. */
const TINT = { h: 278, C: 0.032 };
/** The vignette: clear to `r0` of the half-diagonal, then to `a` black at the corners. */
const VIGNETTE = { r0: 0.55, a: 0.5 };

const ground = { role: 'ground' }, motif = { role: 'motif' };
const sink = (k) => ({ role: 'sink', k });

/** Per cover: how roles are assigned (see the header). */
export const DARK_ART = {
  // Admission gate: the navy-plum field sinks to deep night; the coral-peach surge, cream gate and four channels stay lit.
  'prefix-cache-thrashing': { ids: { ground: sink(0.45), glow: sink(0.55) }, rest: { role: 'motif', k: 1.0 } },
  // Whirl: the peach, pink and lilac arms go to night; the violet and blue chambers keep their light.
  'inside-the-trap':      { pivot: 0.8, above: ground, below: motif },
  // Two wells: the bands step up out of black toward the figure-eight, which lifts to a lit violet.
  'langevin':             { pivot: 0.6, above: ground, below: { role: 'motif', k: 1.5 } },
  // Cubes: the white field sinks to indigo slate, the blue column stands lit.
  'large-deviations':     { neutral: { maxC: 0.03, ...sink(0.3) }, pivot: 0.99, above: ground, below: motif },
  // Bars: the purple sky sinks, the peach bars keep their light.
  'neural-pde-stability': { pivot: 0.6, above: motif, below: sink(0.55) },
  // Stairs: wall and steps sink, the blue steps above the line and the line keep their light.
  'online-calibration':   { ids: { ground: sink(0.5), stair: sink(0.52) }, rest: { role: 'motif', k: 0.94 } },
  // Arcs: the pink-to-violet field and the halo go to night, the arcs keep their light.
  'agent-reliability':    { neutral: { maxC: 0.02, role: 'ground' }, ids: { bg: ground, halo: ground }, rest: motif },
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
const RAD = Math.PI / 180;
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/** A hue in degrees, unwrapped so the warm side (pink 340 to cream 110) is one interval, -20 to 110. */
const warm = (deg) => { const d = deg > 250 ? deg - 360 : deg; return d >= -20 && d <= 110 ? d : null; };

/** One colour in one role, as OKLab [L, a, b] (see the header for the rules). */
function inRole([L, a, b], r) {
  let C = Math.hypot(a, b), deg = (Math.atan2(b, a) / RAD + 360) % 360;
  const w = warm(deg);
  if (r.role === 'motif') {
    // Rule 3: apricot to cream (40 to 110 degrees) folds onto peach (35 to 58).
    if (w !== null && w > 40) deg = 35 + (w - 40) * 0.33;
    return [Math.min(0.985, L * (r.k ?? 1)), C * Math.cos(deg * RAD), C * Math.sin(deg * RAD)];
  }
  const L2 = r.role === 'ground' ? Math.min(GROUND.max, GROUND.lo + GROUND.span * (1 - L) ** GROUND.gamma) : L * r.k;
  if (C < 0.025) { deg = TINT.h; C = TINT.C; }           // rule 2
  else {
    if (w !== null) deg = 325 - 0.42 * (w + 20);         // rule 1: pink 325 (plum) ... cream 270 (indigo)
    C = Math.min(FIELD_CHROMA_MAX, C * FIELD_CHROMA);
  }
  return [L2, C * Math.cos(deg * RAD), C * Math.sin(deg * RAD)];
}

/** One colour in the given role, or by the cover's pivot; pulled back into sRGB by giving up chroma. */
export function darkColour(hex, o, role) {
  const lab = toLab(hex);
  let out;
  if (o.neutral && Math.hypot(lab[1], lab[2]) < o.neutral.maxC) role = o.neutral;
  if (role) out = inRole(lab, role);
  else {
    const w = smooth(o.pivot - 0.06, o.pivot + 0.06, lab[0]);
    const lo = inRole(lab, o.below), hi = inRole(lab, o.above);
    out = lo.map((v, i) => (1 - w) * v + w * hi[i]);
  }
  let rgb = toRgb(out);
  while (!inGamut(rgb) && Math.hypot(out[1], out[2]) > 1e-4) { out = [out[0], out[1] * 0.97, out[2] * 0.97]; rgb = toRgb(out); }
  return toHex(rgb);
}

/** The vignette, drawn last over the cover's own viewBox. */
function vignette(svg) {
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  const r = Math.hypot(w, h) / 2;
  const stops = [0, 0.25, 0.5, 0.75, 1]
    .map((t) => `<stop offset="${(VIGNETTE.r0 + (1 - VIGNETTE.r0) * t).toFixed(3)}" stop-color="#0b0b0d" stop-opacity="${(VIGNETTE.a * t * t).toFixed(3)}"/>`)
    .join('');
  return svg.replace(/<\/svg>\s*$/,
    `<defs><radialGradient id="night" gradientUnits="userSpaceOnUse" cx="${w / 2}" cy="${h / 2}" r="${r.toFixed(1)}">` +
    `<stop offset="0" stop-color="#0b0b0d" stop-opacity="0"/>${stops}</radialGradient></defs>` +
    `<rect width="${w}" height="${h}" fill="url(#night)"/>\n</svg>\n`);
}

/** Every 6-digit hex colour in the SVG (fills, strokes, stops), moved; geometry untouched. */
export function darkSVG(svg, o) {
  const swap = (text, role) => text.replace(/#[0-9a-fA-F]{6}\b/g, (h) => darkColour(h.toLowerCase(), o, role));
  if (!o.ids) return vignette(swap(svg));
  // Gradients named in `ids` take their role; every other colour takes `rest`.
  const re = /<(linear|radial)Gradient id="([^"]+)"[\s\S]*?<\/\1Gradient>/g;
  let out = '', at = 0;
  for (const m of svg.matchAll(re)) {
    out += swap(svg.slice(at, m.index), o.rest);
    out += swap(m[0], o.ids[m[2]] ?? o.rest);
    at = m.index + m[0].length;
  }
  return vignette(out + swap(svg.slice(at), o.rest));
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
