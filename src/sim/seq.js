/**
 * cividis, sampled at 33 anchors from matplotlib's 256-entry table and
 * interpolated linearly in sRGB. Perceptually uniform in lightness and
 * designed to be readable under deuteranomaly/protanomaly, which is the
 * reason it is the light scheme's only source of color for data: color here
 * encodes a scalar field, so it has to survive being read by anyone. The
 * dark scheme uses dusk (below), also monotone in lightness.
 *
 * Max deviation from the full 256-entry table is under 1.5/255 per channel.
 */

const ANCHORS = [
  [0, 34, 78], [0, 40, 91], [0, 46, 106], [5, 51, 113], [26, 56, 111],
  [39, 62, 110], [50, 67, 109], [59, 73, 108], [67, 78, 108], [75, 84, 108],
  [83, 90, 109], [90, 95, 110], [97, 101, 111], [104, 106, 113], [111, 112, 115],
  [118, 118, 118], [125, 124, 120], [131, 129, 121], [139, 135, 120], [146, 141, 120],
  [154, 147, 118], [162, 153, 117], [170, 160, 115], [179, 166, 112], [187, 173, 109],
  [195, 179, 105], [204, 186, 100], [212, 193, 95], [221, 200, 88], [230, 208, 81],
  [239, 215, 72], [248, 223, 60], [254, 232, 56],
];

const N = ANCHORS.length - 1;

/** t in [0,1] -> [r,g,b] with components in [0,255]. */
export function cividis(t) {
  const x = t <= 0 ? 0 : t >= 1 ? 1 : t;
  const s = x * N;
  const i = Math.min(N - 1, s | 0);
  const f = s - i;
  const a = ANCHORS[i], b = ANCHORS[i + 1];
  return [
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
    a[2] + (b[2] - a[2]) * f,
  ];
}

/**
 * Dusk: the dark scheme's map, drawn from the site's own cover art rather
 * than from cividis, whose yellow end glared on black. Its stops are colours
 * of scripts/cover-art/: the Langevin cover's indigo #626f99, the Kaleido
 * violet #9180e8, a lavender (the lilac #e1c4f4 taken 30% toward that
 * violet, as the art mixes its tints) and a soft peach (the apricot #f7ca9d
 * taken 35% toward the cream #fff4d6), at 0, 0.38, 0.72 and 1, interpolated
 * in OKLab and sampled here at nine anchors. Lightness rises monotonically
 * (OKLab L 0.55 to 0.90), so it still reads as one scalar; the low end is
 * 4.2:1 on #000 and the high end 15:1, so "none" and "all" stay far apart.
 * --seq-lo, --seq-mid and --seq-hi in the dark block of global.css are its
 * ends and middle.
 */
const DUSK = [
  [98, 111, 153], [113, 117, 179], [129, 123, 204], [144, 128, 231], [164, 145, 235],
  [184, 162, 238], [205, 180, 234], [226, 198, 207], [249, 215, 176],
];

/** Dusk at t in [0,1] -> [r,g,b]. */
export function dusk(t) {
  const x = t <= 0 ? 0 : t >= 1 ? 1 : t;
  const s = x * 8, i = Math.min(7, s | 0), f = s - i, a = DUSK[i], b = DUSK[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/** Pass as `dark` to pick the dark scheme's map. */
export const DARK = true;

/** The scheme's sequential map: cividis on light, dusk on dark. */
export function seqColor(t, dark = false) {
  return dark ? dusk(t) : cividis(t);
}

/** Precomputed lookup of `n` CSS color strings, for per-particle fills. */
export function cividisTable(n = 128) {
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const [r, g, b] = cividis(i / (n - 1));
    out[i] = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
  }
  return out;
}
