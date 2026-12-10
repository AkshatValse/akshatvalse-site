/**
 * Small motions that need a script (global.css, section 9, holds the CSS).
 * Everything here is an enhancement: the markup is complete without it, and
 * each part does nothing under prefers-reduced-motion. Bundled by Astro, so
 * the site's Content-Security-Policy holds. Nothing here is recorded anywhere.
 */
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Arm what starts below the screen (data-rv) and mark it in (data-rv="in")
 * the first time it scrolls into view. What is on screen at load is left
 * alone, so nothing visible ever blinks out.
 */
function revealOnView(els, threshold, prepare) {
  if (reduced.matches || typeof IntersectionObserver !== 'function') return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.setAttribute('data-rv', 'in'); io.unobserve(e.target); }
  }, { threshold, rootMargin: '0px 0px -6% 0px' });
  for (const el of els) {
    if (el.getBoundingClientRect().top <= innerHeight) continue;
    prepare?.(el);
    el.setAttribute('data-rv', '');
    io.observe(el);
  }
}

// 1. Figures wake: a widget's plot fades in as it arrives (the canvases of the
//    live figures fade in from CSS alone, when their script un-hides them).
revealOnView(document.querySelectorAll('.widget-plot'), 0.25);

// 2. Equations draw in. KaTeX (rendered at build time) breaks a display
//    equation into .base boxes at its relations and binary operators: those are
//    the terms, and each takes its place in turn. The MathML copy that screen
//    readers use is untouched.
revealOnView(document.querySelectorAll('.container.blog .katex-display'), 0.6, (eq) => {
  const terms = eq.querySelectorAll('.katex-html > .base, .katex-html > .tag');
  terms.forEach((t, i) => t.style.setProperty('--i', String(Math.min(i, 14))));
});
