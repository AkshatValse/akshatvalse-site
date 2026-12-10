/**
 * The read beacon: tells the site how long a page was actually visible and how
 * far it was scrolled, so a page load can be told from a read. When the page
 * is hidden or left, it sends {"p": path, "t": seconds visible, "s": deepest
 * scroll as a fraction} to /api/read, which stores them in buckets (see
 * analytics/read.js). The total is cumulative, so a page that is hidden and
 * shown again sends a larger total each time.
 *
 * The same beacon carries events, as "e": labels from the fixed lists in
 * analytics/events.js, each sent once per page load. A live figure reports
 * through note.js; this script itself notes a link followed to another site
 * (by destination label, never the address), a copied BibTeX entry or email
 * address (never the text), and the section headings of a paper page that came
 * into view (by the heading's id).
 *
 * It sends nothing from an automated browser (navigator.webdriver), nor when
 * the reader has Global Privacy Control or Do Not Track on; the server checks
 * those again, and the owner's opt-out cookie. No identifier is read, stored
 * or sent. Bundled by Astro, so the site's Content-Security-Policy holds.
 */
import { outboundLabel, MAX_EVENTS } from '../../analytics/events.js';

const nav = navigator;
const MAX_SENDS = 20;
const BIBTEX = /^\s*@\w+\s*\{/;

if (!nav.webdriver && nav.globalPrivacyControl !== true && nav.doNotTrack !== '1' && typeof nav.sendBeacon === 'function'
  && /^(www\.)?akshatvalse\.com$/.test(location.hostname)) {
  let visibleMs = 0;
  let since = document.visibilityState === 'visible' ? performance.now() : null;
  let deepest = 0;
  let sends = 0;

  const depth = () => {
    const total = Math.max(document.documentElement.scrollHeight, 1);
    return Math.min(1, (window.scrollY + window.innerHeight) / total);
  };
  const track = () => { deepest = Math.max(deepest, depth()); };
  track();
  addEventListener('scroll', track, { passive: true });

  const noted = new Set();
  const pending = [];
  const note = (e) => {
    if (typeof e !== 'string' || noted.has(e) || noted.size >= 4 * MAX_EVENTS) return;
    noted.add(e);
    pending.push(e);
  };
  document.addEventListener('site:note', (ev) => note(ev.detail));
  const onClick = (ev) => {
    const t = ev.target;
    const a = t?.closest?.('a[href]');
    const out = a && outboundLabel(a.href, location.hostname);
    if (out) note(`out:${out}`);
    // Clarity's copy button on a code block that holds a BibTeX entry.
    const pre = t?.closest?.('.code-copy-btn')?.closest('pre');
    if (pre && BIBTEX.test(pre.textContent)) note('copy:citation');
  };
  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', onClick, true);
  document.addEventListener('copy', () => {
    const sel = window.getSelection?.();
    const text = String(sel ?? '');
    if (BIBTEX.test(text) || sel?.anchorNode?.parentElement?.closest?.('#cite')) note('copy:citation');
    else if (/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(text)) note('copy:email');
  });
  if (typeof IntersectionObserver === 'function') {
    const io = new IntersectionObserver((entries) => {
      for (const x of entries) if (x.isIntersecting) { note(`section:${x.target.id}`); io.unobserve(x.target); }
    });
    for (const h of document.querySelectorAll('.container.blog h2[id]')) io.observe(h);
  }

  const flush = () => {
    if (since === null) return; // already sent for this stretch of visibility
    visibleMs += performance.now() - since;
    since = null;
    track();
    if (sends >= MAX_SENDS) return;
    sends += 1;
    const body = {
      p: location.pathname,
      t: Math.round(visibleMs / 1000),
      s: Math.round(deepest * 100) / 100,
    };
    if (pending.length) body.e = pending.splice(0, MAX_EVENTS);
    nav.sendBeacon('/api/read', JSON.stringify(body));
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
    else if (since === null) since = performance.now();
  });
  addEventListener('pagehide', flush);
}
