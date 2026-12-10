/**
 * Visit logging for akshatvalse.com: which pages are read, and from which
 * networks. Pure functions only, so they can be tested without Cloudflare;
 * functions/_middleware.js and functions/api/read.js do the I/O. The privacy
 * note at /privacy says the same things in plain words; keep the three (this
 * header, the README section "Visitor analytics", /privacy) in step.
 *
 * What one page-view row (table `visits`) holds, and nothing else:
 *   ts         the hour of the view, UTC ("2026-11-10T15:00Z")
 *   path       the page's path, without any query string or fragment; also
 *              the path of the CV PDF when it is downloaded
 *   country    two-letter country code, as Cloudflare reports it
 *   org        the name of the network the visitor connects from (the
 *              organisation that owns its autonomous system): a university,
 *              a company, or a home or mobile provider
 *   asn        that network's number
 *   referrer   a label for where the visit came from: a known site
 *              ("google", "scholar.google", "linkedin", ...), a university
 *              domain ("stanford.edu"), "internal", "other", or null (direct)
 *   from_path  when the referrer is this site, the path of the page the reader
 *              came from (no query string); otherwise null
 *   device     'mobile' (phones, Android tablets) or 'desktop' (all else)
 *   lang       the browser's primary language: the first subtag of the first
 *              entry of Accept-Language ("ko" for "ko-KR,ko;q=0.9,en;q=0.8"),
 *              kept only if it is two letters; otherwise null
 *   ref        an outreach tag from the page's ?ref= parameter, kept only if
 *              it matches REF_PATTERN (^[a-z0-9-]{1,32}$, as in ?ref=talk);
 *              anything else, and every other query parameter, is dropped
 *   bot        0 a person, 1 automated, 2 a browser prefetch (the page may or
 *              may not have been opened)
 *   bot_kind   for bot = 1, what kind of automated fetch: 'assistant' (an AI
 *              assistant fetching the page for a person), 'preview' (a link
 *              preview in chat, mail or social), 'search', 'ai-crawler',
 *              'monitor', 'headless' (claims to be a current Chrome or Edge
 *              but lacks headers that browser always sends), 'listed-network'
 *              (from a network in AUTOMATED_ASNS, whose traffic is automated
 *              whatever its user agent says), 'script' (any other automated
 *              client); otherwise null. A label derived from
 *              the user agent and other request headers; the user agent
 *              itself is never stored.
 *
 * What one read row (table `reads`, sent by src/scripts/read-beacon.js when a
 * page is hidden or left) holds: ts, path, country, org, asn, device as above,
 * plus two buckets, never raw values: `dwell`, how long the page was visible
 * ('<10s', '10-30s', '30s-2m', '2-5m', '5-15m', '>15m'), and `scroll`, the
 * deepest point reached in quarters of the page (1 to 4).
 *
 * What one event row (table `events`, carried by the same beacon; lists in
 * analytics/events.js) holds: ts, path, country, org, asn, device as above,
 * plus `kind` and `label`, both from fixed lists, never values: 'sim' (a live
 * figure started; for the trap figure also how far its replay got: 'trap-burst',
 * 'trap-cap', 'trap-end'), 'out' (a link to another site was followed, stored
 * only as 'arxiv', 'pdf', 'github', 'scholar', 'linkedin', 'email' or 'other'),
 * 'copy' (the BibTeX 'citation' or an 'email' address was copied; what was
 * copied is never read beyond that), 'section' (a section heading of a paper
 * page came into view, by the heading's id). Each at most once per page load.
 *
 * Not logged at all: a request that carries Sec-GPC: 1 or DNT: 1, the header
 * X-No-Log: 1, or the owner's opt-out cookie (set by opening /?nolog=1).
 *
 * Never stored: IP addresses, user-agent strings, full referrer URLs or
 * arbitrary referrer host names, query strings (except a ref tag that matches
 * REF_PATTERN), the full Accept-Language header, cookies' contents, link
 * addresses, copied text, or any identifier of a reader. Rows hold no identifier, but on a very small network
 * a few rows in the same hour may well be one person; treat the data that way.
 * Rows older than RETENTION_DAYS (400 days) are deleted, checked on about one
 * write in PRUNE_ONE_IN (50).
 */

