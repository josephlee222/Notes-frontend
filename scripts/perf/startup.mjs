// Start-up timings: the sign-in screen on a first visit (cold) and a signed-in reload of the notes
// list (warm, served by the service worker). Median of N runs.
//   node scripts/perf/startup.mjs chromium phone 3      engines: chromium firefox webkit; profiles: phone desktop
import { engines, contextOptions, INIT, login, BASE, r, median, throttle } from './lib.mjs';

const [engine = 'chromium', profile = 'desktop', runs = 3] = process.argv.slice(2);
const slow = engine === 'chromium' && profile === 'phone';
const tbt = (lt) => lt.reduce((s, [, d]) => s + Math.max(0, d - 50), 0);
const longest = (lt) => Math.max(0, ...lt.map((x) => x[1]));
const res = { cold: [], warm: [] };
const browser = await engines[engine].launch();
for (let i = 0; i < +runs; i++) {
  const ctx = await browser.newContext(contextOptions(engine, profile));
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  let cdp = null;
  let bytes = 0;
  if (engine === 'chromium') {
    cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    cdp.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength));
    if (slow) await throttle(cdp, true);
  }
  const t0 = Date.now();
  await page.goto(BASE + '/login', { waitUntil: 'load' });
  await page.locator('input[autocomplete=username]').waitFor();
  const inputReady = Date.now() - t0;
  await page.waitForTimeout(1500);
  const c = await page.evaluate(() => ({ fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime, lcp: __perf.lcp, lt: __perf.lt }));
  res.cold.push({ fcp: r(c.fcp), lcp: r(c.lcp), tbt: r(tbt(c.lt)), longest: r(longest(c.lt)), inputReady, kb: cdp ? r(bytes / 1024) : null });
  if (slow) await throttle(cdp, false);
  await login(page);
  await page.waitForTimeout(2000);
  await page.reload();
  await page.waitForTimeout(1500); // the service worker now controls the page
  if (slow) await throttle(cdp, true);
  bytes = 0;
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => __perf.firstCard, null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  const w = await page.evaluate(() => ({ fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime, lcp: __perf.lcp, lt: __perf.lt, card: __perf.firstCard, cls: __perf.cls, nodes: document.getElementsByTagName('*').length }));
  res.warm.push({ fcp: r(w.fcp), lcp: r(w.lcp), firstCard: r(w.card), tbt: r(tbt(w.lt)), longest: r(longest(w.lt)), cls: +w.cls.toFixed(3), domNodes: w.nodes, kb: cdp ? r(bytes / 1024) : null });
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify({ engine, profile, cold: median(res.cold), warm: median(res.warm) }));
