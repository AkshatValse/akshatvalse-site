// npm run test:visits
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  shouldLog, isSpeculative, isBot, deviceOf, referrerLabel, cleanPath, hourOf, buildVisit, insertArgs,
  pruneBefore, RETENTION_DAYS, optOutRequest, isOptedOut, optOutCookie,
  isCvPath, startsAtZero, skipReason, botKind, claimsModernChromium, fromPathOf, shouldPrune, PRUNE_ONE_IN, INSERT_SQL,
  languageOf, refOf, REF_PATTERN, AUTOMATED_ASNS,
} from './visit.js';

const SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const EDGE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0';
const FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36';
const page = { method: 'GET', hostname: 'akshatvalse.com', pathname: '/research', status: 200, contentType: 'text/html; charset=utf-8', navigate: true };

test('logs a normal page view, and a revalidated one while navigating', () => {
  assert.equal(shouldLog(page), true);
  assert.equal(shouldLog({ ...page, hostname: 'www.akshatvalse.com' }), true);
  assert.equal(shouldLog({ ...page, status: 304, contentType: null, navigate: true }), true);
});

test('skips everything that is not a page view on the real site', () => {
  assert.equal(shouldLog({ ...page, method: 'HEAD' }), false);
  assert.equal(shouldLog({ ...page, method: 'POST' }), false);
  assert.equal(shouldLog({ ...page, hostname: 'akshatvalse-site.pages.dev' }), false);
  assert.equal(shouldLog({ ...page, hostname: 'ea266ca.akshatvalse-site.pages.dev' }), false);
  assert.equal(shouldLog({ ...page, hostname: 'localhost' }), false);
  assert.equal(shouldLog({ ...page, status: 404 }), false);
  assert.equal(shouldLog({ ...page, status: 301 }), false);
  assert.equal(shouldLog({ ...page, status: 304, navigate: false }), false);
  assert.equal(shouldLog({ ...page, contentType: 'image/svg+xml' }), false);
  assert.equal(shouldLog({ ...page, contentType: null }), false);
  assert.equal(shouldLog({ ...page, pathname: '/some-other-file.pdf', contentType: 'application/pdf' }), false);
  assert.equal(shouldLog({ ...page, pathname: '/research/langevin/cover-art.svg' }), false);
  assert.equal(shouldLog({ ...page, pathname: '/404' }), false);
  assert.equal(shouldLog({ ...page, pathname: '/404.html' }), false);
});

test('speculative loads are recognised', () => {
  assert.equal(isSpeculative('prefetch', null), true);
  assert.equal(isSpeculative('prefetch;prerender', null), true);
  assert.equal(isSpeculative('prefetch;anonymous-client-ip', null), true);
  assert.equal(isSpeculative(null, 'prefetch'), true);
  assert.equal(isSpeculative(null, null), false);
});

test('tells people from automated clients', () => {
  for (const ua of [SAFARI, CHROME, EDGE, FIREFOX, IPHONE, ANDROID]) assert.equal(isBot(ua), false, ua);
  for (const ua of [
    null, '',
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36',
    'Mozilla/5.0 (compatible; Google-InspectionTool/1.0)',
    'GoogleOther',
    'LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)',
    'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
    'facebookexternalhit/1.1',
    'Mastodon/4.3.0 (http.rb/5.2.0; +https://mastodon.social/) Bot',
    'Iframely/1.3.1 (+https://iframely.com/docs/about)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 ms-office',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/141.0.0.0 Safari/537.36',
    'curl/8.7.1', 'python-requests/2.32.3', 'Scrapy/2.11.0 (+https://scrapy.org)', 'HTTPie/3.2.2',
    'Mozilla/5.0 (Macintosh) Chrome-Lighthouse',
  ]) assert.equal(isBot(ua), true, String(ua));
});

test('device class', () => {
  assert.equal(deviceOf(IPHONE), 'mobile');
  assert.equal(deviceOf(ANDROID), 'mobile');
  assert.equal(deviceOf(SAFARI), 'desktop');
  assert.equal(deviceOf(null), 'desktop');
});

