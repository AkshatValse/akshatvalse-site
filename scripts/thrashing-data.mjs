// Builds src/data/thrashing.json, the measured series the Prefix-Cache Thrashing page draws.
// Usage: node scripts/thrashing-data.mjs <dir>
// <dir> is the paper's figure folder: reproduce/figures in github.com/AkshatValse/prefix-cache-thrashing
// (fig_trajectories_plotted.csv, fig_outcomes_plotted.csv, fig_policies_plotted.csv, data/boundary_cuts.csv),
// plus fig1_lean/fig1_lean_data.csv, the per-run series behind the paper's Figure 1.
// Nothing is fitted or smoothed here: the script only selects columns and rounds to three decimals.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = process.argv[2];
if (!dir) { console.error('usage: node scripts/thrashing-data.mjs <figures dir>'); process.exit(1); }
const csv = (name) => {
  const [head, ...rows] = readFileSync(join(dir, name), 'utf8').trim().split(/\r?\n/);
  const split = (line) => line.match(/("([^"]*)"|[^,]*)(,|$)/g).slice(0, -1).map((c) => c.replace(/,$/, '').replace(/^"|"$/g, ''));
  const keys = split(head);
  return rows.map((r) => Object.fromEntries(split(r).map((v, i) => [keys[i], v])));
};
const r3 = (v) => (v === '' || v === undefined ? null : Math.round(Number(v) * 1000) / 1000);

// Figure 1: three matched arms at 1.65 lambda_ref on the default platform, three seeds each, 60 s bins.
const fig1 = {};
for (const r of csv('fig1_lean/fig1_lean_data.csv')) {
  if (r.panel !== 'a') continue;
  const g = (fig1[r.group] ??= {}), s = (g[r.seed] ??= { hit: [], sessions: [] });
  s.hit.push(r3(r.fu_hit)); s.sessions.push(r3(r.sessions));
}
// Multi-GPU trajectories: 100 s bins, median and range over seeds.
const traj = {};
for (const r of csv('fig_trajectories_plotted.csv')) {
  const s = (traj[`${r.panel}.${r.series}`] ??= { med: [], min: [], max: [] });
  s.med.push(r3(r.fu_hit_median)); s.min.push(r3(r.fu_hit_min)); s.max.push(r3(r.fu_hit_max));
}
// End-of-run follow-up hit share of every run of the five-setup burst test.
const outcomes = {};
for (const r of csv('fig_outcomes_plotted.csv')) ((outcomes[`${r.configuration}|${r.rate}`] ??= {})[r.variant] ??= []).push(r3(r.end_hit_followup));
// Rate cuts after a burst.
const cuts = csv('data/boundary_cuts.csv').map((r) => ({ row: r.row, level: Number(r.level), n: Number(r.n), back: Number(r.k_recovered), fell: r.k_fell === '' ? null : Number(r.k_fell), rose: r.k_rose === '' ? null : Number(r.k_rose) }));
// Policy benchmark.
const policies = csv('fig_policies_plotted.csv').map((r) => ({ arm: r.arm, p95: Number(r.first_reply_p95_s), onTime: Number(r.on_time_sessions_per_s) }));

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/thrashing.json');
writeFileSync(out, JSON.stringify({ fig1, traj, outcomes, cuts, policies }) + '\n');
console.log('wrote', out);
