/**
 * The color scheme, for the canvases. CSS follows prefers-color-scheme on its
 * own; a canvas keeps whatever it was painted with, so each live figure reads
 * its colors through here and repaints on `onScheme`.
 */
import { DARK_FLOOR } from '../sim/cividis.js';

const mq = matchMedia('(prefers-color-scheme: dark)');

/** Lower end of the cividis range for the current scheme (see cividis.js). */
export const seqFloor = () => (mq.matches ? DARK_FLOOR : 0);

/** Run `fn` when the reader's system switches between light and dark. */
export const onScheme = (fn) => mq.addEventListener('change', fn);
