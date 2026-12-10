// npm run test:visits — the event lists (analytics/events.js) and what the
// pages and figures send.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { EVENTS, SECTIONS, MAX_EVENTS, outboundLabel, eventOf } from './events.js';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

test('outbound links are stored as a destination label only', () => {
  const site = 'akshatvalse.com';
  for (const [href, want] of [
    ['https://arxiv.org/abs/2611.08902', 'arxiv'], ['https://arxiv.org/pdf/2611.08902', 'pdf'], ['https://export.arxiv.org/abs/1', 'arxiv'],
    ['https://example.org/paper.pdf', 'pdf'], ['https://github.com/AkshatValse/surviving-llm-stampede', 'github'],
    ['https://scholar.google.com/citations?user=x', 'scholar'], ['https://www.linkedin.com/in/x', 'linkedin'],
    ['mailto:avalse@iastate.edu', 'email'], ['https://shikun.io/projects/clarity', 'other'], ['http://example.com/', 'other'],
    ['https://akshatvalse.com/research', null], ['https://www.akshatvalse.com/', null], ['https://akshatvalse.com/akshat-valse-cv-2026-11.pdf', null],
    ['javascript:void(0)', null], ['tel:+1', null], ['not a url', null], ['', null],
  ]) assert.equal(outboundLabel(href, site), want, href);
  for (const href of ['https://arxiv.org/abs/1', 'mailto:x@y.z', 'https://q.example/']) assert.ok(EVENTS.out.includes(outboundLabel(href, site)), href);
});

test('only labels on the lists are accepted, and sections only for their page', () => {
  assert.deepEqual(eventOf('out:arxiv', '/'), { kind: 'out', label: 'arxiv' });
  assert.deepEqual(eventOf('section:abstract', '/research/inside-the-trap'), { kind: 'section', label: 'abstract' });
  for (const [s, path] of [['section:abstract', '/research'], ['out:arxiv.org', '/'], ['toString:x', '/'], ['section:constructor', '/research/inside-the-trap'],
    ['sim:', '/'], [':x', '/'], ['sim:trap-start ', '/'], [42, '/'], [null, '/']]) assert.equal(eventOf(s, path), null, String(s));
  assert.ok(MAX_EVENTS >= 16);
});

test('every label a figure sends is on the list', () => {
  const dir = new URL('src/scripts/', root);
  const sent = new Set();
  for (const f of readdirSync(dir)) for (const m of read(`src/scripts/${f}`).matchAll(/(?:note|tell)\('([^']+)'\)/g)) sent.add(m[1]);
  assert.ok(sent.has('sim:trap-start') && sent.has('sim:trap-burst') && sent.has('sim:trap-cap') && sent.has('sim:trap-end'), [...sent].join());
  for (const s of sent) assert.ok(eventOf(s, '/'), s);
});

test('the paper page has one h1, and its section headings are h2 with the ids in SECTIONS, in order', () => {
  const page = read('src/pages/research/inside-the-trap.astro');
  assert.equal((page.match(/<h1\b/g) ?? []).length, 0, 'the page title, from ProjectLayout, is the only h1');
  const ids = [...page.matchAll(/<h2 class="section-heading" id="([a-z0-9-]+)">/g)].map((m) => m[1]);
  assert.deepEqual(ids, SECTIONS['/research/inside-the-trap']);
});

test('the Content-Security-Policy stays as strict', () => {
  const csp = read('public/_headers').match(/Content-Security-Policy: (.*)/)[1];
  assert.match(csp, /connect-src 'self' https:\/\/cloudflareinsights\.com;/);
  assert.match(csp, /form-action 'none'/);
  assert.match(csp, /default-src 'self';/);
  assert.doesNotMatch(csp, /unsafe-eval/);
  assert.doesNotMatch(csp.match(/script-src[^;]*/)[0], /unsafe-inline/);
});
