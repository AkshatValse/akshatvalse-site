/**
 * The charts of /research/prefix-cache-thrashing, drawn at build time as inline SVG from
 * src/data/thrashing.json (measured series; see scripts/thrashing-data.mjs) and from the tables of
 * arXiv:2612.29390v2. Each function returns one <svg class="diagram th-dg">; colours come only from
 * the page's tokens (.s-good, .f-bad, ...), so the charts follow the light and dark schemes.
 */
import data from './thrashing.json';

type Series = (number | null)[];
const f = (n: number) => (Math.round(n * 10) / 10).toString();
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Text with _x / _{xy} subscripts as tspans. */
export function tx(s: string): string {
  let out = '', off = 0, buf = '';
  const flush = () => {
    if (!buf) return;
    out += off !== 0 ? `<tspan dy="${-off}">${esc(buf)}</tspan>` : esc(buf);
    off = 0; buf = '';
  };
  for (let i = 0; i < s.length; ) {
    if (s[i] === '_' && i + 1 < s.length) {
      flush();
      let body: string;
      if (s[i + 1] === '{') { const j = s.indexOf('}', i + 2); body = s.slice(i + 2, j); i = j + 1; } else { body = s[i + 1]; i += 2; }
      out += `<tspan dy="${4 - off}" font-size="0.74em">${esc(body)}</tspan>`;
      off = 4;
    } else { buf += s[i]; i++; }
  }
  flush();
  return out;
}
const svg = (w: number, h: number, label: string, body: string) =>
  `<svg class="diagram th-dg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;
const text = (x: number, y: number, s: string, cls = 't-sub', anchor = 'start') =>
  `<text class="${cls}" x="${f(x)}" y="${f(y)}" text-anchor="${anchor}">${tx(s)}</text>`;
/** A polyline through the non-null points of a series. */
function line(ys: Series, X: (i: number) => number, Y: (v: number) => number, cls: string): string {
  let d = '', pen = false;
  ys.forEach((v, i) => {
    if (v === null) { pen = false; return; }
    d += `${pen ? 'L' : 'M'}${f(X(i))},${f(Y(v))}`; pen = true;
  });
  return `<path class="${cls}" d="${d}"/>`;
}
/** A band between two series. */
function band(lo: Series, hi: Series, X: (i: number) => number, Y: (v: number) => number, cls: string): string {
  const idx = lo.map((v, i) => (v !== null && hi[i] !== null ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return '';
  const a = idx.map((i) => `${f(X(i))},${f(Y(hi[i] as number))}`).join('L');
  const b = idx.slice().reverse().map((i) => `${f(X(i))},${f(Y(lo[i] as number))}`).join('L');
  return `<path class="${cls}" d="M${a}L${b}Z"/>`;
}
const median = (rows: Series[]) => rows[0].map((_, i) => {
  const v = rows.map((r) => r[i]).filter((x): x is number => x !== null).sort((p, q) => p - q);
  return v.length ? v[Math.floor(v.length / 2)] : null;
});
/** Time axis in seconds along the bottom of a panel. */
function timeAxis(x0: number, x1: number, y: number, tMax: number, ticks: number[], label = true): string {
  let s = `<line class="ax" x1="${x0}" y1="${y}" x2="${x1}" y2="${y}"/>`;
  for (const t of ticks) {
    const x = x0 + (t / tMax) * (x1 - x0);
    s += `<line class="ax" x1="${f(x)}" y1="${y}" x2="${f(x)}" y2="${y + 5}"/>`;
    if (label) s += text(x, y + 20, t.toLocaleString('en-US'), 't-num', 'middle');
  }
  return s;
}

/* ------------------------------------------------------------------ Figure 1: three matched arms */
export function chartMatched(): string {
  const W = 880, X0 = 70, X1 = 850, T = 8700, BIN = 60;
  const X = (i: number) => X0 + (((i + 0.5) * BIN) / T) * (X1 - X0);
  const arms = [
    { key: 'no burst', cls: 'good' }, { key: 'cap n = 20', cls: 'cap' }, { key: 'burst', cls: 'bad' },
  ] as const;
  const fig = data.fig1 as Record<string, Record<string, { hit: Series; sessions: Series }>>;
  // Top: follow-up hit share. Bottom: sessions in the system, square-root scale.
  const A0 = 44, A1 = 190, B0 = 244, B1 = 420, SMAX = 400;
  const Ya = (v: number) => A1 - v * (A1 - A0);
  const Yb = (v: number) => B1 - Math.sqrt(Math.max(0, v) / SMAX) * (B1 - B0);
  const bx0 = X0 + (1200 / T) * (X1 - X0), bx1 = X0 + (1260 / T) * (X1 - X0);
  let s = `<rect class="f-rule" x="${f(bx0)}" y="${A0 - 8}" width="${f(Math.max(3, bx1 - bx0))}" height="${B1 - A0 + 8}"/>`;
  s += text(bx1 + 10, Ya(0.42), 'burst of 200 sessions', 't-sub muted-t') + text(bx1 + 10, Ya(0.42) + 16, '1,200 to 1,260 s', 't-sub muted-t');
  for (const v of [0, 0.5, 1]) s += `<line class="grid" x1="${X0}" y1="${f(Ya(v))}" x2="${X1}" y2="${f(Ya(v))}"/>` + text(X0 - 8, Ya(v) + 4, String(v), 't-num', 'end');
  for (const v of [0, 25, 100, 200, 400]) s += `<line class="grid" x1="${X0}" y1="${f(Yb(v))}" x2="${X1}" y2="${f(Yb(v))}"/>` + text(X0 - 8, Yb(v) + 4, String(v), 't-num', 'end');
  for (const a of arms) {
    const runs = Object.values(fig[a.key]);
    for (const r of runs) s += line(r.hit, X, Ya, `s-${a.cls} thin`) + line(r.sessions, X, Yb, `s-${a.cls} thin`);
    s += line(median(runs.map((r) => r.hit)), X, Ya, `s-${a.cls}`) + line(median(runs.map((r) => r.sessions)), X, Yb, `s-${a.cls}`);
  }
  s += timeAxis(X0, X1, A1, T, [0, 2000, 4000, 6000, 8000], false) + timeAxis(X0, X1, B1, T, [0, 2000, 4000, 6000, 8000]);
  s += text(X0, A0 - 14, 'Share of follow-up turns that hit the cache', 't-title') + text(X0, B0 - 12, 'Sessions in the system (square-root scale)', 't-title');
  s += text((X0 + X1) / 2, B1 + 42, 'time since the start of the run (s)', 't-sub muted-t', 'middle');
  // Direct labels.
  s += text(X1 - 6, Ya(1) + 18, 'no burst, and burst behind a cap of 20', 't-sub k-good', 'end');
  s += text(X1 - 6, Ya(0) - 8, 'burst, no cap: no hits to the end of the run', 't-sub k-bad', 'end');
  s += text(X1 - 6, Yb(330) - 10, 'burst, no cap', 't-sub k-bad', 'end');
  s += text(X0 + (4300 / T) * (X1 - X0), Yb(110), 'burst behind the cap: the surge waits at the gate, then drains', 't-sub k-cap');
  s += text(X0 + (7000 / T) * (X1 - X0), Yb(52), 'no burst', 't-sub k-good');
  return svg(W, 470, 'Three matched runs at 1.65 times the all-miss rate on the default platform, three seeds each. Without a burst, and with a burst behind a session cap of 20, nearly every follow-up turn hits the cache for the whole run. With the burst and no cap, the hit share falls to zero within minutes and stays there, while the number of sessions in the system climbs past 300.', s);
}

/* ------------------------------------------------------------------ Figure: every run of the burst test */
export function chartOutcomes(): string {
  const rows = [
    ['standard|1.35', 'Default (Qwen2.5-7B, SGLang, A100, 300k pool)', '1.35'], ['standard|1.65', '', '1.65'],
    ['vllm|1.35', 'vLLM 0.32.0', '1.35'], ['vllm|1.65', '', '1.65'],
    ['llama|1.35', 'Llama-3.1-8B', '1.35'], ['llama|1.65', '', '1.65'],
    ['h200_600k|1.5', 'H200, 600k pool', '1.5'], ['h200_600k|2.0', '', '2.0'],
    ['own_pool|2.5', "SGLang's own pool (955,757 tokens)", '2.5'], ['own_pool|4.0', '', '4.0'],
  ];
  const cols = [['noburst', 'no burst'], ['burst', 'burst of 200'], ['capped', 'burst, behind a cap']] as const;
  const out = data.outcomes as Record<string, Record<string, number[]>>;
  const CX = [520, 650, 780], RY = (i: number) => 74 + i * 34 + Math.floor(i / 2) * 8;
  let s = text(20, 34, 'Platform', 't-title') + text(410, 34, 'rate (× λ_{ref})', 't-title', 'middle');
  cols.forEach((c, k) => { s += text(CX[k], 34, c[1], 't-title', 'middle'); });
  s += `<line class="ax" x1="20" y1="46" x2="860" y2="46"/>`;
  rows.forEach(([key, name, rate], i) => {
    const y = RY(i);
    if (name) s += text(20, y + 5, name, 't-sub');
    s += text(410, y + 5, rate, 't-num', 'middle');
    cols.forEach((c, k) => {
      (out[key][c[0]] ?? []).forEach((v, j) => {
        const cx = CX[k] + (j - 1) * 26;
        s += v >= 0.8 ? `<circle class="f-good" cx="${cx}" cy="${y}" r="9"/>` : `<circle class="o-bad" cx="${cx}" cy="${y}" r="8"/>`;
      });
    });
  });
  const ky = RY(9) + 44;
  s += `<circle class="f-good" cx="30" cy="${ky}" r="9"/>` + text(48, ky + 5, 'run ended with at least 80% of follow-ups hitting', 't-sub');
  s += `<circle class="o-bad" cx="470" cy="${ky}" r="8"/>` + text(488, ky + 5, 'run ended at zero hits', 't-sub');
  return svg(880, ky + 26, 'Every run of the burst test on five platforms at two rates each, three seeds per cell. All 30 runs without a burst and all 30 runs with a burst behind a session cap ended with their follow-ups hitting. All 30 runs with the burst and no cap ended at zero hits.', s);
}

/* ------------------------------------------------------------------ Figure: what thrashing costs */
export function chartCost(): string {
  const rows: [string, number, number, string, string][] = [
    ['Median session latency', 20.8, 35.4, 'at least 20.8 to 35.4×', 'over capped runs, 9 setup-rate pairs'],
    ['Uncached prefill per request', 9.5, 25.9, '9.5 to 25.9×', 'tokens recomputed'],
    ['Prefill time', 33.4, 33.4, '33.4×', 'A40 7B and four-GPU 32B'],
    ['Time to first token', 1164, 1357, '1,164× and 1,357×', 'to 229 s and 158 s; over 87% is queue wait'],
    ['Time per output token', 8.5, 11.1, '8.5 to 11.1×', 'decode slowed by chunked prefill'],
  ];
  const X0 = 250, X1 = 700, lx = (v: number) => X0 + (Math.log10(v) / Math.log10(3000)) * (X1 - X0);
  let s = '';
  for (const t of [1, 10, 100, 1000]) s += `<line class="grid" x1="${f(lx(t))}" y1="30" x2="${f(lx(t))}" y2="${40 + rows.length * 46}"/>` + text(lx(t), 22, `${t.toLocaleString('en-US')}×`, 't-num', 'middle');
  rows.forEach(([name, lo, hi, lab, note], i) => {
    const y = 58 + i * 46;
    s += text(20, y + 2, name, 't-title') + text(20, y + 19, note, 't-sub muted-t');
    s += `<rect class="f-bad soft" x="${f(lx(1))}" y="${y - 8}" width="${f(lx(lo) - lx(1))}" height="14" rx="3"/>`;
    s += `<rect class="f-bad" x="${f(lx(lo))}" y="${y - 8}" width="${f(Math.max(6, lx(hi) - lx(lo)))}" height="14" rx="3"/>`;
    s += text(Math.max(lx(hi), lx(lo) + 6) + 10, y + 4, lab, 't-sub');
  });
  s += text(X0, 58 + rows.length * 46 + 6, 'collapsed runs relative to capped or unbursted runs, log scale', 't-sub muted-t');
  return svg(880, 58 + rows.length * 46 + 20, 'What thrashing costs, as multiples of the same measure in capped or unbursted runs, on a logarithmic scale: median session latency at least 20.8 to 35.4 times, uncached prefill 9.5 to 25.9 times, prefill time 33.4 times, time to first token over 1,100 times, and time per output token 8.5 to 11.1 times.', s);
}

/* ------------------------------------------------------------------ Figure: rate cuts after a burst */
export function chartCuts(): string {
  const levels = [0.15, 0.3, 0.8, 0.85, 0.9, 0.95, 1.0, 1.05, 1.1, 1.15];
  const X0 = 300, X1 = 840, cx = (lv: number) => {
    // Equal spacing by level; a rate between two levels is placed linearly between them.
    let i = levels.findIndex((l) => l >= lv - 1e-9);
    if (i <= 0) return X0;
    const a = levels[i - 1], b = levels[i];
    return X0 + ((i - 1 + (lv - a) / (b - a)) / (levels.length - 1)) * (X1 - X0);
  };
  const groups: [string, string, string[]][] = [
    ['SGLang, 300k-token pool', 'synthetic sessions; 12 h runs from 0.80 up', ['sgl300', 'fine300']],
    ['SGLang, its own pool', '955,757 tokens', ['sglnat', 'finenat']],
    ['vLLM, 300k-token pool', '', ['vllm']],
    ['SGLang, replayed sessions', 'SWE-bench Verified trajectories', ['replay']],
  ];
  const cuts = data.cuts as { row: string; level: number; n: number; back: number; fell: number | null; rose: number | null }[];
  const RY = (g: number) => 96 + g * 74;
  let s = '';
  // The all-miss rate and the measured boundary.
  const xa = cx(0.9709), xb = cx(1.0371), xc = cx(1.0055);
  s += `<rect class="f-cap soft" x="${f(xa)}" y="56" width="${f(xb - xa)}" height="${RY(3) - 16}"/>`;
  s += `<line class="s-cap" x1="${f(xc)}" y1="52" x2="${f(xc)}" y2="66"/><line class="s-cap" x1="${f(xc)}" y1="${RY(3) + 44}" x2="${f(xc)}" y2="${RY(3) + 58}"/>`;
  s += text(xc, 30, 'recovery boundary 1.0055 λ_{ref}', 't-title k-cap', 'middle') + text(xc, 47, '95% interval 0.9709 to 1.0371', 't-sub muted-t', 'middle');
  groups.forEach(([name, note, keys], g) => {
    const y = RY(g);
    s += text(20, y - 2, name, 't-title') + (note ? text(20, y + 16, note, 't-sub muted-t') : '');
    for (const c of cuts.filter((r) => keys.includes(r.row))) {
      const x = cx(c.level), r = 15;
      // Disc: the share of runs whose hits came back within the run. Ring: runs classed as draining.
      const below = c.fell ?? c.back, frac = c.back / c.n;
      s += `<circle class="${below > c.back ? 'o-good dash' : frac === 0 ? 'o-bad' : 'o-good'}" cx="${f(x)}" cy="${y}" r="${r}"/>`;
      if (frac >= 1) s += `<circle class="f-good" cx="${f(x)}" cy="${y}" r="${r}"/>`;
      else if (frac > 0) {
        const a = frac * 2 * Math.PI, ex = x + r * Math.sin(a), ey = y - r * Math.cos(a);
        s += `<path class="f-good" d="M${f(x)},${y}L${f(x)},${y - r}A${r},${r} 0 ${a > Math.PI ? 1 : 0} 1 ${f(ex)},${f(ey)}Z"/>`;
      }
      s += text(x, y + 34, `${c.back}/${c.n}`, 't-num', 'middle');
    }
  });
  const ay = RY(3) + 58;
  s += `<line class="ax" x1="${X0 - 24}" y1="${ay}" x2="${X1 + 24}" y2="${ay}"/>`;
  for (const l of levels) s += `<line class="ax" x1="${f(cx(l))}" y1="${ay}" x2="${f(cx(l))}" y2="${ay + 5}"/>` + text(cx(l), ay + 20, l.toFixed(2), 't-num', 'middle');
  s += text((X0 + X1) / 2, ay + 42, 'arrival rate after the cut, as a multiple of the all-miss rate λ_{ref} (levels evenly spaced)', 't-sub muted-t', 'middle');
  const ky = ay + 74;
  s += `<circle class="f-good" cx="30" cy="${ky}" r="9"/>` + text(46, ky + 5, 'share of runs whose hits came back within the run (label: runs of n)', 't-sub');
  s += `<circle class="o-good dash" cx="500" cy="${ky}" r="8"/>` + text(516, ky + 5, 'more runs were draining, but slowly', 't-sub');
  s += `<circle class="o-bad" cx="770" cy="${ky}" r="8"/>` + text(786, ky + 5, 'none', 't-sub');
  return svg(880, ky + 22, 'Outcome of cutting the arrival rate after a burst, by the rate after the cut. On SGLang and vLLM with synthetic sessions, hits came back in every run cut to 0.80 of the all-miss rate or below and in no run cut to 1.15. Fine cuts at the 300,000-token pool place the boundary at 1.0055 of the all-miss rate, with 95% interval 0.9709 to 1.0371.', s);
}

/* ------------------------------------------------------------------ Figure: borrowed capacity */
export function chartBorrowed(): string {
  const X0 = 40, X1 = 840, MAX = 3.6, x = (v: number) => X0 + (v / MAX) * (X1 - X0), Y = 150;
  let s = '';
  s += `<rect class="f-good soft" x="${f(x(0))}" y="${Y - 34}" width="${f(x(1) - x(0))}" height="34"/>`;
  s += `<rect class="f-bad soft" x="${f(x(1))}" y="${Y - 34}" width="${f(x(3.27) - x(1))}" height="34"/>`;
  s += `<rect class="f-rule" x="${f(x(3.27))}" y="${Y - 34}" width="${f(x(MAX) - x(3.27))}" height="34"/>`;
  s += `<line class="ax" x1="${X0}" y1="${Y}" x2="${X1}" y2="${Y}"/>`;
  for (const t of [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]) s += `<line class="ax" x1="${f(x(t))}" y1="${Y}" x2="${f(x(t))}" y2="${Y + 5}"/>` + text(x(t), Y + 20, t.toFixed(1), 't-num', 'middle');
  s += text((X0 + X1) / 2, Y + 42, 'arrival rate, as a multiple of the all-miss capacity λ_{miss} (calibrated default model)', 't-sub muted-t', 'middle');
  s += text(x(0.5), Y - 13, 'stable', 't-title', 'middle');
  s += text(x(2.13), Y - 13, 'borrowed capacity: served only while follow-ups hit', 't-title', 'middle');
  s += text(x(3.435), Y - 13, 'over', 't-sub muted-t', 'middle');
  // Markers.
  s += `<line class="s-ink" x1="${f(x(1))}" y1="34" x2="${f(x(1))}" y2="${Y}"/>` + text(x(1) + 8, 44, 'stability threshold λ_c = μ_* λ_{miss}', 't-title') + text(x(1) + 8, 62, 'the same however cheap a hit is (Theorem 1)', 't-sub muted-t');
  s += `<line class="s-ink dash" x1="${f(x(3.27))}" y1="80" x2="${f(x(3.27))}" y2="${Y}"/>` + text(x(3.27) - 8, 90, 'all-hit capacity, 3.27', 't-title', 'end') + text(x(3.27) - 8, 107, 'what the server carries if every follow-up hits', 't-sub muted-t', 'end');
  for (const [r, lab] of [[1.35, '1.35'], [1.65, '1.65']] as [number, string][]) s += `<circle class="f-ink" cx="${f(x(r))}" cy="${Y}" r="4.5"/>` + text(x(r), Y - 42, lab, 't-num', 'middle');
  s += text(x(1.5), Y - 58, 'rates of the burst test', 't-sub muted-t', 'middle');
  return svg(880, 204, 'The arrival-rate axis in multiples of the all-miss capacity. Below 1 the system is stable. Between 1 and 3.27, the all-hit capacity, the server keeps up only while follow-ups hit: borrowed capacity. Theorem 1 puts the stability threshold at the all-miss capacity however cheap a hit is. The burst test ran at 1.35 and 1.65.', s);
}

/* ------------------------------------------------------------------ Figure: the miss certificate */
export function chartCertificate(): string {
  let s = text(20, 28, 'KV pool, M = 300,000 tokens', 't-title') + text(20, 46, 'each square: one earlier request of another session, at least 2,000 tokens of context', 't-sub muted-t');
  const X0 = 20, Y0 = 62, C = 25, R = 6;
  s += `<rect class="frame" x="${X0 - 6}" y="${Y0 - 6}" width="${25 * (C + 3) + 9}" height="${R * (C + 3) + 9}" rx="8"/>`;
  for (let i = 0; i < 150; i++) s += `<rect class="f-bad ${i % 3 === 0 ? '' : i % 3 === 1 ? 'mid' : 'soft2'}" x="${X0 + (i % 25) * (C + 3)}" y="${Y0 + Math.floor(i / 25) * (C + 3)}" width="${C}" height="${C}" rx="4"/>`;
  const bx = 760;
  s += `<rect class="f-good" x="${bx}" y="${Y0 + 56}" width="${C * 2 + 3}" height="${C * 2 + 3}" rx="5"/>`;
  s += `<path class="line" d="M${X0 + 25 * (C + 3) + 10},${Y0 + 84} H${bx - 8}" marker-end="url(#th-arrow)"/>`;
  s += text(bx + 28, Y0 + 44, "session i's entry", 't-sub', 'middle') + text(bx + 28, Y0 + 132, 'pushed out first', 't-sub', 'middle');
  s += text(20, Y0 + R * (C + 3) + 32, '150 outstanding requests × 2,000 tokens fill the pool, so the entry of the session that has waited longest', 't-sub');
  s += text(20, Y0 + R * (C + 3) + 50, 'is gone before its follow-up is admitted. The follow-up misses and prefills its whole prompt.', 't-sub');
  return `<svg class="diagram th-dg" viewBox="0 0 880 ${Y0 + R * (C + 3) + 64}" role="img" aria-label="The miss certificate at the default pool. The 300,000-token pool is shown filled by 150 squares, one per earlier outstanding request of another session, each at least 2,000 tokens. A session's own cached entry no longer fits and is evicted first, so its follow-up misses."><defs><marker id="th-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="ah"/></marker></defs>${s}</svg>`;
}

