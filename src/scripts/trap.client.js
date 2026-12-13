/**
 * The trap island (Fig. 1).
 *
 * Two copies of the paper's engine receive the same agent traffic: a Poisson
 * stream at 1.35 lambda_ref and a burst of 200 sessions at t = 1200 s. The top
 * lane is left alone; the bottom one gets the paper's rescue cap of 20 sessions
 * at t = 1800 s. Each lane plots the sessions in the system (gate included) on
 * a square-root scale, binned every 30 s, and fills each bin with the
 * follow-up hit fraction on iris (dusk on the dark scheme).
 *
 * The run is deterministic (see src/sim/trap.js), so the build-time poster
 * underneath is this very run, finished. While the replay sweeps across, the
 * poster is dimmed and acts as a ghost of where it is going.
 *
 * Story mode (TrapStory.astro): on a wide screen with motion allowed, the
 * section is pinned and the reader's scroll is the clock instead. The scene
 * only ever runs forward; scrolling back redraws the bins already computed.
 *
 * Crossing mode (every other screen, motion allowed): nothing is pinned, but
 * the scroll is still the clock while the band crosses the screen, through
 * the same beats: the run starts just before the burst as the band's top comes
 * in at 90% of the screen height and reaches the end (the cap released) as it
 * nears the top. The figure has no play control of its own, so scroll keeps it.
 */

import { TrapScene, displayPlan, hitFraction, BIN, PROTOCOL, GATES } from '../sim/trap.js';
import { seqColor } from '../sim/seq.js';
import { seqDark, onScheme } from './scheme.js';
import { note } from './note.js';
import { afterReveal } from './after-reveal.js';

const SIM_SPEED = 180;          // simulated seconds per wall second: the run takes about 48 s
const HOLD_MS = 4000;           // rest on the finished run before replaying
const MIN_FRAME_MS = 1000 / 30;
const LEVELS = 32;              // hit fractions are drawn at 33 levels, as in the poster

/** Put the finished poster back: no canvases, no dimming. */
function failSafe(root, err) {
  console.error('[trap] simulation stopped:', err);
  for (const c of root.querySelectorAll('canvas')) c.hidden = true;
  root.removeAttribute('data-live');
}

const fmtInt = (x) => Math.round(x).toLocaleString('en-US');