export const SITE_HOSTS = new Set(['akshatvalse.com', 'www.akshatvalse.com']);
export const MAX_PATH = 200;
export const RETENTION_DAYS = 400;
export const PRUNE_ONE_IN = 50;

/** Outreach tags (?ref=...) are kept only when they match this; the owner
 *  puts them in links he sends. Anything else is dropped. */
export const REF_PATTERN = /^[a-z0-9-]{1,32}$/;

/** Networks whose page views are automated, whatever the user agent says:
 *  many views of many pages and never a read. By number, so a rename does not
 *  matter. Add a network only from that pattern, not to hide a reader. */
export const AUTOMATED_ASNS = new Set([
  132203, // "6 COLLYER QUAY", a cloud network
  // Added 2026-12-10: cloud and hosting networks with five or more page views
  // in 30 days and not one read (npm run visitors).
  45090,  // Tencent Cloud (CN): one page, every day, never a read
  9009,   // M247 ("UAB code200"), a hosting network many proxies use
  396982, // Google Cloud
  137409, // "Private Customer": every page twice within one hour
  212238, // "Private Customer", a proxy network in several countries
  14061,  // DigitalOcean
  24940,  // Hetzner
  31898,  // Oracle Cloud
  50300,  // CustodianDC
  60068,  // Datacamp (CDN77)
  218785, // TC Datacenter
  197170, // TechTies
  16276,  // OVH
  14618,  // Amazon AWS
  18779,  // EGIHosting
  25369,  // Hydra Communications
  20473,  // Vultr
  62874,  // web2objects
  203273, // NetCrafters
]);

/** User agents that are not a person reading the page. Link-preview fetchers
 *  (LinkedIn, Slack, iMessage...) and AI assistants fetching a page for a user
 *  count here too: they mean someone shared or asked about a link. */
const BOT_UA = new RegExp([
  String.raw`bot\b`, String.raw`bot/`, 'crawl', 'spider', 'slurp', 'archiver', 'bingpreview', 'facebookexternalhit',
  'embedly', 'iframely', 'cardyb', 'preview', 'whatsapp', 'skypeuripreview', 'mastodon', 'headless', 'phantomjs',
  'lighthouse', 'pagespeed', 'google-inspectiontool', 'googleother', 'pingdom', 'uptime', 'monitor', 'scanner',
  'dataprovider', 'externalfetcher', String.raw`-user\b`, 'read-aloud', 'ms-office', 'python', 'scrapy', String.raw`curl/`,
  String.raw`wget/`, 'httpie', 'httpclient', 'http-client', String.raw`http\.rb`, 'go-http', String.raw`java/`, 'okhttp', 'axios',
  'node-fetch', 'undici', 'libwww', 'feedfetcher', 'validator',
].join('|'), 'i');

/** The kind of automated fetch, from the user agent. Checked in order; the
 *  first match wins. An automated client that matches none is 'script'. */
const KIND_PATTERNS = [
  ['assistant', /chatgpt-user|claude-user|claude-web|perplexity-user|mistralai-user|duckassistbot|meta-externalfetcher|-user\b/i],
  ['ai-crawler', /gptbot|oai-searchbot|claudebot|claude-searchbot|anthropic-ai|ccbot|perplexitybot|bytespider|amazonbot|applebot-extended|cohere-ai|diffbot|meta-externalagent|imagesiftbot|omgili|timpibot|youbot/i],
  ['preview', /linkedinbot|slackbot|slack-imgproxy|facebookexternalhit|facebot|twitterbot|whatsapp|telegrambot|discordbot|skypeuripreview|mastodon|embedly|iframely|cardyb|bingpreview|redditbot|pinterest|vkshare|preview|ms-office/i],
  ['search', /googlebot|google-inspectiontool|googleother|bingbot|msnbot|duckduckbot|slurp|baiduspider|yandex|applebot|petalbot|seznambot|sogou|exabot|ahrefsbot|semrushbot|mj12bot|dotbot|feedfetcher|archive\.org_bot|ia_archiver|archiver|crawl|spider/i],
  ['monitor', /pingdom|uptime|monitor|lighthouse|pagespeed|gtmetrix|statuscake|site24x7|scanner|validator|healthcheck|datadog|newrelic/i],
  ['headless', /headlesschrome|headless|phantomjs|puppeteer|playwright|selenium/i],
];