/* ------------------------------------------------------------------ Figure: the policy benchmark */
export interface PolicyRow { policy: string; rejected: number; waited: number; wait: number; onTime: number; p95: string; hit: boolean; mech: string }
export function chartPolicies(rows: PolicyRow[]): string {
  const X0 = 250, X1 = 640, MAX = 600, x = (v: number) => X0 + (v / MAX) * (X1 - X0);
  let s = text(X0, 24, 'sessions finished within the 140 s deadline', 't-title');
  for (const t of [0, 200, 400, 600]) s += `<line class="grid" x1="${f(x(t))}" y1="34" x2="${f(x(t))}" y2="${44 + rows.length * 32}"/>` + text(x(t), 58 + rows.length * 32, String(t), 't-num', 'middle');
  s += text(735, 24, 'turned away', 't-title', 'end') + text(840, 24, 'made to wait', 't-title', 'end');
  rows.forEach((r, i) => {
    const y = 54 + i * 32;
    s += text(20, y + 5, r.policy, 't-sub');
    s += `<rect class="${r.hit ? (r.policy.startsWith('No burst') ? 'f-ink soft' : 'f-good') : 'f-bad'}" x="${X0}" y="${y - 9}" width="${f(Math.max(2, x(r.onTime) - X0))}" height="18" rx="3"/>`;
    s += text(x(r.onTime) + 8, y + 5, r.onTime.toFixed(1), 't-num');
    s += text(735, y + 5, r.rejected ? `${r.rejected.toFixed(1)}%` : '0', 't-num', 'end') + text(840, y + 5, r.waited ? `${r.waited.toFixed(1)}%` : '0', 't-num', 'end');
  });
  return svg(880, 70 + rows.length * 32, 'On-time completions for eleven admission and cache policies under the same burst at 1.65 times the all-miss rate. Shedding at the cap matches the no-burst reference with a quarter of sessions turned away; parking, headroom admission, the session cap and the two AIMD windows keep hits and turn no one away, at falling on-time counts; TTL pinning and no control collapse.', s);
}

