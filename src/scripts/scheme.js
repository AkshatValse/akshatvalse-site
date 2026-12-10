/**
 * The color scheme, for the canvases. CSS follows prefers-color-scheme on its
 * own; a canvas keeps whatever it was painted with, so each live figure reads
 * its colors through here and repaints on `onScheme`.
 */
const mq = matchMedia('(prefers-color-scheme: dark)');

/** True on the dark scheme, whose figures use the dusk map (see src/sim/seq.js). */
export const seqDark = () => mq.matches;

/** Run `fn` when the reader's system switches between light and dark. */
export const onScheme = (fn) => mq.addEventListener('change', fn);