test('referrers become labels, never arbitrary host names', () => {
  const cases = {
    'https://scholar.google.com/scholar?q=akshat+valse&hl=en': 'scholar.google',
    'https://www.google.com/': 'google',
    'https://www.google.co.in/': 'google',
    'https://gemini.google.com/app': 'gemini',
    'android-app://com.google.android.gm/': 'gmail',
    'https://www.linkedin.com/in/someone/?trk=abc': 'linkedin',
    'android-app://com.linkedin.android/': 'linkedin',
    'https://t.co/abc': 'x',
    'https://outlook.office.com/mail/': 'outlook',
    'https://chatgpt.com/': 'chatgpt',
    'https://akshatvalse.com/research': 'internal',
    'https://www.akshatvalse.com/': 'internal',
    'https://cs.stanford.edu/people/someone/': 'stanford.edu',
    'https://www.iastate.edu/': 'iastate.edu',
    'https://www.cl.cam.ac.uk/teaching/': 'cam.ac.uk',
    'https://students.unimelb.edu.au/': 'unimelb.edu.au',
    'https://jane-doe.github.io/blog/': 'other',
    'https://myproj-git-main-jsmith.vercel.app/': 'other',
    'http://73.12.34.56/': 'other',
    'http://[2001:db8::1]/': 'other',
    'http://192.168.1.23:8080/notes': 'other',
    'http://jsmith-macbook.local/': 'other',
    'http://intranet/': 'other',
    ['https://' + 'a'.repeat(3000) + '.com/']: 'other',
    'not a url': null,
    '': null,
  };
  for (const [ref, want] of Object.entries(cases)) assert.equal(referrerLabel(ref), want, ref.slice(0, 60));
  assert.equal(referrerLabel(null), null);
});

test('paths are normalised and capped', () => {
  assert.equal(cleanPath('/research.html'), '/research');
  assert.equal(cleanPath('/research/'), '/research');
  assert.equal(cleanPath('//research//langevin'), '/research/langevin');
  assert.equal(cleanPath('/Research'), '/research');
  assert.equal(cleanPath('/research/%6Cangevin'), '/research/langevin');
  assert.equal(cleanPath('/%E0%A4%A'), '/%e0%a4%a');
  assert.equal(cleanPath('/index.html'), '/');
  assert.equal(cleanPath('/'), '/');
  assert.equal(cleanPath(''), '/');
  assert.equal(cleanPath('/' + 'x'.repeat(500)).length, 200);
});

test('a row holds exactly the documented fields, at hour precision, and no identifiers', () => {
  const now = new Date('2026-11-10T15:04:05.678Z');
  const v = buildVisit({
    url: 'https://akshatvalse.com/research/inside-the-trap?utm_source=newsletter&email=someone%40example.com#x',
    userAgent: IPHONE,
    acceptLanguage: 'en-US,en;q=0.9',
    referer: 'https://scholar.google.com/scholar?q=prefix+cache',
    speculative: false,
    cf: { country: 'US', asOrganization: 'Iowa State University', asn: 2698, city: 'Ames', latitude: '42.0', clientTcpRtt: 12 },
  }, now);
  assert.deepEqual(v, {
    ts: '2026-11-10T15:00Z',
    path: '/research/inside-the-trap',
    country: 'US',
    org: 'Iowa State University',
    asn: 2698,
    referrer: 'scholar.google',
    from_path: null,
    device: 'mobile',
    bot: 0,
    bot_kind: null,
    lang: 'en',
    ref: null,
  });
  const text = JSON.stringify(v);
  for (const leak of ['utm_source', 'example.com', 'Ames', '42.0', 'iPhone', 'prefix+cache', ':04', ':05']) assert.ok(!text.includes(leak), leak);
  assert.deepEqual(insertArgs(v), ['2026-11-10T15:00Z', '/research/inside-the-trap', 'US', 'Iowa State University', 2698, 'scholar.google', 'mobile', 0, null, null, 'en', null]);
  assert.equal(insertArgs(v).length, 12, 'matches the twelve placeholders of INSERT_SQL');
  assert.equal((INSERT_SQL.match(/\?\d+/g) ?? []).length, 12);
});

