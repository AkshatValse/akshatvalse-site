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
//   - Every loop starts and ends on the drawn pose, so a renderer that ignores animation (sharp,
//     for the social cards) draws exactly the still cover. Most excursions are small (a few
//     degrees, a per cent or two), so a cover caught mid-loop still morphs cleanly into a fresh
//     copy of itself in the page-to-page view transition.
//   - The three current projects move more (Dec. 2026): the whirl of Inside the Trap makes a full,
//     very slow turn (it is a log spiral, so every angle is a valid cover); sampler paths drift
//     round the two wells of Langevin; a wave runs along the row of cells of the PDE cover and the
//     row rests. Parts that exist only in motion (the sampler dots) are invisible in the still pose.
//   - Motion is slow: one loop takes 9 to 180 seconds.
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
  // Admission gate: the arriving surge breathes softly against the gate while the four bounded channels stay calm.
  'prefix-cache-thrashing': ({ x, y }) =>
    `.m{transform-origin:${x}px ${y}px;animation:m 14s infinite}` + breath('m', 'transform', 'scale(1)', 'scale(1.018)'),
  // The whirl turns about its eye, one full turn in three minutes.
  'inside-the-trap': ({ x, y }) =>
    `.m{transform-origin:${x}px ${y}px;animation:m 180s linear infinite}@keyframes m{to{transform:rotate(360deg)}}`,
  // The two wells breathe: each contour band swells a little, the inner ones first.
  'langevin': ({ x, y, path, T }) =>
    `.m{transform-origin:${x}px ${y}px;animation:m 12s infinite}` + breath('m', 'transform', 'scale(1)', 'scale(1.014)') +
    // Sampler paths: dots (class p, invisible at rest) run a figure-eight round both wells, each
    // followed by a short fading tail. `path` is the figure-eight, `T` the lap time in seconds.
    (path ? `.p{opacity:0}@supports (offset-path:path('M0 0')){.p{offset-path:path('${path}');offset-rotate:0deg;animation:p ${T}s linear infinite}` +
      `@keyframes p{0%{offset-distance:0%;opacity:var(--o)}100%{offset-distance:100%;opacity:var(--o)}}}` : ''),
  // The column grows a little taller from its base, and settles.
  'large-deviations': ({ x, y }) =>
    `.m{transform-origin:${x}px ${y}px;animation:m 14s infinite}` + breath('m', 'transform', 'scaleY(1)', 'scaleY(1.014)'),
  // A wave runs along the row: each cell (class m, its delay set by the generator) rises from the
  // foot, dips and settles, one after the next; then the row rests until the next pass.
  'neural-pde-stability': ({ x, y }) =>
    `.m{transform-origin:${x}px ${y}px;animation:m 9s infinite}` +
    `@keyframes m{0%,34%,100%{transform:scaleY(1)}11%{transform:scaleY(1.075);animation-timing-function:${INOUT}}23%{transform:scaleY(.975);animation-timing-function:${INOUT}}0%{animation-timing-function:${INOUT}}}`,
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