const MOBILE_UA = /mobi|android|iphone|ipod/i;

/** Paths of files, not pages. _routes.json keeps most of these away from the
 *  function; this is the backstop. */
const ASSET_PATH = /\.(?:css|js|mjs|map|json|xml|txt|pdf|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|mp4|webm)$/i;

/** The CV, matched by pattern so that the dated file name can change each
 *  month (public/akshat-valse-cv-YYYY-MM.pdf, named in PROFILE.cvPdf). */
const CV_PATH = /^\/akshat-valse-cv-\d{4}-\d{2}\.pdf$/i;

/** Sites worth naming as referrers. Checked in order; the first match wins.
 *  Anything not listed here (and not a university) is stored as "other". */
const SOURCES = [
  [/^scholar\.google\./, 'scholar.google'],
  [/^mail\.google\.com$|^com\.google\.android\.gm$/, 'gmail'],
  [/^gemini\.google\.com$|^bard\.google\.com$/, 'gemini'],
  [/^notebooklm\.google\.com$/, 'notebooklm'],
  [/(^|\.)google\.[a-z.]+$|^com\.google\.android\.googlequicksearchbox$/, 'google'],
  [/(^|\.)bing\.com$/, 'bing'],
  [/(^|\.)duckduckgo\.com$/, 'duckduckgo'],
  [/^search\.brave\.com$/, 'brave search'],
  [/(^|\.)ecosia\.org$/, 'ecosia'],
  [/(^|\.)kagi\.com$/, 'kagi'],
  [/(^|\.)yahoo\.com$/, 'yahoo'],
  [/(^|\.)baidu\.com$/, 'baidu'],
  [/(^|\.)yandex\.[a-z.]+$/, 'yandex'],
  [/(^|\.)linkedin\.com$|^lnkd\.in$|^com\.linkedin\.android$/, 'linkedin'],
  [/(^|\.)github\.com$/, 'github'],
  [/^t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/, 'x'],
  [/(^|\.)reddit\.com$/, 'reddit'],
  [/^news\.ycombinator\.com$/, 'hacker news'],
  [/(^|\.)bsky\.app$/, 'bluesky'],
  [/(^|\.)(facebook|instagram)\.com$|(^|\.)threads\.net$/, 'meta'],
  [/(^|\.)youtube\.com$/, 'youtube'],
  [/(^|\.)outlook\.(live|office|office365)\.com$|(^|\.)outlook\.cloud\.microsoft$|(^|\.)office\.com$|^com\.microsoft\.office\.outlook$/, 'outlook'],
  [/(^|\.)arxiv\.org$|^alphaxiv\.org$/, 'arxiv'],
  [/(^|\.)paperswithcode\.com$|^huggingface\.co$/, 'hugging face'],
  [/(^|\.)connectedpapers\.com$/, 'connected papers'],
  [/(^|\.)elicit\.com$|(^|\.)consensus\.app$|(^|\.)scite\.ai$/, 'research assistant'],
  [/(^|\.)dblp\.(org|uni-trier\.de)$/, 'dblp'],
  [/(^|\.)acm\.org$/, 'acm'],
  [/(^|\.)ieee\.org$/, 'ieee'],
  [/(^|\.)usenix\.org$/, 'usenix'],
  [/(^|\.)mlsys\.org$|(^|\.)neurips\.cc$|(^|\.)icml\.cc$|(^|\.)iclr\.cc$/, 'conference'],
  [/(^|\.)semanticscholar\.org$/, 'semantic scholar'],
  [/(^|\.)researchgate\.net$/, 'researchgate'],
  [/(^|\.)orcid\.org$/, 'orcid'],
  [/(^|\.)openreview\.net$/, 'openreview'],
  [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$|^com\.openai\.chat$/, 'chatgpt'],
  [/(^|\.)perplexity\.ai$/, 'perplexity'],
  [/(^|\.)claude\.ai$|^com\.anthropic\.claude$/, 'claude'],
  [/(^|\.)copilot\.microsoft\.com$|^copilot\.cloud\.microsoft$|^m365copilot\.com$/, 'copilot'],
  [/(^|\.)gemini\.google$|^com\.google\.android\.apps\.bard$/, 'gemini'],
  [/(^|\.)deepseek\.com$/, 'deepseek'],
  [/(^|\.)kimi\.(com|ai)$|(^|\.)moonshot\.cn$/, 'kimi'],
  [/(^|\.)grok\.com$/, 'grok'],
  [/(^|\.)you\.com$|(^|\.)phind\.com$|(^|\.)poe\.com$|(^|\.)mistral\.ai$/, 'ai assistant'],
];