test('bot flag: automated beats prefetch', () => {
  const base = { url: 'https://akshatvalse.com/', referer: null, cf: {}, acceptLanguage: 'en-US' };
  assert.equal(buildVisit({ ...base, userAgent: SAFARI, speculative: true }, new Date(0)).bot, 2);
  assert.equal(buildVisit({ ...base, userAgent: 'curl/8', speculative: true }, new Date(0)).bot, 1);
  assert.equal(buildVisit({ ...base, userAgent: SAFARI, speculative: false }, new Date(0)).bot, 0);
});

test('missing Cloudflare data gives nulls, not errors', () => {
  const v = buildVisit({ url: 'https://akshatvalse.com/', userAgent: SAFARI, acceptLanguage: 'en', referer: null, cf: undefined }, new Date(0));
  assert.equal(v.country, null);
  assert.equal(v.org, null);
  assert.equal(v.asn, null);
  assert.equal(v.referrer, null);
  assert.equal(v.path, '/');
});

test('retention cutoff uses the stored format and the right distance', () => {
  const now = new Date('2026-11-10T15:30:00Z');
  const cut = pruneBefore(now);
  assert.match(cut, /^\d{4}-\d{2}-\d{2}T\d{2}:00Z$/);
  assert.equal(Math.round((now - new Date(cut.replace('Z', ':00Z'))) / 86400e3), RETENTION_DAYS);
  assert.ok('2025-10-01T00:00Z' < cut && hourOf(now) > cut);
});

test('owner opt-out', () => {
  assert.equal(optOutRequest(new URLSearchParams('nolog=1')), '1');
  assert.equal(optOutRequest(new URLSearchParams('nolog=0')), '0');
  assert.equal(optOutRequest(new URLSearchParams('nolog=yes')), null);
  assert.equal(optOutRequest(new URLSearchParams('')), null);
  assert.equal(isOptedOut('a=b; nolog=1'), true);
  assert.equal(isOptedOut('nolog=1'), true);
  assert.equal(isOptedOut('nolog=10'), false);
  assert.equal(isOptedOut('xnolog=1'), false);
  assert.equal(isOptedOut(null), false);
  assert.match(optOutCookie('1'), /^nolog=1;.*Max-Age=31536000.*Secure.*HttpOnly/);
  assert.match(optOutCookie('0'), /^nolog=;.*Max-Age=0/);
});

// ---- Stage 2 rules -------------------------------------------------------

const CH = { secFetchMode: 'navigate', secChUa: '"Chromium";v="141", "Not?A_Brand";v="8"', acceptLanguage: 'en-US' };

test('T2/T9: opt-out signals: cookie, Global Privacy Control, Do Not Track, X-No-Log', () => {
  assert.equal(skipReason({ cookie: 'nolog=1' }), 'cookie');
  assert.equal(skipReason({ secGpc: '1' }), 'gpc');
  assert.equal(skipReason({ dnt: '1' }), 'dnt');
  assert.equal(skipReason({ xNoLog: '1' }), 'header');
  assert.equal(skipReason({ secGpc: ' 1 ' }), 'gpc');
  for (const off of [{}, undefined, { secGpc: '0' }, { dnt: '0' }, { dnt: 'null' }, { xNoLog: '0' }, { cookie: 'theme=x' }, { xNoLog: 'yes' }]) {
    assert.equal(skipReason(off), null, JSON.stringify(off));
  }
});

test('T3: the CV is matched by pattern, and PROFILE.cvPdf in src/data/site.ts keeps matching it', () => {
  assert.equal(isCvPath('/akshat-valse-cv-2026-11.pdf'), true);
  assert.equal(isCvPath('/akshat-valse-cv-2027-01.pdf'), true);
  for (const no of ['/akshat-valse-cv.pdf', '/cv.pdf', '/akshat-valse-cv-2026-11.pdf.html', '/x/akshat-valse-cv-2026-11.pdf', '/akshat-valse-cv-26-11.pdf', '/research']) {
    assert.equal(isCvPath(no), false, no);
  }
  const site = readFileSync(new URL('../src/data/site.ts', import.meta.url), 'utf8');
  const m = /cvPdf:\s*'([^']+)'/.exec(site);
  assert.ok(m, 'PROFILE.cvPdf is declared in src/data/site.ts');
  assert.equal(isCvPath(m[1]), true, `PROFILE.cvPdf (${m[1]}) no longer matches the CV pattern in analytics/visit.js; update CV_PATH`);
});

