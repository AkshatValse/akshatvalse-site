/**
 * Numbers counted in once (TrapNumbers.astro, KeyNumbers.astro).
 *
 * The markup carries the final values, so the strip is complete without this
 * script. When a strip ([data-numbers]) is still below the screen as the page
 * loads and motion is allowed, it is armed: each [data-count] starts at zero
 * and counts up to its value the first time the strip scrolls into view, and
 * data-armed / data-in let the strip's own CSS draw alongside (the sparkline
 * on Inside the Trap). data-decimals keeps that many decimals while counting;
 * the last frame puts back the markup's own text, to the character.
 */
const DURATION = 1100;

function arm(box) {
  const nums = [...box.querySelectorAll('[data-count]')].map((el) => {
    const dp = Number(el.dataset.decimals ?? 0);
    const final = el.textContent;
    const fmt = (v) => v.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }).replace('-', '−');
    return { el, to: Number(el.dataset.count), final, fmt };
  });
  for (const n of nums) n.el.textContent = n.fmt(0);
  box.setAttribute('data-armed', '');
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    box.setAttribute('data-in', '');
    const t0 = performance.now();
    const step = (now) => {
      const u = Math.min(1, (now - t0) / DURATION), k = 1 - (1 - u) ** 3;
      for (const n of nums) n.el.textContent = u < 1 ? n.fmt(n.to * k) : n.final;
      if (u < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, { threshold: 0.5 });
  io.observe(box);
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches && typeof IntersectionObserver === 'function') {
  for (const box of document.querySelectorAll('[data-numbers]')) {
    if (box.getBoundingClientRect().top > innerHeight) arm(box);
  }
}
