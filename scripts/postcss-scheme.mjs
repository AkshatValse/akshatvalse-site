/**
 * Lets <html data-scheme="light|dark"> override the system colour scheme.
 *
 * The stylesheets are written against `@media (prefers-color-scheme: dark)`.
 * For each such block this plugin
 *   - prefixes its rules with :root:not([data-scheme=light]), so a reader who
 *     picked light on a dark system gets the light design, and
 *   - adds a copy outside the media query prefixed with :root[data-scheme=dark],
 *     so a reader who picked dark on a light system gets the dark one.
 * A selector that starts with :root has the prefix merged into it. Both forms
 * add the same specificity, so the dark rules keep their order among themselves.
 */
const DARK = /^\(\s*prefers-color-scheme\s*:\s*dark\s*\)$/;

/** Split a selector list on top-level commas. */
function split(list) {
  const out = [];
  let depth = 0, from = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === ',' && depth === 0) { out.push(list.slice(from, i)); from = i + 1; }
  }
  out.push(list.slice(from));
  return out.map((s) => s.trim()).filter(Boolean);
}

const prefix = (list, pre) =>
  split(list).map((s) => (s.startsWith(':root') ? pre + s.slice(5) : `${pre} ${s}`)).join(', ');

function mark(container, pre) {
  container.walkRules((rule) => {
    const p = rule.parent;
    if (p && p.type === 'atrule' && /keyframes$/.test(p.name)) return;
    rule.selector = prefix(rule.selector, pre);
  });
}

export default function scheme() {
  return {
    postcssPlugin: 'scheme-attr',
    Once(root) {
      const blocks = [];
      root.walkAtRules('media', (at) => { if (DARK.test(at.params.trim())) blocks.push(at); });
      for (const at of blocks) {
        // Scoped component styles pass through twice: leave a block that is already done.
        let done = false;
        at.walkRules((r) => { if (r.selector.includes('[data-scheme')) done = true; });
        if (done) continue;
        const forced = at.clone();
        mark(at, ':root:not([data-scheme=light])');
        mark(forced, ':root[data-scheme=dark]');
        at.after(forced.nodes.slice());
      }
    },
  };
}
scheme.postcss = true;
