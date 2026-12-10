// Slow, looping motion for the cover art, as CSS inside each SVG.
// Imported by the scripts in scripts/cover-art/; `npm run cover-art` rewrites the covers.
//
// The covers are shown as images (<img>, <picture>), and an SVG image runs its own CSS
// animations, so nothing is added to the pages: no script, no extra request, a few hundred bytes
// per cover. Each generator puts motionStyle(slug) first in its <svg> and marks the moving parts
// with the classes named here. scripts/cover-art-dark.mjs moves colours only, so the night covers
// carry the same motion.
//
// Rules:
//   - Every loop starts and ends on the drawn pose, and the excursions are small (a few degrees, a
//     per cent or two). So a cover caught mid-loop still morphs cleanly into a fresh copy of itself
//     in the page-to-page view transition, and a renderer that ignores animation (sharp, for the
//     social cards) draws exactly the still cover.
//   - Motion is slow: one loop takes 9 to 60 seconds.
//   - Everything sits inside prefers-reduced-motion: no-preference; an SVG image sees the reader's
//     setting, so under reduced motion the cover is still.

const OUT = 'cubic-bezier(.61,1,.88,1)', INOUT = 'cubic-bezier(.37,0,.63,1)', IN = 'cubic-bezier(.12,0,.39,0)';

/** A sine swing that starts at rest pose: to +a, through to -a, and back. `t` writes the transform. */
const sway = (name, t, a) =>
  `@keyframes ${name}{0%{transform:${t(0)};animation-timing-function:${OUT}}25%{transform:${t(a)};animation-timing-function:${INOUT}}` +
  `75%{transform:${t(-a)};animation-timing-function:${IN}}100%{transform:${t(0)}}}`;
/** A breath: out to `to` and back, eased at both ends. */
const breath = (name, prop, from, to) =>
  `@keyframes ${name}{0%,100%{${prop}:${from};animation-timing-function:${INOUT}}50%{${prop}:${to};animation-timing-function:${INOUT}}}`;
const rot = (d) => `rotate(${d}deg)`;

const CSS = {
  // The whirl turns a few degrees about its eye and back.
  'inside-the-trap': ({ x, y }) =>
    `.m{transform-origin:${x}px ${y}px;animation:m 60s infinite}` + sway('m', rot, 3),
  // The two wells breathe: each contour band swells a little, the inner ones first.
  'langevin': ({ x, y }) =>
    `.m{transform-origin:${x}px ${y}px;animation:m 12s infinite}` + breath('m', 'transform', 'scale(1)', 'scale(1.014)'),
  // The column grows a little taller from its base, and settles.
  'large-deviations': ({ x, y }) =>
    `.m{transform-origin:${x}px ${y}px;animation:m 14s infinite}` + breath('m', 'transform', 'scaleY(1)', 'scaleY(1.014)'),
  // The row of cells breathes as one, from the foot.
  'neural-pde-stability': ({ x, y }) =>
    `.m{transform-origin:${x}px ${y}px;animation:m 9s infinite}` + breath('m', 'transform', 'scaleY(1)', 'scaleY(1.022)'),
  // The steps above the bound dim and return.
  'online-calibration': () =>
    `.m{animation:m 10s infinite}` + breath('m', 'opacity', '1', '.72'),
  // The outer and inner rings drift along their laps, opposite ways; the stalled ring does not move.
  'agent-reliability': ({ x, y }) =>
    `.m,.n{transform-origin:${x}px ${y}px}.m{animation:m 52s infinite}.n{animation:n 38s infinite}` +
    sway('m', rot, 4) + sway('n', rot, -6),
};

/** The <style> element for a cover; `o` is the point its motion turns or grows about. */
export const motionStyle = (slug, o = {}) =>
  `<style>@media (prefers-reduced-motion:no-preference){${CSS[slug](o)}}</style>`;
