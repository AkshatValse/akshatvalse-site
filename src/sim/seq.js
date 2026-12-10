/**
 * The sequential colour maps of the live figures. Colour here encodes one
 * scalar (a hit fraction, an energy, a relative error), so both maps rise
 * monotonically in lightness and can be read without the hue.
 *
 * Both are made of the site's own colours, the ones in scripts/cover-art/ and
 * src/data/themes.ts, interpolated in OKLab and sampled at the anchors below.
 * Neither has a yellow, amber or peach end: the cividis map they replace ran
 * to yellow, and the first dusk ran to a peach that read as yellow on black.
 *
 *   iris (light)  navy #0f2540 at 0, the Kaleido violet #9180e8 at 0.6 and an
 *                 orchid lilac #dcb4ea at 1 (the lilac #e1c4f4, a step deeper
 *                 so it holds on the pale figure ground). OKLab L 0.26 to 0.82.
 *   dusk (dark)   the Langevin cover's indigo #626f99 at 0, the same violet at
 *                 0.42, a lavender #c4a8f0 at 0.75 and a pale orchid pink
 *                 #f3d0e6 at 1. OKLab L 0.55 to 0.89; the low end is 4.2:1 on
 *                 #000 and the high end 15:1.
 *
 * --seq-lo, --seq-mid and --seq-hi in global.css are each map's ends and
 * middle, for legends.
 */

const IRIS = [
  [15, 37, 64], [28, 46, 80], [41, 55, 96], [54, 64, 112], [67, 73, 129], [81, 83, 147],
  [94, 92, 165], [108, 102, 183], [122, 112, 202], [136, 122, 221], [149, 131, 232],
  [161, 140, 233], [172, 148, 234], [184, 156, 234], [196, 164, 234], [208, 172, 234],
  [220, 180, 234],
];

const DUSK = [
  [98, 111, 153], [112, 116, 176], [126, 122, 200], [140, 126, 223], [157, 138, 234],
  [176, 153, 237], [196, 168, 240], [219, 188, 236], [243, 208, 230],
];

function sample(anchors, t) {
  const n = anchors.length - 1;
  const x = t <= 0 ? 0 : t >= 1 ? 1 : t;
  const s = x * n, i = Math.min(n - 1, s | 0), f = s - i, a = anchors[i], b = anchors[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/** Iris, the light scheme's map: t in [0,1] -> [r,g,b] with components in [0,255]. */
export const iris = (t) => sample(IRIS, t);

/** Dusk, the dark scheme's map: t in [0,1] -> [r,g,b]. */
export const dusk = (t) => sample(DUSK, t);

/** Pass as `dark` to pick the dark scheme's map. */
export const DARK = true;

/** The scheme's sequential map: iris on light, dusk on dark. */
export function seqColor(t, dark = false) {
  return dark ? dusk(t) : iris(t);
}
