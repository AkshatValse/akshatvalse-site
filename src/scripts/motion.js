/**
 * Small motions that need a script (global.css, section 9, holds the CSS).
 * Everything here is an enhancement: the markup is complete without it, and
 * each part does nothing under prefers-reduced-motion. Bundled by Astro, so
 * the site's Content-Security-Policy holds. Nothing here is recorded anywhere.
 */
import { seqDark, onScheme } from './scheme.js';
import { afterReveal } from './after-reveal.js';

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

// Everything below that arms, measures or builds runs once the page is on
// screen and the transition into it has finished (src/scripts/after-reveal.js).
// Reading positions at load forced a layout of the whole page before its first
// frame. Only what is still below the screen then is armed, so nothing seen blinks.
afterReveal(() => {
  // 1. Figures wake: a widget's plot fades in as it arrives (the canvases of the
  //    live figures fade in from CSS alone, when their script un-hides them).
  revealOnView(document.querySelectorAll('.widget-plot'), 0.25);

  // 1b. Listing rows (the project index, finished work, the publication list)
  //     rise in as they arrive, each a beat after the one before it in its list.
  revealOnView(document.querySelectorAll('.idx-row, .other li, .paper-row'), 0.15, (el) => {
    el.style.setProperty('--rv-i', String(Math.min([...el.parentElement.children].indexOf(el), 5)));
  });

  // 1c. Charts draw in (ForestPlot.astro): each row's interval line grows from
  //     the reference line, then its dot and value appear, a row at a time.
  revealOnView(document.querySelectorAll('svg.forest'), 0.3);

  // 1d. Section rules draw across: the line over a listing (project index,
  //     finished work, publications) is uncovered from left to right.
  revealOnView(document.querySelectorAll('.listing > :is(.idx, .other, .paper-list)'), 0.1);

  // 1e. Headline numbers count up: in a project's headline result on the index,
  //     each whole number (2+ digits, or a standalone count) counts from zero
  //     once, as its row arrives. Screen readers get the real sentence from a
  //     visually hidden copy (the counting copy is aria-hidden); the digits sit
  //     in fixed-width spans, so the line never reflows; the last frame restores
  //     the exact text. Years (19xx, 20xx) are left as they are.
  for (const res of document.querySelectorAll('.idx-row .idx-result')) {
    const row = res.closest('.idx-row');
    if (reduced.matches || !row.hasAttribute('data-rv')) continue;
    const text = res.textContent;
    // A whole number not touching a decimal point or another digit (0.62386 is left alone).
    const re = /(?<![\d.,])\d+(?:,\d{3})*(?![\d]|[.,]\d)/g;
    const isYear = (s) => /^(?:19|20)\d\d$/.test(s);
    if (![...text.matchAll(re)].some((m) => !isYear(m[0]))) continue;
    const frag = document.createDocumentFragment();
    const nums = [];
    let at = 0;
    for (const m of text.matchAll(re)) {
      if (isYear(m[0])) continue;
      frag.append(text.slice(at, m.index));
      const span = document.createElement('span');
      span.className = 'idx-count';
      span.style.width = `${m[0].length}ch`;
      span.textContent = '0';
      frag.append(span);
      nums.push({ span, to: Number(m[0].replace(/,/g, '')), final: m[0] });
      at = m.index + m[0].length;
    }
    frag.append(text.slice(at));
    const said = document.createElement('span');
    said.className = 'visually-hidden';
    said.textContent = text;
    const shown = document.createElement('span');
    shown.setAttribute('aria-hidden', 'true');
    shown.append(frag);
    res.replaceChildren(said, shown);
    // Printed before the row was seen: print the real numbers.
    const done = () => { for (const n of nums) n.span.textContent = n.final; };
    addEventListener('beforeprint', done);
    new MutationObserver((_, mo) => {
      if (row.getAttribute('data-rv') !== 'in') return;
      mo.disconnect();
      removeEventListener('beforeprint', done);
      const t0 = performance.now();
      const step = (now) => {
        const u = Math.min(1, (now - t0) / 700), k = 1 - (1 - u) ** 3;
        for (const n of nums) n.span.textContent = u < 1 ? Math.round(n.to * k).toLocaleString('en-US') : n.final;
        if (u < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }).observe(row, { attributes: true, attributeFilter: ['data-rv'] });
  }

  // 1f. The diffusivity poster settles (DiffusivityFigure.astro, global.css 9.11):
  //     the estimate is drawn from left to right, then its standard-error band
  //     narrows onto the reference line. Only the build-time poster moves; the
  //     live canvas (diffusivity.client.js) is untouched and, when it runs,
  //     replaces the poster as before.
  revealOnView(document.querySelectorAll('.diffusivity .poster-svg > svg'), 0.3, (svg) => {
    svg.querySelector('path.tr')?.setAttribute('pathLength', '1');
  });

  // 1g. Schematics draw in (neural-pde-stability, global.css 9.12): each
  //     diagram is uncovered from left to right, as its arrows read.
  // The wipe clips the svg itself, and a fully clipped element never counts as in view, so each
  // schematic is watched through its parent and marked when that arrives.
  if (!reduced.matches && typeof IntersectionObserver === 'function') {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) {
        for (const svg of e.target.querySelectorAll(':scope > svg.diagram.npde[data-rv]')) svg.setAttribute('data-rv', 'in');
        io.unobserve(e.target);
      }
    }, { threshold: 0.2, rootMargin: '0px 0px -6% 0px' });
    for (const svg of document.querySelectorAll('svg.diagram.npde')) {
      if (!svg.parentElement || svg.getBoundingClientRect().top <= innerHeight) continue;
      svg.setAttribute('data-rv', '');
      io.observe(svg.parentElement);
    }
  }

  // 1h. Captions follow (project pages, global.css 9.13): a figure's caption
  //     fades in a beat after the figure itself comes into view, so the eye lands
  //     on the plot first. The figure is the element just before the caption
  //     (or, for a <figcaption>, the frame before it). Captions whose figure is
  //     on screen at load are left alone.
  function captionsFollow() {
    if (reduced.matches || typeof IntersectionObserver !== 'function') return;
    if (!/^\/research\/[^/]+/.test(location.pathname)) return;
    const caps = new Map();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        if (e.intersectionRatio < 0.2 && e.intersectionRect.height < innerHeight * 0.2) continue;
        // A caption that reaches the screen itself is shown too: its figure may have been jumped past, or be clipped by its own reveal.
        if (e.target.hasAttribute('data-cap')) e.target.setAttribute('data-cap', 'in');
        for (const c of caps.get(e.target) || []) c.setAttribute('data-cap', 'in');
        io.unobserve(e.target);
      }
    }, { threshold: [0, 0.1, 0.2], rootMargin: '0px 0px -6% 0px' });
    for (const cap of document.querySelectorAll('main .caption:not(.inline), main figcaption, .container.blog .caption:not(.inline), .container.blog figcaption')) {
      if (cap.hasAttribute('data-cap')) continue;
      const fig = cap.previousElementSibling;
      if (!fig || fig.matches('p, .caption, figcaption')) continue;
      if (fig.getBoundingClientRect().top <= innerHeight) continue;
      cap.setAttribute('data-cap', '');
      io.observe(cap);
      if (!caps.has(fig)) { caps.set(fig, []); io.observe(fig); }
      caps.get(fig).push(cap);
    }
  }
  captionsFollow();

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
    // The page's height changes as images load, figures start and sections far
    // down are drawn for the first time: measure again once it has settled.
    let settle = 0;
    new ResizeObserver(() => { clearTimeout(settle); settle = setTimeout(() => { raf ||= requestAnimationFrame(measure); }, 150); }).observe(document.body);
    measure();
  }
  readingRail();
});

