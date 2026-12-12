// Keystroke time, Markdown editor vs the rich text editor (note page and test page), on the same 47 KB note: Chromium phone
// with a 4x slower CPU (like interact.mjs), key press to next frame.   node scripts/perf/editor-compare.mjs
import { BASE, INIT, apiLogin, contextOptions, engines, login, pct, throttle, USERS } from './lib.mjs';

const api = await apiLogin(USERS.ana);
const longText = (() => {
  // Same generator as the test page's "Long note".
  const words = 'alpha beta gamma delta meeting project groceries idea plan travel budget code review design sprint garden recipe book film music workout'.split(' ');
  let x = 7;
  const w = () => words[(x = (x * 31 + 17) % 9973) % words.length];
  const out = [];
  for (let i = 0; out.join('\n').length < 47000; i++) {
    if (i % 10 === 0) out.push(`## Section ${i / 10 + 1}`);
    if (i % 4 === 3) out.push(`- [ ] ${w()} ${w()} ${w()} 📅 2026-12-${String(1 + (i % 28)).padStart(2, '0')}`);
    else out.push(Array.from({ length: 40 }, w).join(' ') + (i % 5 === 0 ? ` **${w()}** [[${w()}]]` : '') + '.\n');
  }
  return out.join('\n');
})();
const note = await api('POST', '/notes', { title: 'Long typing test', content: longText });

async function run(open, rich = false) {
  const browser = await engines.chromium.launch();
  const ctx = await browser.newContext(contextOptions('chromium', 'phone'));
  await ctx.addInitScript(INIT);
  if (rich) await ctx.addInitScript(() => localStorage.setItem('notes.pref.editor', '"rich"'));
  const page = await ctx.newPage();
  await login(page);
  await open(page);
  const cdp = await ctx.newCDPSession(page);
  await throttle(cdp, true);
  await page.evaluate(() => (window.__perf.keys = []));
  await page.keyboard.type(' the quick brown fox jumps over the lazy dog again and again', { delay: 60 });
  await page.waitForTimeout(500);
  const keys = await page.evaluate(() => window.__perf.keys);
  await browser.close();
  return { keys: keys.length, median: Math.round(pct(keys, 0.5)), p95: Math.round(pct(keys, 0.95)) };
}

const current = await run(async (page) => {
  await page.goto(`${BASE}/note/${note.id}`);
  const ta = page.locator('textarea').nth(1);
  await ta.waitFor();
  await page.waitForTimeout(1000);
  await ta.evaluate((el) => {
    const at = Math.floor(el.value.length / 2);
    el.focus();
    el.setSelectionRange(at, at);
  });
});
const richPage = await run(async (page) => {
  await page.goto(`${BASE}/note/${note.id}`);
  await page.locator('.wysiwyg').waitFor();
  await page.waitForTimeout(1000);
  const p = page.locator('.wysiwyg p').nth(40);
  await p.scrollIntoViewIfNeeded();
  await p.click();
}, true);
const wysiwyg = await run(async (page) => {
  await page.goto(`${BASE}/lab/editor`);
  await page.getByLabel('Load', { exact: true }).click();
  await page.getByRole('option', { name: /Long note/ }).click();
  await page.waitForTimeout(1000);
  const p = page.locator('.wysiwyg p').nth(40);
  await p.scrollIntoViewIfNeeded();
  await p.click();
});
await api('DELETE', `/notes/${note.id}`);
console.log(JSON.stringify({ current, richPage, wysiwyg }));
