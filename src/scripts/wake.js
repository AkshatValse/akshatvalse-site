/**
 * A live figure waking: when its canvas takes over from the build-time poster,
 * the poster fades out under it (global.css, section 9, fades the canvas in)
 * and is removed once the fade is done. Under reduced motion the figures never
 * start, so this is never reached; it still swaps at once if it is.
 */
const FADE_MS = 600;

export function retirePoster(root, poster) {
  if (!poster) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { poster.style.display = 'none'; return; }
  poster.setAttribute('data-retiring', '');
  setTimeout(() => {
    poster.removeAttribute('data-retiring');
    // A figure that failed meanwhile has hidden its canvases and wants its poster back.
    if (root.querySelector('canvas:not([hidden])')) poster.style.display = 'none';
  }, FADE_MS);
}
