/**
 * The light/dark switch in the navigation. A click flips the page's scheme.
 * The choice is stored (localStorage "scheme") only while it differs from the
 * system setting; picking the system's own scheme again removes it. Nothing is
 * sent anywhere. public/scheme-init.js applies a stored choice before paint.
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

for (const b of buttons) {
  b.addEventListener('click', () => {
    const next = seqDark() ? 'light' : 'dark';
    const pick = next === (systemDark() ? 'dark' : 'light') ? null : next;
    try {
      if (pick) localStorage.setItem('scheme', pick);
      else localStorage.removeItem('scheme');
    } catch { /* storage blocked: the choice lasts for this page only */ }
    apply(pick);
  });
}

// Another tab changed the choice: follow it.
addEventListener('storage', (e) => {
  if (e.key !== 'scheme') return;
  apply(e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : null);
});

onScheme(paint);
paint();
