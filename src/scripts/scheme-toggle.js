/**
 * The light/dark switch in the navigation. A click flips the page's scheme.
 * The choice is stored (localStorage "scheme") only while it differs from the
 * system setting; picking the system's own scheme again removes it. Nothing is
 * sent anywhere. public/scheme-init.js applies a stored choice before paint.
 *
 * Where the View Transitions API exists and motion is allowed, the new scheme
 * is revealed as a circle growing from the switch (global.css, 9.7). While it
 * runs, <html data-ripple> is set: it turns off the page's named transition
 * groups (so nothing morphs on its own) and tells motion.js to skip its veil.
 */
import { seqDark, systemDark, onScheme } from './scheme.js';

const buttons = document.querySelectorAll('.scheme-toggle');

const paint = () => {
  const now = seqDark() ? 'dark' : 'light';
  for (const b of buttons) {
    b.dataset.now = now;
    b.setAttribute('aria-label', now === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  }
};

const apply = (pick) => {
  window.applyScheme?.(pick);
  document.dispatchEvent(new Event('schemechange'));
};

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

/** Apply `pick`, revealed as a circle from the centre of `btn` where possible. */
const ripple = (btn, pick) => {
  if (reduced.matches || document.hidden || typeof document.startViewTransition !== 'function') { apply(pick); return; }
  const r = btn.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const end = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
  root.setAttribute('data-ripple', '');
  let vt;
  try { vt = document.startViewTransition(() => apply(pick)); }
  catch { root.removeAttribute('data-ripple'); apply(pick); return; }
  vt.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${end}px at ${cx}px ${cy}px)`] },
      { duration: 600, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
    );
  }).catch(() => {});
  vt.finished.finally(() => root.removeAttribute('data-ripple'));
};

for (const b of buttons) {
  b.addEventListener('click', () => {
    const next = seqDark() ? 'light' : 'dark';
    const pick = next === (systemDark() ? 'dark' : 'light') ? null : next;
    try {
      if (pick) localStorage.setItem('scheme', pick);
      else localStorage.removeItem('scheme');
    } catch { /* storage blocked: the choice lasts for this page only */ }
    ripple(b, pick);
  });
}

// Another tab changed the choice: follow it.
addEventListener('storage', (e) => {
  if (e.key !== 'scheme') return;
  apply(e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : null);
});

onScheme(paint);
paint();