/* ------------------------------------------------------------------ Figure: certified caps */
export interface CertRow { pool: string; tokens: number; psCap: number; psRate: number; psHits: number; urCap: number; urRate: number }
export function chartCaps(rows: CertRow[]): string {
  const X0 = 250, X1 = 800, MAX = 3, x = (v: number) => X0 + (v / MAX) * (X1 - X0);
  let s = text(X0, 24, 'highest arrival rate with a certified lossless cap (× λ_{ref})', 't-title');
  for (const t of [0, 1, 2, 3]) s += `<line class="${t === 1 ? 's-ink dash' : 'grid'}" x1="${f(x(t))}" y1="34" x2="${f(x(t))}" y2="${40 + rows.length * 62}"/>` + text(x(t), 58 + rows.length * 62, String(t), 't-num', 'middle');
  s += text(x(1) + 6, 46, 'all-miss rate', 't-sub muted-t');
  rows.forEach((r, i) => {
    const y = 74 + i * 62;
    s += text(20, y - 2, `${r.pool} tokens`, 't-title') + text(20, y + 16, `fits ${r.psCap} sessions with follow-up room`, 't-sub muted-t');
    s += `<rect class="f-cap" x="${X0}" y="${y - 16}" width="${f(x(r.psRate) - X0)}" height="15" rx="3"/>` + text(Math.max(x(r.psRate), x(1)) + 8, y - 4, `${r.psRate.toFixed(3)}  processor sharing, cap ${r.psCap}`, 't-num');
    s += `<rect class="f-cap soft" x="${X0}" y="${y + 3}" width="${f(x(r.urRate) - X0)}" height="15" rx="3"/>` + text(Math.max(x(r.urRate), x(1)) + 8, y + 15, `${r.urRate.toFixed(3)}  any unit-rate server, cap ${r.urCap}`, 't-num');
  });
  return svg(880, 72 + rows.length * 62, 'Certified session caps by pool size in the calibrated default model. At 150,000 tokens the certified rate is below the all-miss rate; at 300,000 tokens a cap of 7 is certified up to 1.239 times the all-miss rate under processor sharing; at 600,000 tokens a cap of 14 up to 2.151; at 955,757 tokens a cap of 21 up to 2.804.', s);
}

