/**
 * Start-up work that can wait: run it once the page is on screen and any
 * page-to-page transition into it (global.css, section 6) has finished.
 *
 * A widget that computes, writes into the page or measures it as the page
 * loads makes the first frame late (the old page stays frozen meanwhile) or
 * drops frames from the artwork morph. Work that only matters once the reader
 * reaches it goes through here instead:
 *
 *   import { afterReveal } from '../scripts/after-reveal.js';
 *   afterReveal(() => { ...set up... });
 *
 * - A page that is being prerendered (speculation rules in Base.astro) runs
 *   the work at once, before anyone sees it, so it is done when the page opens.
 * - Where the browser announces the reveal (pagereveal) and a view transition
 *   runs, the work waits for the transition to finish, then one more frame.
 * - Otherwise it waits for the first frame. A one-second ceiling means nothing
 *   waits for long if an event never comes.
 */
let ready;

function whenRevealed() {
  return new Promise((resolve) => {
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      // After the next frame is drawn, in a task of its own.
      requestAnimationFrame(() => setTimeout(resolve, 0));
    };
    const settle = (anims) => Promise.all(anims.map((a) => a.finished)).then(go, go);
    const vtAnims = () => (typeof document.getAnimations === 'function' ? document.getAnimations() : [])
      .filter((a) => String(a.effect?.pseudoElement ?? '').startsWith('::view-transition'));

    if (document.prerendering) { setTimeout(resolve, 0); return; }
    setTimeout(go, 1000);
    if (!('onpagereveal' in window)) { go(); return; }
    // The page may already be on screen (a script that ran late): look for a transition in flight.
    if (performance.getEntriesByType?.('paint').length) {
      const anims = vtAnims();
      if (anims.length) settle(anims); else go();
      return;
    }
    addEventListener('pagereveal', (e) => {
      if (e.viewTransition) e.viewTransition.finished.then(go, go); else go();
    }, { once: true });
  });
}

/** Run `fn` (if given) once the page is revealed; returns a promise for that moment. */
export function afterReveal(fn) {
  ready ??= whenRevealed();
  return fn ? ready.then(fn) : ready;
}