// 7. Scheme switch. The system going light or dark changes every colour at
//    once (and the canvases repaint, through scheme.js). The change event runs
//    before the first frame in the new scheme is painted, so a veil in the old
//    page colour is laid over that frame and faded out: the new scheme
//    dissolves in instead of jumping. A click on the switch reveals the new
//    scheme as a circle instead (scheme-toggle.js, <html data-ripple>): no veil.
onScheme(() => {
  if (reduced.matches || document.hidden || document.documentElement.hasAttribute('data-ripple')) return;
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

// 9. Cover parallax (project pages): the cover art leans a few pixels toward
//    the pointer and the blurred glow behind it leans the other way, so the
//    cover sits a little above the page. Mouse only; never under reduced motion.
const band = document.querySelector('div.container.blog#first-content');
const coverArt = band?.querySelector('.blog-cover');
if (band && coverArt && !reduced.matches && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  let frame = 0, x = 0, y = 0;
  const put = () => {
    frame = 0;
    coverArt.style.setProperty('--par-x', x.toFixed(3));
    coverArt.style.setProperty('--par-y', y.toFixed(3));
  };
  band.addEventListener('pointermove', (e) => {
    const r = coverArt.getBoundingClientRect();
    x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2)));
    y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (innerHeight / 2)));
    if (!frame) frame = requestAnimationFrame(put);
  });
  band.addEventListener('pointerleave', () => { x = 0; y = 0; if (!frame) frame = requestAnimationFrame(put); });
}