/** Universities and research labs whose domain carries no "edu" or "ac"
 *  (those are matched by rule): stored like a university, as the domain
 *  ("cs.ethz.ch" -> "ethz.ch"). */
const RESEARCH_DOMAINS = new Set([
  'ethz.ch', 'epfl.ch', 'uzh.ch', 'cern.ch', 'tum.de', 'lmu.de', 'mpg.de', 'uni-heidelberg.de', 'tu-berlin.de',
  'tu-darmstadt.de', 'rwth-aachen.de', 'uni-stuttgart.de', 'inria.fr', 'cnrs.fr', 'ens.fr', 'sorbonne-universite.fr',
  'tudelft.nl', 'uva.nl', 'cwi.nl', 'kth.se', 'chalmers.se', 'dtu.dk', 'ku.dk', 'aalto.fi', 'helsinki.fi',
  'utoronto.ca', 'ubc.ca', 'mcgill.ca', 'uwaterloo.ca', 'mila.quebec', 'vectorinstitute.ai', 'riken.jp', 'csiro.au',
  'anl.gov', 'ornl.gov', 'lbl.gov', 'llnl.gov', 'lanl.gov', 'sandia.gov', 'pnnl.gov', 'nersc.gov', 'nrel.gov',
  'nist.gov', 'nasa.gov', 'nsf.gov', 'allenai.org',
]);

/** Whether a path is the CV PDF. */
export function isCvPath(pathname) {
  return CV_PATH.test(pathname ?? '');
}

/** A PDF viewer fetches in ranges. A download counts when the request has no
 *  Range header, or its range starts at byte 0. */
export function startsAtZero(range) {
  return !range || /^\s*bytes\s*=\s*0\s*-/i.test(range);
}

/** Whether a request/response pair is something to log at all. */
export function shouldLog({ method, hostname, pathname, status, contentType, navigate, range }) {
  if (method !== 'GET') return false;
  if (!SITE_HOSTS.has(hostname)) return false;
  if (isCvPath(pathname)) {
    if (!startsAtZero(range)) return false;
    if (status === 200 || status === 206) return /^application\/pdf\b/i.test(contentType ?? '');
    if (status === 304) return Boolean(navigate);
    return false;
  }
  if (ASSET_PATH.test(pathname)) return false;
  if (cleanPath(pathname) === '/404') return false;
  // A fresh page, or a cached page the browser revalidated while navigating
  // (304s carry no content type).
  if (status === 200) return /^text\/html\b/i.test(contentType ?? '');
  if (status === 304) return Boolean(navigate);
  return false;
}

/** Why a request must not be logged, or null. `secGpc`, `dnt` and `xNoLog` are
 *  the raw header values; `cookie` is the Cookie header. */
export function skipReason({ cookie, secGpc, dnt, xNoLog } = {}) {
  if (isOptedOut(cookie)) return 'cookie';
  if (secGpc?.trim() === '1') return 'gpc';
  if (dnt?.trim() === '1') return 'dnt';
  if (xNoLog?.trim() === '1') return 'header';
  return null;
}

/** Whether request headers mark a speculative load (prefetch or prerender). */
export function isSpeculative(purpose, xMoz) {
  return /prefetch|prerender/i.test(purpose ?? '') || /prefetch/i.test(xMoz ?? '');
}

