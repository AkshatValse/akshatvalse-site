/*
 * The reader's own light/dark choice, applied before the first paint.
 *
 * The site follows the system setting. The switch in the navigation
 * (src/scripts/scheme-toggle.js) can override it; the choice is kept in this
 * browser's localStorage under "scheme" ("light" or "dark"), and only while it
 * differs from the system setting. It is never sent anywhere.
 *
 * With a choice in force, <html data-scheme> carries it: the stylesheet's dark
 * rules key on that attribute (scripts/postcss-scheme.mjs), and every
 * <source> or theme-color <meta> that asks for prefers-color-scheme has its
 * media query rewritten to match.
 */
(function () {
  var root = document.documentElement;
  var Q = 'source[media*="prefers-color-scheme"], meta[name="theme-color"][media], [data-scheme-media]';

  function fix(el, pick) {
    var own = el.getAttribute('data-scheme-media');
    if (own === null) {
      own = el.getAttribute('media') || '';
      if (own.indexOf('prefers-color-scheme') < 0) return;
      el.setAttribute('data-scheme-media', own);
    }
    if (!pick) { el.setAttribute('media', own); return; }
    var wantsDark = own.indexOf('dark') >= 0;
    el.setAttribute('media', wantsDark === (pick === 'dark') ? 'all' : 'not all');
  }

  /** Force "light" or "dark", or pass null to follow the system again. */
  window.applyScheme = function (pick) {
    if (pick) root.setAttribute('data-scheme', pick);
    else root.removeAttribute('data-scheme');
    var els = document.querySelectorAll(Q);
    for (var i = 0; i < els.length; i++) fix(els[i], pick);
  };

  root.setAttribute('data-scheme-ready', '');

  var pick = null;
  try { pick = localStorage.getItem('scheme'); } catch (e) { /* storage blocked: follow the system */ }
  if (pick !== 'light' && pick !== 'dark') return;
  var system = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  if (pick === system) {
    try { localStorage.removeItem('scheme'); } catch (e) { /* nothing to do */ }
    return;
  }

  window.applyScheme(pick);
  // The body is not parsed yet: fix each picture source as it arrives.
  var seen = new MutationObserver(function (records) {
    var now = root.getAttribute('data-scheme');
    if (!now) return;
    for (var r = 0; r < records.length; r++) {
      var added = records[r].addedNodes;
      for (var i = 0; i < added.length; i++) {
        var n = added[i];
        if (n.nodeType !== 1) continue;
        if (n.matches(Q)) fix(n, now);
        var inner = n.querySelectorAll(Q);
        for (var j = 0; j < inner.length; j++) fix(inner[j], now);
      }
    }
  });
  seen.observe(root, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', function () {
    seen.disconnect();
    window.applyScheme(root.getAttribute('data-scheme'));
  });
})();