test('T3: a CV download counts when the request has no Range, or a range from byte 0', () => {
  const cv = { method: 'GET', hostname: 'akshatvalse.com', pathname: '/akshat-valse-cv-2026-11.pdf', status: 200, contentType: 'application/pdf', navigate: false };
  assert.equal(shouldLog(cv), true, 'full fetch');
  assert.equal(shouldLog({ ...cv, status: 206, range: 'bytes=0-' }), true);
  assert.equal(shouldLog({ ...cv, status: 206, range: 'bytes=0-65535' }), true);
  assert.equal(shouldLog({ ...cv, status: 206, range: 'bytes=65536-131071' }), false, 'a range from the middle');
  assert.equal(shouldLog({ ...cv, status: 206, range: 'bytes=-500' }), false, 'a suffix range');
  assert.equal(shouldLog({ ...cv, range: 'bytes=1-' }), false);
  assert.equal(shouldLog({ ...cv, method: 'HEAD' }), false);
  assert.equal(shouldLog({ ...cv, contentType: 'text/html' }), false);
  assert.equal(shouldLog({ ...cv, status: 404 }), false);
  assert.equal(shouldLog({ ...cv, hostname: 'akshatvalse-site.pages.dev' }), false);
  assert.equal(startsAtZero(null), true);
  assert.equal(startsAtZero('bytes=0-0'), true);
  assert.equal(startsAtZero('bytes=10-20'), false);
});