export function isBot(userAgent) {
  return !userAgent || BOT_UA.test(userAgent);
}

/** Whether a user agent claims a current Chrome or Edge (version 100 or later).
 *  Those browsers always send Sec-Fetch-Mode and, over HTTPS, Sec-CH-UA.
 *  Safari and Firefox are never matched (they send no Sec-CH-UA), nor are
 *  iOS browsers or in-app web views, which may omit the headers. */
export function claimsModernChromium(userAgent) {
  const ua = userAgent ?? '';
  if (/\bwv\b|CriOS|EdgiOS|FxiOS|FBAN|FBAV|Instagram|LinkedInApp|Snapchat|MicroMessenger|GSA\//i.test(ua)) return false;
  const m = /\b(?:Chrome|Edg|EdgA)\/(\d+)/.exec(ua);
  return Boolean(m) && Number(m[1]) >= 100;
}

/**
 * What kind of automated fetch a request is, or null for a person. `kind` is
 * derived from the user agent and these request headers, and is stored in
 * place of the user agent. A request with no Accept-Language is automated, and
 * so is one that claims a current Chrome or Edge without Sec-Fetch-Mode or
 * Sec-CH-UA ('headless'), and so is any request from a network in
 * AUTOMATED_ASNS ('listed-network').
 * @param {{ userAgent?: string|null, acceptLanguage?: string|null, secFetchMode?: string|null, secChUa?: string|null, asn?: number|null }} h
 * @returns {string|null}
 */
export function botKind({ userAgent, acceptLanguage, secFetchMode, secChUa, asn } = {}) {
  const ua = userAgent ?? '';
  if (!ua) return 'script';
  for (const [kind, re] of KIND_PATTERNS) if (re.test(ua)) return kind;
  if (BOT_UA.test(ua)) return 'script';
  if (AUTOMATED_ASNS.has(asn)) return 'listed-network';
  if (claimsModernChromium(ua) && (!secFetchMode || !secChUa)) return 'headless';
  if (!acceptLanguage) return 'script';
  return null;
}

export function deviceOf(userAgent) {
  return MOBILE_UA.test(userAgent ?? '') ? 'mobile' : 'desktop';
}

/** A label for the referring site, never its full host name unless it is a
 *  university domain. */
export function referrerLabel(referer) {
  if (!referer) return null;
  let host;
  try {
    host = new URL(referer).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
  if (!host) return null;
  if (SITE_HOSTS.has(host) || SITE_HOSTS.has('www.' + host)) return 'internal';
  for (const [re, label] of SOURCES) if (re.test(host)) return label;
  // Universities: keep the institution's domain, drop any department or
  // personal subdomain. "cs.stanford.edu" -> "stanford.edu",
  // "www.cl.cam.ac.uk" -> "cam.ac.uk", "unimelb.edu.au" -> "unimelb.edu.au".
  const labels = host.split('.');
  if (/^[a-z0-9-]+$/.test(labels.join('')) && labels.length >= 2) {
    if (labels.at(-1) === 'edu') return labels.slice(-2).join('.');
    if (labels.length >= 3 && /^(ac|edu)$/.test(labels.at(-2)) && /^[a-z]{2}$/.test(labels.at(-1))) return labels.slice(-3).join('.');
    // Universities named under a country code alone, and research labs.
    const two = labels.slice(-2).join('.');
    if (RESEARCH_DOMAINS.has(two)) return two;
  }
  return 'other';
}

/** The browser's primary language: the first subtag of the first entry of
 *  Accept-Language, if it is two letters ("ko-KR,ko;q=0.9" -> "ko"); else null. */
export function languageOf(acceptLanguage) {
  const first = String(acceptLanguage ?? '').split(',')[0].split(';')[0].trim().split('-')[0].toLowerCase();
  return /^[a-z]{2}$/.test(first) ? first : null;
}

/** The outreach tag of a page URL's ?ref=, if it matches REF_PATTERN; else null. */
export function refOf(searchParams) {
  const v = searchParams.get('ref');
  return v !== null && REF_PATTERN.test(v) ? v : null;
}

/** The path of the page a reader came from, when the referrer is this site;
 *  otherwise null. Path only: no query string, no fragment. */
export function fromPathOf(referer) {
  if (referrerLabel(referer) !== 'internal') return null;
  try {
    return cleanPath(new URL(referer).pathname);
  } catch {
    return null;
  }
}

/** Normalise a path: decoded, lower case, single slashes, no trailing ".html"
 *  (Pages serves /research for research.html), no trailing slash except the
 *  root, capped in length. */
export function cleanPath(pathname) {
  let p = pathname || '/';
  try { p = decodeURI(p); } catch { /* keep as sent */ }
  p = p.toLowerCase().replace(/\/{2,}/g, '/').replace(/\.html$/, '').replace(/\/index$/, '/');
  if (p.length > 1) p = p.replace(/\/+$/, '');
  return p.slice(0, MAX_PATH) || '/';
}

/** The hour of a time, UTC, in the stored format. */
export function hourOf(date) {
  return date.toISOString().slice(0, 13) + ':00Z';
}

/**
 * Build the row for one logged request.
 * @param {{ url: string, userAgent?: string|null, referer?: string|null, speculative?: boolean,
 *           acceptLanguage?: string|null, secFetchMode?: string|null, secChUa?: string|null,
 *           cf?: { country?: string, asOrganization?: string, asn?: number } }} req
 * @param {Date} now
 */
export function buildVisit({ url, userAgent, referer, speculative, acceptLanguage, secFetchMode, secChUa, cf }, now) {
  const { pathname, searchParams } = new URL(url);
  const asn = Number.isInteger(cf?.asn) ? cf.asn : null;
  const kind = botKind({ userAgent, acceptLanguage, secFetchMode, secChUa, asn });
  const bot = kind ? 1 : speculative ? 2 : 0;
  return {
    ts: hourOf(now),
    path: cleanPath(pathname),
    country: typeof cf?.country === 'string' ? cf.country.slice(0, 2) : null,
    org: typeof cf?.asOrganization === 'string' ? cf.asOrganization.slice(0, 120) : null,
    asn,
    referrer: referrerLabel(referer),
    from_path: fromPathOf(referer),
    device: deviceOf(userAgent),
    bot,
    bot_kind: kind,
    lang: languageOf(acceptLanguage),
    ref: refOf(searchParams),
  };
}

export const INSERT_SQL =
  'INSERT INTO visits (ts, path, country, org, asn, referrer, device, bot, bot_kind, from_path, lang, ref) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)';

/** Retention, for every table that holds rows. */
export const PRUNE_SQLS = [
  'DELETE FROM visits WHERE ts < ?1',
  'DELETE FROM reads WHERE ts < ?1',
  'DELETE FROM events WHERE ts < ?1',
];

/** Rows with ts before this are past retention. */
export function pruneBefore(now) {
  return hourOf(new Date(now.getTime() - RETENTION_DAYS * 86400e3));
}

/** True on about one write in PRUNE_ONE_IN. `rng` returns a number in [0, 1). */
export function shouldPrune(rng = Math.random) {
  return rng() * PRUNE_ONE_IN < 1;
}

export function insertArgs(v) {
  return [v.ts, v.path, v.country, v.org, v.asn, v.referrer, v.device, v.bot, v.bot_kind, v.from_path, v.lang, v.ref];
}

/** Opting out: the owner opens /?nolog=1 once per browser so his own visits
 *  are not counted (/?nolog=0 undoes it). Returns '1', '0' or null. */
export function optOutRequest(searchParams) {
  const v = searchParams.get('nolog');
  return v === '1' || v === '0' ? v : null;
}

export function isOptedOut(cookieHeader) {
  return /(?:^|;\s*)nolog=1(?:;|$)/.test(cookieHeader ?? '');
}

export function optOutCookie(value) {
  return value === '1'
    ? 'nolog=1; Max-Age=31536000; Path=/; Secure; HttpOnly; SameSite=Lax'
    : 'nolog=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax';
}
