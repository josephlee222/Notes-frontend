// Quick end-to-end checks after a performance change, in one engine (run it for all three):
// list, search, sync of a remote change, a second tab, ticking a card, selection, back to the list,
// live editing between two accounts, and (where service workers run in tests) offline use.
//   node scripts/perf/smoke.mjs firefox
import { engines, contextOptions, login, apiLogin, BASE, USERS, SHARED_NOTE, CARD_OPEN, MARKDOWN_EDITOR } from './lib.mjs';

const engine = process.argv[2] || 'chromium';
const res = {};
const errors = [];
const check = (name, ok) => (res[name] = ok);
const api = await apiLogin(USERS.ana);
const browser = await engines[engine].launch();
const newPage = async (ctx, who) => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${who}: ${String(e).slice(0, 160)}`));
  return p;
};
const ctx = await browser.newContext(contextOptions(engine));
await ctx.addInitScript(MARKDOWN_EDITOR);
const page = await newPage(ctx, 'ana');
const cards = () => page.locator('.MuiCard-root').count();
const editor = (p) => p.locator('textarea[placeholder^="Write in Markdown"]');
await login(page);
check('listLoads', (await cards()) > 100);

// Search, then clear it.
const search = page.locator('input[placeholder^="Search"]').first();
await search.fill('long note perf');
await page.waitForTimeout(1500);
check('searchFindsOne', (await cards()) === 1);
await search.fill('');
await page.waitForTimeout(1500);
check('searchClears', (await cards()) > 100);

// A change made elsewhere shows after a sync.
const { notes } = await api('GET', '/notes');
const target = notes.find((n) => /^Note \d+ /.test(n.title) && !n.content.startsWith('- ['));
const stamp = 'Remote ' + Date.now();
await api('PUT', '/notes/' + target.id, { ...target, title: stamp, base_title: target.title, base_content: target.content, updated_at: new Date().toISOString() });
await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
await page.waitForTimeout(2500);
check('remoteChangeShows', (await page.getByText(stamp).count()) > 0);

// An edit in one tab shows in another.
const tab2 = await newPage(ctx, 'tab2');
await tab2.goto(BASE + '/');
await tab2.waitForSelector('.MuiCard-root');
await tab2.waitForTimeout(1500);
const edit = 'Tab edit ' + Date.now();
await page.goto(BASE + '/note/' + target.id);
await editor(page).waitFor();
await editor(page).click();
await page.keyboard.press('Control+Home');
await page.keyboard.type(edit + ' ');
await page.waitForTimeout(1200);
check('otherTabSeesEdit', (await tab2.getByText(edit).count()) > 0);
await tab2.close();

// Back to the list: ticking a checklist card, selecting a card.
await page.goto(BASE + '/');
await page.waitForSelector('.MuiCard-root');
await page.waitForTimeout(1500);
// Ticked items can move to the bottom, so find the same item again by its label.
const first = page.locator('.MuiCard-root [role=checkbox]').first();
const label = await first.getAttribute('aria-label');
const same = () => page.locator(`.MuiCard-root [role=checkbox][aria-label="${label}"]`).first();
const before = await first.getAttribute('aria-checked');
await first.click();
await page.waitForTimeout(1000);
check('cardTickChanges', (await same().getAttribute('aria-checked')) !== before);
await same().click();
await page.waitForTimeout(800);
await page.locator('.MuiCard-root').nth(3).click({ button: 'right' });
await page.waitForTimeout(600);
check('selectionBar', (await page.getByLabel('Clear selection').count()) > 0);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.evaluate((sel) => document.querySelectorAll(sel)[2]?.click(), CARD_OPEN);
await editor(page).waitFor();
await page.goBack();
await page.waitForTimeout(1500);
check('backToList', (await cards()) > 20);

// Live editing: both accounts type into the shared note and see each other's text.
const ctxBen = await browser.newContext(contextOptions(engine));
await ctxBen.addInitScript(MARKDOWN_EDITOR);
const ben = await newPage(ctxBen, 'ben');
await login(ben, USERS.ben);
for (const p of [page, ben]) {
  await p.goto(BASE + '/note/' + SHARED_NOTE);
  await editor(p).waitFor();
}
await page.waitForTimeout(3000);
const typeAndWait = async (from, to, word) => {
  await editor(from).click();
  await from.keyboard.press('Control+End');
  await from.keyboard.type(' ' + word);
  for (let i = 0; i < 20; i++) {
    if ((await editor(to).inputValue()).includes(word)) return true;
    await to.waitForTimeout(500);
  }
  return false;
};
check('liveAnaToBen', await typeAndWait(page, ben, 'Live' + Date.now()));
check('liveBenToAna', await typeAndWait(ben, page, 'Back' + Date.now()));
await ctxBen.close();

// Offline: pages, maths and backup export with the network off (needs the service worker).
if (contextOptions(engine).serviceWorkers === 'allow') {
  await page.goto(BASE + '/');
  await page.waitForSelector('.MuiCard-root');
  await page.evaluate(() => navigator.serviceWorker.ready);
  let last = -1; // wait for the precache to finish
  for (let i = 0; i < 20; i++) {
    const n = await page.evaluate(async () => { let c = 0; for (const k of await caches.keys()) c += (await (await caches.open(k)).keys()).length; return c; });
    if (n === last) break;
    last = n;
    await page.waitForTimeout(1500);
  }
  await ctx.setOffline(true);
  const visit = async (path, selector) => {
    try {
      await page.goto(BASE + path, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector(selector, { timeout: 15000 });
      return true;
    } catch {
      return false;
    }
  };
  check('offlineList', await visit('/', '.MuiCard-root'));
  for (const [path, sel] of [['/settings', 'text=/Appearance|Theme/i'], ['/tasks', 'text=/Tasks/'], ['/calendar', 'text=/Calendar|Today/'], ['/graph', 'canvas, svg']]) check('offline ' + path, await visit(path, sel));
  const maths = notes.find((n) => n.content.includes('$$E=mc^2$$'));
  // Offline, a note opens in the rich editor (precached) with its maths drawn.
  await page.evaluate(() => localStorage.setItem('notes.pref.editor', '"rich"'));
  await visit('/note/' + maths.id, '.wysiwyg');
  check('offlineMaths', await page.waitForSelector('.wysiwyg .katex', { timeout: 15000 }).then(() => true, () => false));
  await page.evaluate(() => localStorage.setItem('notes.pref.editor', '"markdown"'));
  await visit('/settings', 'text=/Appearance|Theme/i');
  await page.getByText('Export notes').first().click();
  const start = page.getByRole('dialog').getByRole('button', { name: 'Export', exact: true });
  check('offlineExport', await Promise.all([page.waitForEvent('download', { timeout: 30000 }), start.click()]).then(() => true, () => false));
  await ctx.setOffline(false);
}
await browser.close();
const failed = Object.entries(res).filter(([, v]) => v !== true).map(([k]) => k);
console.log(JSON.stringify({ engine, ...res, errors }));
if (failed.length) {
  console.log('Failed:', failed.join(', '));
  process.exit(1);
}
