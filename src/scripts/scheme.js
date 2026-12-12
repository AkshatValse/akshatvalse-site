/**
 * The color scheme, for the canvases. CSS follows prefers-color-scheme, or the
 * reader's own choice on <html data-scheme> (public/scheme-init.js), on its
 * own; a canvas keeps whatever it was painted with, so each live figure reads
 * its colors through here and repaints on `onScheme`.
 */
const mq = matchMedia('(prefers-color-scheme: dark)');
const root = document.documentElement;

/** True on the dark scheme, whose figures use the dusk map (see src/sim/seq.js). */
export const seqDark = () => {
  const pick = root.dataset.scheme;
  return pick === 'dark' || (pick !== 'light' && mq.matches);
};

/** The system's own scheme, whatever the reader picked. */
export const systemDark = () => mq.matches;

const fns = new Set();
let last = seqDark();
const check = () => {
  const now = seqDark();
  if (now === last) return;
  last = now;
  for (const fn of fns) fn();
};
mq.addEventListener('change', check);
document.addEventListener('schemechange', check);

/** Run `fn` when the page switches between light and dark (system or switch). */
export const onScheme = (fn) => { fns.add(fn); };
