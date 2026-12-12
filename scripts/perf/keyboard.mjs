// On-screen keyboard check (phone profile): the note toolbar must sit above the keyboard and the caret
// above the toolbar after typing at the end of a long note. Playwright has no keyboard, so it is faked:
//   resize  - the page shrinks, as Chrome/Firefox on Android do with interactive-widget=resizes-content
//   ios     - only visualViewport shrinks, as in Safari (keyboardInset.js covers that)
//   PERF_USER=... PERF_PASSWORD=... node scripts/perf/keyboard.mjs [chromium|firefox|webkit] [ios]
import { BASE, USERS, apiLogin, contextOptions, engines, login } from './lib.mjs';
const ana = await apiLogin(USERS.ana);
const eng = process.argv[2] || 'chromium';
const b = await engines[eng].launch();
const opts = contextOptions(eng, 'phone');
const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' });
const fakeVV = process.argv[3] === 'ios';
if (fakeVV) await ctx.addInitScript(() => {
  // Safari-like: keyboard covers the page, only the visual viewport shrinks.
  const t = new EventTarget();
  let h = null;
  Object.defineProperty(window, 'visualViewport', { value: t });
  Object.defineProperties(t, { height: { get: () => h ?? innerHeight }, offsetTop: { value: 0 }, width: { get: () => innerWidth } });
  window.__kb = (px) => { h = px ? innerHeight - px : null; t.dispatchEvent(new Event('resize')); };
});
const page = await ctx.newPage();
await login(page);
const body = Array.from({ length: 40 }, (_, i) => `Paragraph ${i + 1}.`).join('\n\n');
const n = await ana('POST', '/notes', { title: 'Keyboard', content: body });
await page.goto(`${BASE}/note/${n.id}`);
await page.locator('.wysiwyg').waitFor();
await page.waitForTimeout(800);
await page.locator('.wysiwyg p').last().click();
const H = opts.viewport.height, KB = 300;
if (fakeVV) await page.evaluate((kb) => window.__kb(kb), KB);
else await page.setViewportSize({ width: opts.viewport.width, height: H - KB });
await page.waitForTimeout(400);
for (let i = 0; i < 4; i++) { await page.keyboard.press('End'); await page.keyboard.press('Enter'); await page.keyboard.type(`New line ${i}`); }
await page.waitForTimeout(500);
const r = await page.evaluate(() => {
  const bar = document.querySelector('[aria-label="Insert"]').closest('.MuiPaper-root').getBoundingClientRect();
  const s = getSelection().getRangeAt(0).getBoundingClientRect();
  return { barTop: Math.round(bar.top), barBottom: Math.round(bar.bottom), caretBottom: Math.round(s.bottom), kb: getComputedStyle(document.documentElement).getPropertyValue('--kb-inset') };
});
const visibleBottom = H - KB;
const ok = r.barBottom <= visibleBottom + 1 && r.caretBottom <= r.barTop;
console.log(eng, fakeVV ? 'ios' : 'resize', ok ? 'ok' : 'FAIL', JSON.stringify(r));
if (!ok) process.exitCode = 1;
await ana('DELETE', `/notes/${n.id}`);
await b.close();
