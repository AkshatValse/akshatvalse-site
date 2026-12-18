/**
 * Home-page lists. Every item is taken from the public CV (src/pages/cv.astro,
 * cv/cv.tex), the public GitHub profile README or the owner's own statement (the
 * spring 2027 Dean's award, Dec. 2026), and dates are the ones stated there.
 * Items dated only by year are not news. NEWS and AWARDS entries are HTML.
 */
import { ARXIV_THRASHING_ID, ARXIV_THRASHING } from './site';

const SWAPP = '<a href="https://swapp.cs.iastate.edu/">SwAPP Lab</a>';
const LAS_2026 = 'https://news.las.iastate.edu/2026/07/20/las-undergraduate-students-propel-research-projects-forward/';

const thrashingLink = ARXIV_THRASHING_ID
  ? `, <a href="${ARXIV_THRASHING}">arXiv:${ARXIV_THRASHING_ID}</a>`
  : ' (arXiv submission)';

export const NEWS: { date: string; html: string }[] = [
  { date: 'Dec. 2026', html: `New preprint with Mahdi Samani and Ali Jannesari (${SWAPP}): <a href="/research/prefix-cache-thrashing"><em>Prefix-Cache Thrashing: Stability Limits and Admission Control in LLM Agent Serving</em></a>${thrashingLink}.` },
  { date: 'Dec. 2026', html: 'Finished two Fall 2026 course projects; what each built and found is on its page: <a href="/research/agent-reliability">agent reliability</a> (COMS 6720) and <a href="/research/online-calibration">early-feedback calibration of volatility forecasts</a> (COMS 6730, code now public).' },
  { date: 'Dec. 2026', html: `Received the LAS Dean's High Impact Award for Undergraduate Research for spring 2027, for my work with Ali Jannesari in the ${SWAPP} on <a href="/research/inside-the-trap">prefix-cache collapse in LLM agent serving</a>.` },
  { date: 'Nov. 2026', html: `Preprint with Ali Jannesari (${SWAPP}) posted: <a href="/research/inside-the-trap"><em>Inside the Trap: A Renewal Law for Prefix-Cache Collapse in LLM Agent Serving</em></a>, <a href="https://arxiv.org/abs/2611.08902">arXiv:2611.08902</a>. The code, all real-engine data and every registration are public.` },
  { date: 'Fall 2026', html: 'Taking four PhD-level (6000-series) courses: measure-theoretic probability (STAT 6541) and advanced topics in machine learning (COMS 6730), artificial intelligence (COMS 6720) and high-performance computing (COMS 6250).' },
  { date: 'Aug. 2026', html: 'Started three projects: <a href="/research/inside-the-trap">metastable failures in prefix-cached LLM agent serving</a> with Ali Jannesari, <a href="/research/online-calibration">early-feedback calibration of volatility forecasts</a> with Hongyang Gao, and <a href="/research/agent-reliability">reliability of tool-using LLM agents</a> with Yang Li.' },
  { date: '2026', html: `<a href="${LAS_2026}">LAS Dean's High Impact Award for Undergraduate Research</a>, spring 2026, for my work with Ruoyu Wu on rare-event simulation for load-balancing systems.` },
  { date: 'May 2026', html: 'Joined David Herzog on <a href="/research/langevin">Langevin sampling and diffusion estimation</a> (funded by NSF award DMS-2246491) and Jue Yan on the <a href="/research/neural-pde-stability">stability of cell-average neural networks for PDEs</a> (funded by the NSF D4 NRT; joint with Mengyuan Yang).' },
  { date: 'Nov. 2024', html: 'Undergraduate Research Fellow with Ruoyu Wu on <a href="/research/large-deviations">large deviations and rare events in queueing systems</a>.' },
  { date: 'Aug. 2024', html: "Entered Iowa State University's Honors Program, working toward four degrees." },
];

/** Manuscripts and their stage (Dec. 2026). The two course projects have final course reports, not manuscripts. */
export const MANUSCRIPTS: { title: string; authors: string; status: string; href?: string }[] = [
  { title: 'Langevin Dynamics and Transport-Coefficient Estimation for Molecular Systems', authors: 'With D. Herzog, O. Smith and D. Wu', status: 'In preparation', href: '/research/langevin' },
  { title: 'Stability Certificates for Cell-Average-Based Neural Network Solvers: von Neumann Analysis of Trained Flux Networks', authors: 'With M. Yang and J. Yan', status: 'In preparation', href: '/research/neural-pde-stability' },
];

export const AWARDS: string[] = [
  "LAS Dean's High Impact Award for Undergraduate Research, Spring 2027 (with Prof. Ali Jannesari)",
  `<a href="${LAS_2026}">LAS Dean's High Impact Award for Undergraduate Research</a>, Spring 2026 (with Prof. Ruoyu Wu)`,
  'Schillmoeller Family Scholarship in Statistics',
  'Mead Fund Award in Statistics',
  'James L. Cornette Mathematics and Interdisciplinary Studies Award',
  "Dean's List, every semester",
];