export function mountTrap(root) {
  const plots = [...root.querySelectorAll('[data-plot]')];
  const canvases = plots.map((p) => p.querySelector('canvas'));
  const ctxs = canvases.map((c) => c && c.getContext('2d', { alpha: true }));
  if (canvases.length !== 2 || ctxs.some((c) => !c)) return;
  const markers = [...root.querySelectorAll('[data-at]')];
  const readT = root.querySelector('[data-t]');
  const readHit = [...root.querySelectorAll('[data-hit]')];
  const readN = [...root.querySelectorAll('[data-n]')];
  const ymax = Number(root.dataset.ymax) || 250;
  const H = PROTOCOL.H, nBins = H / BIN;
  // The markup's readouts describe the finished run; keep them to put back.
  const initial = [readT, ...readHit, ...readN].filter(Boolean).map((el) => [el, el.textContent]);
  const dispose = () => {
    stop(); disposed = true;
    for (const c of canvases) c.hidden = true;
    root.removeAttribute('data-live');
    for (const m of markers) m.setAttribute('data-past', '');
    for (const [el, s] of initial) el.textContent = s;
  };

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) return;

  const story = root.closest('[data-story]');
  const knots = story ? story.dataset.knots.split(',').map(Number) : [];
  const beats = story ? [...story.querySelectorAll('[data-beat]')] : [];
  const wide = matchMedia('(min-width: 60em) and (min-height: 36em)');
  const P = [0, 0.3, 0.55, 1];    // scroll progress at which each beat starts, and the end
  let storyOn = false, crossOn = false, shown = -1, scrollRaf = 0;

  const plan = displayPlan();
  let scene = null, drawn = [0, 0], dpr = 1, size = [];
  let running = false, visible = false, started = false, disposed = false;
  let raf = 0, last = 0, holdUntil = 0, lastRead = 0;
  let palette = null;
  // Milestones already reported to the read beacon, so a frame does not repeat them.
  const told = new Set();
  const tell = (label) => { if (!told.has(label)) { told.add(label); note(label); } };

  function readPalette() {
    const cs = getComputedStyle(root);
    // No hits = navy, all hits = orchid lilac (indigo and pale orchid on dark), the same ramp as the poster.
    const fills = [], dark = seqDark();
    for (let i = 0; i <= LEVELS; i++) {
      const [r, g, b] = seqColor(i / LEVELS, dark);
      fills.push(`rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`);
    }
    palette = {
      fills,
      none: cs.getPropertyValue('--sim-contour').trim() || '#7d878c',
      line: cs.getPropertyValue('--ink-2').trim() || '#59636a',
    };
  }

  function layout() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    // The plot's padding box (its client size, which leaves out the bottom
    // rule) is what the absolutely positioned canvas fills; CSS sizes the
    // element, this sets its backing store.
    size = plots.map((p, j) => {
      const w = Math.max(1, Math.round(p.clientWidth * dpr)), h = Math.max(1, Math.round(p.clientHeight * dpr));
      const c = canvases[j];
      c.width = w; c.height = h;
      return { w, h };
    });
    return size.every((s) => s.w > 2 && s.h > 2);
  }

  const yOf = (n, h) => h * (1 - Math.sqrt(Math.max(0, Math.min(1, n / ymax))));

  function drawBin(j, i) {
    const { w, h } = size[j], ctx = ctxs[j], b = scene.bins[j][i];
    const x0 = Math.round((i * w) / nBins), x1 = Math.round(((i + 1) * w) / nBins);
    const y = yOf(b.n, h);
    const hf = hitFraction(b);
    ctx.fillStyle = hf === null ? palette.none : palette.fills[Math.round(hf * LEVELS)];
    ctx.fillRect(x0, y, x1 - x0, h - y);
    // outline: the top of this bin, joined to the previous one
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = Math.max(1, dpr);
    ctx.beginPath();
    const yPrev = i > 0 ? yOf(scene.bins[j][i - 1].n, h) : y;
    ctx.moveTo(x0, yPrev); ctx.lineTo(x0, y); ctx.lineTo(x1, y);
    ctx.stroke();
  }

  function redraw() {
    for (let j = 0; j < 2; j++) {
      ctxs[j].clearRect(0, 0, size[j].w, size[j].h);
      for (let i = 0; i < drawn[j]; i++) drawBin(j, i);
    }
  }

  function updateMarkers(t = scene.t) {
    for (const m of markers) m.toggleAttribute('data-past', t >= Number(m.dataset.at));
  }

  function updateReadout(t = scene.t, nb = scene.bins[0].length) {
    if (readT) readT.textContent = fmtInt(t);
    for (let j = 0; j < 2; j++) {
      const b = scene.bins[j][nb - 1];
      if (!b) continue;
      const hf = hitFraction(b);
      if (readHit[j]) readHit[j].textContent = hf === null ? '–' : hf.toFixed(2);
      if (readN[j]) readN[j].textContent = fmtInt(b.n);
    }
  }

  function reset() {
    scene = new TrapScene({ plan });
    drawn = [0, 0];
    for (let j = 0; j < 2; j++) ctxs[j].clearRect(0, 0, size[j].w, size[j].h);
    // Until the first bin closes there is nothing to report for either lane.
    for (const el of readHit) el.textContent = '–';
    for (const el of readN) el.textContent = '0';
    if (readT) readT.textContent = '0';
    updateMarkers();
  }

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    try {
      if (now - last < MIN_FRAME_MS) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (scene.done) {
        if (!holdUntil) holdUntil = now + HOLD_MS;
        if (now < holdUntil) return;
        holdUntil = 0;
        reset();
      }
      scene.advanceTo(scene.t + SIM_SPEED * dt);
      for (let j = 0; j < 2; j++) {
        while (drawn[j] < scene.bins[j].length) drawBin(j, drawn[j]++);
      }
      updateMarkers();
      if (now - lastRead > 250 || scene.done) { updateReadout(); lastRead = now; }
      // How far the reader watched, for the read beacon (each sent once).
      milestones(scene.t);
    } catch (err) {
      console.error('[trap] simulation stopped:', err);
      dispose();
    }
  }

  function milestones(t) {
    if (t >= PROTOCOL.tB) tell('sim:trap-burst');
    if (t >= GATES.rescue.tOn) tell('sim:trap-cap');
    if (t >= H) tell('sim:trap-end');
  }

  /** Scroll progress, 0 to 1: through the pinned section (story), or of the band crossing the screen. */
  function progress() {
    if (storyOn) {
      const r = story.getBoundingClientRect();
      return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
    }
    const r = root.getBoundingClientRect(), from = innerHeight * 0.9, to = innerHeight * 0.05;
    return Math.min(1, Math.max(0, (from - r.top) / Math.max(1, from - to)));
  }

  /** Story and crossing modes: draw the run up to the clock that the scroll position gives. */
  function scrub() {
    scrollRaf = 0;
    if (!(storyOn || crossOn) || disposed || !started) return;
    try {
      const p = progress();
      const k = p < P[1] ? 0 : p < P[2] ? 1 : 2;
      if (storyOn) beats.forEach((b, i) => b.toggleAttribute('data-on', i === k));
      const t = knots[k] + ((p - P[k]) / (P[k + 1] - P[k])) * (knots[k + 1] - knots[k]);
      const nb = Math.min(nBins, Math.floor(t / BIN));
      if (nb === shown) return;
      shown = nb;
      scene.advanceTo(nb * BIN);
      if (nb < drawn[0]) { drawn = [nb, nb]; redraw(); }
      else for (let j = 0; j < 2; j++) while (drawn[j] < nb) drawBin(j, drawn[j]++);
      updateMarkers(nb * BIN);
      updateReadout(nb * BIN, nb);
      milestones(nb * BIN);
    } catch (err) {
      console.error('[trap] simulation stopped:', err);
      dispose();
    }
  }
  const onScroll = () => { if (!scrollRaf) scrollRaf = requestAnimationFrame(scrub); };

  /** Enter or leave story mode (pinned) or crossing mode as the window crosses the wide-screen query. */
  function setStory() {
    const able = !!story && knots.length === 4 && !reduced.matches && !disposed;
    const on = able && wide.matches, cross = able && !on;
    if (on === storyOn && cross === crossOn) return;
    storyOn = on; crossOn = cross;
    stop();
    story.toggleAttribute('data-story-on', on);
    if (!on) for (const b of beats) b.removeAttribute('data-on');
    if (on || cross) addEventListener('scroll', onScroll, { passive: true });
    else removeEventListener('scroll', onScroll);
    if (on && !started) start();
    else if (started && !disposed) { layout(); reset(); }
    shown = -1;
    sync();
    scrub();
  }

  function start() {
    if (running || disposed) return;
    if (!started) {
      started = true;
      if (!layout()) { started = false; return; }
      readPalette();
      reset();
      for (const c of canvases) c.hidden = false;
      root.setAttribute('data-live', '');
      tell('sim:trap-start');
      if (storyOn || crossOn) { shown = -1; scrub(); }
    }
    if (storyOn || crossOn) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function sync() {
    // In crossing mode start() only sets the canvases up the first time the band is near; the scroll drives it.
    if (!storyOn && visible && !document.hidden && !reduced.matches && !disposed) start(); else stop();
  }

  const io = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    sync();
    if (visible && crossOn) onScroll();
  }, { rootMargin: '96px' });
  io.observe(root);
  document.addEventListener('visibilitychange', sync);

  // Watch the plots as well as the band: a plot can change size on its own.
  let resizeTimer = 0;
  const ro = new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (started && !disposed && layout()) redraw(); }, 180);
  });
  ro.observe(root);
  for (const p of plots) ro.observe(p);
  onScheme(() => { if (started && !disposed) { readPalette(); redraw(); } });
  if (story) { wide.addEventListener('change', setStory); setStory(); }

  // Reduced motion switched on mid-visit: stop, and leave the finished poster.
  reduced.addEventListener('change', () => { if (reduced.matches) { dispose(); setStory(); } });
}

// Mounted once the page is on screen: the poster in the markup is the figure
// until then, and set-up never delays the first frame or the artwork morph.
afterReveal(() => {
  for (const el of document.querySelectorAll('[data-sim="trap"]')) {
    try { mountTrap(el); } catch (err) { failSafe(el, err); }
  }
});
