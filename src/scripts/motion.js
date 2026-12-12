/**
 * Small motions that need a script (global.css, section 9, holds the CSS).
 * Everything here is an enhancement: the markup is complete without it, and
 * each part does nothing under prefers-reduced-motion. Bundled by Astro, so
 * the site's Content-Security-Policy holds. Nothing here is recorded anywhere.
 */
import { seqDark, onScheme } from './scheme.js';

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

// 1b. Listing rows (the project index, finished work, the publication list)
//     rise in as they arrive, each a beat after the one before it in its list.
revealOnView(document.querySelectorAll('.idx-row, .other li, .paper-row'), 0.15, (el) => {
  el.style.setProperty('--rv-i', String(Math.min([...el.parentElement.children].indexOf(el), 5)));
});

// 2. Equations draw in. KaTeX (rendered at build time) breaks a display
//    equation into .base boxes at its relations and binary operators: those are
//    the terms, and each takes its place in turn. The MathML copy that screen
//    readers use is untouched.
revealOnView(document.querySelectorAll('.container.blog .katex-display'), 0.6, (eq) => {
  const terms = eq.querySelectorAll('.katex-html > .base, .katex-html > .tag');
  terms.forEach((t, i) => t.style.setProperty('--i', String(Math.min(i, 14))));
});

// 5. The reading rail (paper pages): a thin line at the right edge that fills
//    as the page is read, with one tick per section (the same headings as
//    Clarity's contents box); the current one is marked and each scrolls to its
//    section. Below 1200px it is only a bar along the top (global.css, 9.3).
//    The line is measured against a reference that moves from the top of the
//    screen to the bottom as the page scrolls, so it is empty at the start,
//    full at the end, and passes each tick as its heading passes the line.
function readingRail() {
  const heads = [...document.querySelectorAll('.container.blog.main :is(h1, h2.section-heading)')];
  if (heads.length < 2) return;
  const rail = document.createElement('nav');
  rail.className = 'read-rail';
  rail.setAttribute('aria-label', 'Sections of this page');
  const fill = document.createElement('span');
  fill.className = 'read-rail-fill';
  rail.append(fill);
  const ticks = heads.map((h) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'read-rail-tick';
    const label = document.createElement('span');
    label.textContent = h.textContent.trim();
    b.append(label);
    b.addEventListener('click', () => h.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' }));
    rail.append(b);
    return b;
  });
  document.body.append(rail);

  let start = 0, span = 1, tops = [], raf = 0, current = -1;
  const docTop = (el) => el.getBoundingClientRect().top + scrollY;
  const update = () => {
    raf = 0;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const ref = scrollY + innerHeight * Math.min(1, scrollY / max);
    rail.style.setProperty('--p', Math.min(1, Math.max(0, (ref - start) / span)).toFixed(4));
    rail.toggleAttribute('data-on', scrollY > start - innerHeight * 0.75);
    let now = -1;
    for (let i = 0; i < tops.length; i++) if (tops[i] <= ref + 2) now = i;
    if (now === current) return;
    current = now;
    ticks.forEach((t, i) => { if (i === now) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
  };
  const measure = () => {
    tops = heads.map(docTop);
    start = tops[0];
    span = Math.max(1, document.documentElement.scrollHeight - start);
    ticks.forEach((t, i) => t.style.setProperty('--at', ((tops[i] - start) / span).toFixed(4)));
    update();
  };
  const onScroll = () => { raf ||= requestAnimationFrame(update); };
  addEventListener('scroll', onScroll, { passive: true });
  // The page's height changes as images load and figures start: measure again.
  new ResizeObserver(() => { raf ||= requestAnimationFrame(measure); }).observe(document.body);
  measure();
}
readingRail();

// 7. Scheme switch. The system going light or dark changes every colour at
//    once (and the canvases repaint, through scheme.js). The change event runs
//    before the first frame in the new scheme is painted, so a veil in the old
//    page colour is laid over that frame and faded out: the new scheme
//    dissolves in instead of jumping.
onScheme(() => {
  if (reduced.matches || document.hidden) return;
  for (const old of document.querySelectorAll('.scheme-veil')) old.remove();
  const veil = document.createElement('div');
  veil.className = 'scheme-veil';
  veil.setAttribute('aria-hidden', 'true');
  veil.setAttribute('data-from', seqDark() ? 'light' : 'dark');
  veil.addEventListener('animationend', () => veil.remove());
  setTimeout(() => veil.remove(), 1200);
  document.body.append(veil);
});

// 8. Copy feedback. Clarity's copy button (main.js) swaps in a check icon and
//    the word "Copied" for two seconds. Here the check is a stroke that draws
//    itself (global.css, 9.5), and the result is announced to screen readers.
//    The button and its click are Clarity's own, untouched.
const copyButtons = document.querySelectorAll('.code-copy-btn');
if (copyButtons.length) {
  const status = document.createElement('span');
  status.className = 'visually-hidden';
  status.setAttribute('role', 'status');
  document.body.append(status);
  const NS = 'http://www.w3.org/2000/svg';
  for (const btn of copyButtons) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'copy-check');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', 'M3 8.6l3.3 3.3L13 4.7');
    path.setAttribute('pathLength', '1');
    svg.append(path);
    btn.insertBefore(svg, btn.firstChild);
    if (!btn.getAttribute('aria-label')) btn.setAttribute('aria-label', 'Copy');
    new MutationObserver(() => {
      status.textContent = btn.classList.contains('copied') ? 'Copied to the clipboard' : '';
    }).observe(btn, { attributes: true, attributeFilter: ['class'] });
  }
}
