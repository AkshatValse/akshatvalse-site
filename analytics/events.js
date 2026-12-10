/**
 * Events: what a reader did on a page, as labels from the fixed lists below,
 * never values. The read beacon (src/scripts/read-beacon.js) collects them and
 * sends each one at most once per page load, with its next beacon;
 * functions/api/read.js keeps only labels on these lists and stores one row per
 * event in the table `events` (see the header of analytics/visit.js).
 *
 *   sim      a live figure started, and for the trap figure (Fig. 1) how far
 *            the replay got: the burst, the rescue cap, the end of the run
 *   out      a link to another site was followed, by destination
 *   copy     the BibTeX citation or an email address was copied
 *   section  a section heading of a paper page came into view
 *
 * No imports, so the beacon can use outboundLabel without pulling in the rest.
 */

export const EVENTS = {
  sim: ['trap-start', 'trap-burst', 'trap-cap', 'trap-end', 'hero-start', 'diffusion-start', 'raretail-start', 'diffusivity-start'],
  out: ['arxiv', 'pdf', 'github', 'scholar', 'linkedin', 'email', 'other'],
  copy: ['citation', 'email'],
};

/** Section headings that count, per page: the ids of the page's own h2
 *  section headings, in page order. analytics/events.test.mjs checks them
 *  against the page. */
export const SECTIONS = {
  '/research/inside-the-trap': ['introduction', 'model-f', 'experiments', 'visualizing', 'conclusions', 'code', 'abstract', 'citation'],
};

/** A beacon carries at most this many events. */
export const MAX_EVENTS = 16;

/** Where a link leads, as a label, or null for a link within the site (or not
 *  a web or mail link). `href` is absolute; `siteHost` is this page's host. */
export function outboundLabel(href, siteHost) {
  let u;
  try { u = new URL(href); } catch { return null; }
  if (u.protocol === 'mailto:') return 'email';
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  if (host === String(siteHost ?? '').toLowerCase().replace(/^www\./, '')) return null;
  if (/(^|\.)arxiv\.org$/.test(host)) return /^\/pdf\//.test(u.pathname) ? 'pdf' : 'arxiv';
  if (/\.pdf$/i.test(u.pathname)) return 'pdf';
  if (/(^|\.)github\.com$/.test(host)) return 'github';
  if (/^scholar\.google\./.test(host)) return 'scholar';
  if (/(^|\.)linkedin\.com$/.test(host)) return 'linkedin';
  return 'other';
}

/** An event sent by the beacon ("kind:label"), as { kind, label } if it is on
 *  the lists for this page, else null. */
export function eventOf(s, path) {
  if (typeof s !== 'string') return null;
  const m = /^([a-z]+):([a-z0-9-]{1,32})$/.exec(s);
  if (!m) return null;
  const [, kind, label] = m;
  const known = kind === 'section' ? (Object.hasOwn(SECTIONS, path) ? SECTIONS[path] : null) : (Object.hasOwn(EVENTS, kind) ? EVENTS[kind] : null);
  return known?.includes(label) ? { kind, label } : null;
}