/* ------------------------------------------------------------------ Figure: multi-GPU trajectories */
export function chartFleet(): string {
  const tr = data.traj as Record<string, { med: Series; min: Series; max: Series }>;
  const W = 880, X0 = 70, X1 = 850, T = 8700, BIN = 100;
  const X = (i: number) => X0 + (((i + 0.5) * BIN) / T) * (X1 - X0);
  const panel = (y0: number, y1: number, title: string, series: [string, string, boolean][], extra: string) => {
    const Y = (v: number) => y1 - v * (y1 - y0);
    const bx = X0 + (1200 / T) * (X1 - X0);
    let s = `<rect class="f-rule" x="${f(bx)}" y="${y0 - 6}" width="6" height="${y1 - y0 + 6}"/>`;
    for (const v of [0, 0.5, 1]) s += `<line class="grid" x1="${X0}" y1="${f(Y(v))}" x2="${X1}" y2="${f(Y(v))}"/>` + text(X0 - 8, Y(v) + 4, String(v), 't-num', 'end');
    for (const [key, cls, dash] of series) s += band(tr[key].min, tr[key].max, X, Y, `f-${cls} soft`) + line(tr[key].med, X, Y, `s-${cls}${dash ? ' dash' : ''}`);
    return s + text(X0, y0 - 16, title, 't-title') + extra;
  };
  const A0 = 46, A1 = 176, B0 = 262, B1 = 392;
  const Ya = (v: number) => A1 - v * (A1 - A0), Yb = (v: number) => B1 - v * (B1 - B0);
  const xt = (t: number) => X0 + (t / T) * (X1 - X0);
  let s = panel(A0, A1, 'Four A100 replicas, 400-session surge on replica e0 (3 seeds)',
    [['fleet.EC4_peers', 'good', false], ['fleet.EC4_e0', 'good', true], ['fleet.E4_peers', 'bad', false], ['fleet.E4_e0', 'bad', true]],
    text(X1 - 6, Ya(0.72), 'escape routing with a cap of 32 per replica:', 't-sub k-good', 'end') + text(X1 - 6, Ya(0.72) + 16, 'all four keep their hits', 't-sub k-good', 'end') +
    text(X1 - 6, Ya(0) - 10, 'escape routing, no cap: e0 (dashed) and then its three peers lose every hit', 't-sub k-bad', 'end'));
  s += timeAxis(X0, X1, A1, T, [0, 2000, 4000, 6000, 8000], false);
  s += panel(B0, B1, 'Qwen2.5-32B on four A100s (tensor parallel), 1.50 λ_{ref} (4 seeds)',
    [['t8.noburst', 'good', true], ['t8.burst', 'bad', false], ['t8.rescue', 'cap', false]],
    `<line class="s-cap dash" x1="${f(xt(1800))}" y1="${B0 - 6}" x2="${f(xt(1800))}" y2="${B1}"/>` + text(xt(1800) + 8, Yb(0.2), 'pausing cap of 18 switched on at 1,800 s', 't-sub k-cap') +
    text(xt(5320) + 8, Yb(1) + 20, 'cap released by itself at 4,810 to 5,320 s; hits stay', 't-sub k-cap') +
    text(X1 - 6, Yb(0) - 10, 'burst, no cap', 't-sub k-bad', 'end'));
  s += timeAxis(X0, X1, B1, T, [0, 2000, 4000, 6000, 8000]);
  s += text((X0 + X1) / 2, B1 + 42, 'time since the start of the run (s); lines are medians over seeds, bands the range; grey bar: the surge', 't-sub muted-t', 'middle');
  return svg(W, 444, 'Follow-up hit share over time on two multi-GPU setups. On four A100 replicas with a 400-session surge on one replica, uncapped escape routing takes all four replicas to zero hits, while a cap of 32 per replica keeps all four near one. On Qwen2.5-32B across four GPUs, a pausing cap of 18 engaged at 1,800 seconds brings hits back from zero and releases itself between 4,810 and 5,320 seconds.', s);
}