test('T5: the kind of automated fetch', () => {
  const kind = (userAgent, rest = {}) => botKind({ userAgent, ...rest });
  assert.equal(kind(SAFARI, { acceptLanguage: 'en-US' }), null);
  assert.equal(kind(CHROME, CH), null);
  assert.equal(kind('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot'), 'assistant');
  assert.equal(kind('Mozilla/5.0 (compatible; Claude-User/1.0; +Claude-User@anthropic.com)'), 'assistant');
  assert.equal(kind('Mozilla/5.0 (compatible; Perplexity-User/1.0)'), 'assistant');
  assert.equal(kind('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)'), 'ai-crawler');
  assert.equal(kind('Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)'), 'ai-crawler');
  assert.equal(kind('Mozilla/5.0 (compatible; CCBot/2.0; +http://commoncrawl.org/faq/)'), 'ai-crawler');
  assert.equal(kind('LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)'), 'preview');
  assert.equal(kind('Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)'), 'preview');
  assert.equal(kind('facebookexternalhit/1.1'), 'preview');
  assert.equal(kind('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), 'search');
  assert.equal(kind('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36'), 'search');
  assert.equal(kind('Mozilla/5.0 (Macintosh) Chrome-Lighthouse'), 'monitor');
  assert.equal(kind('Mozilla/5.0 (compatible; UptimeRobot/2.0)'), 'monitor');
  assert.equal(kind('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/141.0.0.0 Safari/537.36'), 'headless');
  assert.equal(kind('curl/8.7.1'), 'script');
  assert.equal(kind('python-requests/2.32.3'), 'script');
  assert.equal(kind('SomeUnnamedBot/0.1'), 'script');
  assert.equal(kind(null), 'script');
  assert.equal(kind(''), 'script');
});

test('T5: no Accept-Language means automated', () => {
  assert.equal(botKind({ userAgent: SAFARI }), 'script');
  assert.equal(botKind({ userAgent: SAFARI, acceptLanguage: '' }), 'script');
  assert.equal(botKind({ userAgent: SAFARI, acceptLanguage: 'en-US' }), null);
  assert.equal(botKind({ userAgent: FIREFOX, acceptLanguage: 'en-US,en;q=0.5' }), null);
  const v = buildVisit({ url: 'https://akshatvalse.com/', userAgent: SAFARI, cf: {} }, new Date(0));
  assert.equal(v.bot, 1);
  assert.equal(v.bot_kind, 'script');
});

test('T9: a browser-looking client without the headers a current Chrome or Edge always sends is headless', () => {
  assert.equal(botKind({ userAgent: CHROME, acceptLanguage: 'en-US' }), 'headless', 'no Sec-Fetch-Mode, no Sec-CH-UA');
  assert.equal(botKind({ userAgent: CHROME, acceptLanguage: 'en-US', secFetchMode: 'navigate' }), 'headless', 'no Sec-CH-UA');
  assert.equal(botKind({ userAgent: CHROME, acceptLanguage: 'en-US', secChUa: '"Chromium";v="141"' }), 'headless', 'no Sec-Fetch-Mode');
  assert.equal(botKind({ userAgent: EDGE, acceptLanguage: 'en-US' }), 'headless');
  assert.equal(botKind({ userAgent: CHROME, ...CH }), null, 'a real Chrome sends both');
  assert.equal(botKind({ userAgent: EDGE, ...CH }), null);
  // Safari and Firefox never send Sec-CH-UA and are not held to it.
  assert.equal(botKind({ userAgent: SAFARI, acceptLanguage: 'en-US' }), null);
  assert.equal(botKind({ userAgent: FIREFOX, acceptLanguage: 'en-US' }), null);
  assert.equal(botKind({ userAgent: IPHONE, acceptLanguage: 'en-US' }), null);
  // An old Chrome, iOS Chrome and Android web views are not asserted to send the headers.
  assert.equal(claimsModernChromium('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/79.0.3945.88 Safari/537.36'), false);
  assert.equal(claimsModernChromium('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/141.0.0.0 Mobile/15E148 Safari/604.1'), false);
  assert.equal(claimsModernChromium('Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/141.0.0.0 Mobile Safari/537.36'), false);
  assert.equal(claimsModernChromium(CHROME), true);
  assert.equal(claimsModernChromium(EDGE), true);
});

test('T6: from_path is the cleaned path of an internal referrer, never a query string', () => {
  assert.equal(fromPathOf('https://akshatvalse.com/research/inside-the-trap?utm=x&email=a%40b.c#s'), '/research/inside-the-trap');
  assert.equal(fromPathOf('https://www.akshatvalse.com/About.html'), '/about');
  assert.equal(fromPathOf('https://akshatvalse.com/'), '/');
  assert.equal(fromPathOf('https://scholar.google.com/scholar?q=x'), null);
  assert.equal(fromPathOf('https://evil.example/akshatvalse.com/research'), null);
  assert.equal(fromPathOf(null), null);
  const v = buildVisit({ url: 'https://akshatvalse.com/research', userAgent: SAFARI, acceptLanguage: 'en', referer: 'https://akshatvalse.com/about?x=1', cf: {} }, new Date(0));
  assert.equal(v.referrer, 'internal');
  assert.equal(v.from_path, '/about');
  assert.ok(!JSON.stringify(v).includes('x=1'));
});

test('T8: pruning happens on about one write in fifty', () => {
  assert.equal(PRUNE_ONE_IN, 50);
  assert.equal(shouldPrune(() => 0), true);
  assert.equal(shouldPrune(() => 0.0199), true);
  assert.equal(shouldPrune(() => 0.02), false);
  assert.equal(shouldPrune(() => 0.99), false);
  let n = 0;
  const rng = (() => { let x = 12345; return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }; })();
  for (let i = 0; i < 20000; i++) if (shouldPrune(rng)) n++;
  assert.ok(n > 250 && n < 550, `about 400 of 20000, got ${n}`);
});

test('language: the first subtag of the first Accept-Language entry, two letters or nothing', () => {
  const cases = [
    ['ko-KR,ko;q=0.9,en-US;q=0.8', 'ko'], ['en-US,en;q=0.9', 'en'], ['DE', 'de'], ['zh-Hant-TW', 'zh'], [' fr ; q=1', 'fr'],
    ['fil-PH', null], ['*', null], ['', null], [null, null], [undefined, null], ['e1', null], ['x-klingon', null],
    ['en-US,' + 'a'.repeat(5000), 'en'],
  ];
  for (const [h, want] of cases) assert.equal(languageOf(h), want, String(h));
});

test('ref: kept only when it matches the pattern; everything else is stripped', () => {
  const q = (s) => new URL(`https://akshatvalse.com/research${s}`).searchParams;
  assert.equal(String(REF_PATTERN), '/^[a-z0-9-]{1,32}$/');
  for (const [s, want] of [
    ['?ref=talk', 'talk'], ['?ref=icml-2027', 'icml-2027'], ['?ref=' + 'a'.repeat(32), 'a'.repeat(32)], ['?utm_source=x&ref=mail-1', 'mail-1'],
    ['?ref=Talk', null], ['?ref=' + 'a'.repeat(33), null], ['?ref=', null], ['?ref=a%20b', null], ['?ref=a.b', null], ['?ref=a_b', null],
    ['?ref=jane%40example.com', null], ['?ref=%E2%9C%93', null], ['', null], ['?nolog=1', null],
  ]) assert.equal(refOf(q(s)), want, s);
  const v = buildVisit({ url: 'https://akshatvalse.com/research?ref=talk&utm_source=newsletter&email=a@b.c', userAgent: SAFARI, acceptLanguage: 'ko-KR' }, new Date());
  assert.equal(v.ref, 'talk');
  assert.equal(v.lang, 'ko');
  assert.equal(v.path, '/research');
  for (const leak of ['newsletter', 'a@b.c', 'utm', 'KR']) assert.ok(!JSON.stringify(v).includes(leak), leak);
  assert.equal(buildVisit({ url: 'https://akshatvalse.com/?ref=<script>', userAgent: SAFARI, acceptLanguage: 'en' }, new Date()).ref, null);
});

test('a network on the automated list is automated whatever its user agent; others are not', () => {
  assert.ok(AUTOMATED_ASNS.has(132203));
  const h = { userAgent: CHROME, acceptLanguage: 'en-US', secFetchMode: 'navigate', secChUa: '"Chromium";v="141"' };
  assert.equal(botKind({ ...h, asn: 132203 }), 'listed-network');
  assert.equal(botKind({ ...h, asn: 2698 }), null);
  assert.equal(botKind({ ...h, asn: null }), null);
  // A more specific kind from the user agent still wins.
  assert.equal(botKind({ ...h, userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)', asn: 132203 }), 'search');
  const v = buildVisit({ url: 'https://akshatvalse.com/', userAgent: CHROME, acceptLanguage: 'en', secFetchMode: 'navigate', secChUa: 'x', cf: { asn: 132203, asOrganization: '6 COLLYER QUAY' } }, new Date());
  assert.equal(v.bot, 1);
  assert.equal(v.bot_kind, 'listed-network');
});

test('referrer labels: AI assistants and research sites', () => {
  for (const [ref, want] of [
    ['https://chatgpt.com/', 'chatgpt'], ['https://chat.openai.com/c/1', 'chatgpt'], ['android-app://com.openai.chat/', 'chatgpt'],
    ['https://www.perplexity.ai/search/x', 'perplexity'], ['https://claude.ai/chat/1', 'claude'],
    ['https://gemini.google.com/app/1', 'gemini'], ['https://copilot.microsoft.com/chats/1', 'copilot'], ['https://m365copilot.com/', 'copilot'],
    ['https://chat.deepseek.com/', 'deepseek'], ['https://notebooklm.google.com/', 'notebooklm'], ['https://www.google.com/', 'google'],
    ['https://www.alphaxiv.org/abs/1', 'arxiv'], ['https://huggingface.co/papers/1', 'hugging face'], ['https://dblp.org/pid/1', 'dblp'],
    ['https://dl.acm.org/doi/1', 'acm'], ['https://ieeexplore.ieee.org/x', 'ieee'], ['https://openreview.net/forum?id=1', 'openreview'],
    ['https://inf.ethz.ch/people/x', 'ethz.ch'], ['https://www.mpi-inf.mpg.de/x', 'mpg.de'], ['https://cs.utoronto.ca/~x', 'utoronto.ca'],
    ['https://www.anl.gov/', 'anl.gov'], ['https://cs.stanford.edu/x', 'stanford.edu'], ['https://www.cl.cam.ac.uk/', 'cam.ac.uk'],
    ['https://notethz.ch/', 'other'], ['https://ethz.ch.evil.example/', 'other'], ['https://example.gov/', 'other'],
  ]) assert.equal(referrerLabel(ref), want, ref);
});
