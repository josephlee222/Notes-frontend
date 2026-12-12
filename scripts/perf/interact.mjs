// Interaction costs on a signed-in list of about 300 notes: a background sync with nothing new, typing
// in search, scrolling, typing in a long note and (Chromium) memory after opening 15 notes.
//   node scripts/perf/interact.mjs webkit desktop        SKIP_MEM=1 skips the memory step
import { engines, contextOptions, profiles, INIT, login, BASE, LONG_NOTE, CARD_OPEN, r, pct, MARKDOWN_EDITOR } from './lib.mjs';

const [engine = 'chromium', profile = 'desktop'] = process.argv.slice(2);
const slow = engine === 'chromium' && profile === 'phone';
const browser = await engines[engine].launch();
const ctx = await browser.newContext(contextOptions(engine, profile));
await ctx.addInitScript(MARKDOWN_EDITOR);
await ctx.addInitScript(INIT);
await ctx.addInitScript(() => {
  // Counts full reads of the notes store (each one means the whole list was re-read from IndexedDB).
  __perf.getAll = 0;
  const g = IDBObjectStore.prototype.getAll;
  IDBObjectStore.prototype.getAll = function (...a) {
    if (this.name === 'notes') __perf.getAll++;
    return g.apply(this, a);
  };
});
const page = await ctx.newPage();
const cdp = engine === 'chromium' ? await ctx.newCDPSession(page) : null;
if (cdp) await cdp.send('Performance.enable');
const cpu = (rate) => cdp?.send('Emulation.setCPUThrottlingRate', { rate });
const metrics = async () => (cdp ? Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])) : null);
// Main-thread time spent while fn runs (Chromium only).
const busy = async (fn) => {
  const a = await metrics();
  await fn();
  const b = await metrics();
  return a ? { scriptMs: r((b.ScriptDuration - a.ScriptDuration) * 1000), taskMs: r((b.TaskDuration - a.TaskDuration) * 1000) } : {};
};

await login(page);
await page.reload();
await page.waitForSelector('.MuiCard-root');
await page.waitForTimeout(3000);
if (slow) await cpu(4);
const out = { engine, profile };

// 1. Background sync with nothing new (the app syncs when the tab becomes visible).
{
  const runs = [];
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => { __perf.getAll = 0; __perf.startFrames(); });
    const b = await busy(async () => { await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(2500); });
    const f = await page.evaluate(() => ({ ...__perf.stopFrames(), getAll: __perf.getAll }));
    runs.push({ ...b, maxFrame: r(f.max), getAll: f.getAll });
    await page.waitForTimeout(500);
  }
  out.syncNoop = { taskMs: pct(runs.map((x) => x.taskMs ?? 0), 0.5), maxFrame: pct(runs.map((x) => x.maxFrame), 0.5), idbGetAllPerSync: runs[1].getAll };
}
// 2. Typing in search: key press to next frame.
{
  const search = page.locator('input[placeholder^="Search"]').first();
  await search.click();
  await page.waitForTimeout(800);
  await page.evaluate(() => (__perf.keys = []));
  const b = await busy(async () => { await search.pressSequentially('design review', { delay: 120 }); await page.waitForTimeout(1500); });
  const k = await page.evaluate(() => __perf.keys);
  out.searchTyping = { p50: r(pct(k, 0.5)), p95: r(pct(k, 0.95)), max: r(Math.max(...k)), ...b };
  await search.fill('');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);
}
// 3. Scrolling the list.
{
  const { width, height } = profiles[profile].viewport;
  await page.mouse.move(width / 2, height / 2);
  await page.evaluate(() => __perf.startFrames());
  const b = await busy(async () => {
    for (let i = 0; i < 20; i++) {
      // Mobile WebKit has no mouse wheel.
      await page.mouse.wheel(0, 500).catch(() => page.evaluate(() => (document.getElementById('page-scroll') || document.scrollingElement).scrollBy(0, 500)));
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(500);
  });
  const f = await page.evaluate(() => __perf.stopFrames());
  out.scroll = { maxFrame: r(f.max), jankyFrames: f.janky, frames: f.frames, ...b };
}
// 4. Typing in a long note.
{
  if (slow) await cpu(1);
  await page.goto(BASE + '/note/' + LONG_NOTE);
  await page.waitForSelector('textarea');
  await page.waitForTimeout(3000);
  if (slow) await cpu(4);
  await page.locator('textarea[placeholder^="Write in Markdown"]').click();
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(500);
  await page.evaluate(() => { __perf.keys = []; __perf.startFrames(); });
  const b = await busy(async () => { await page.keyboard.type(' quick brown fox jumps over the lazy dog', { delay: 90 }); await page.waitForTimeout(3000); });
  const k = await page.evaluate(() => __perf.keys);
  const f = await page.evaluate(() => __perf.stopFrames());
  out.editorTyping = { p50: r(pct(k, 0.5)), p95: r(pct(k, 0.95)), max: r(Math.max(...k)), maxFrameIncludingSave: r(f.max), ...b };
}
// 5. Memory after opening and closing 15 notes. Clicks and waits go through page.evaluate and boolean
// waitForFunction: an element handle (locator, waitForSelector) would keep old DOM alive and fake a leak.
if (cdp && !process.env.SKIP_MEM) {
  await cpu(1);
  await page.goto(BASE + '/'); // a fresh page, so no element handle from the steps above is kept
  await page.waitForFunction(() => !!document.querySelector('.MuiCard-root'));
  await page.waitForTimeout(5000);
  const heap = async () => {
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.collectGarbage');
    await page.waitForTimeout(300);
    const m = await metrics();
    return { mb: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, listeners: m.JSEventListeners };
  };
  const before = await heap();
  for (let i = 0; i < 15; i++) {
    await page.evaluate(([sel, n]) => document.querySelectorAll(sel)[n]?.click(), [CARD_OPEN, 4 + i]);
    await page.waitForFunction(() => location.pathname.startsWith('/note/'));
    await page.waitForTimeout(500);
    await page.goBack();
    await page.waitForTimeout(700);
  }
  await page.waitForTimeout(1500);
  out.memory = { before, after15Notes: await heap() };
}
await browser.close();
console.log(JSON.stringify(out));
