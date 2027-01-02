// Rich text editor on the real note page (the default; Settings › Editor), in Chromium, Firefox and
// WebKit, phone and desktop: a note opens without changing, typing and the toolbar give the expected
// Markdown, the [[ picker, cards for pictures/voice notes/files/maths/diagrams, open-at-line, the
// Markdown source switch, pasted Markdown, live editing with a second person, view-only notes, and
// the Markdown choice.
//   PERF_USER=... PERF_PASSWORD=... PERF_USER2=... node scripts/perf/editor-rich.mjs [engines] [profiles]
// The second account must exist; the script makes and deletes its own notes. SHOTS=dir for screenshots.
import { readFileSync } from 'node:fs';
import { BASE, USERS, apiLogin, contextOptions, engines, login } from './lib.mjs';

const pick = (arg, all) => (arg ? arg.split(',') : all);
const names = pick(process.argv[2], ['chromium', 'firefox', 'webkit']);
const kinds = pick(process.argv[3], ['desktop', 'phone']);
const shots = process.env.SHOTS;
const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
const FIXTURE = readFileSync(new URL('../../src/editor/markdown/fixtures/everyday.md', import.meta.url), 'utf8');
const CARDS = [
  '# Cards',
  '',
  '![A picture](/apple-touch-icon.png)',
  '',
  '![🎤 Voice note](/voice-test.webm)',
  '',
  '[📎 Brief.pdf](/uploads/11111111-2222-4333-8444-555555555555.pdf "attachment 836 KB")',
  '',
  'Maths $x^2 + 1$ inline.',
  '',
  '```mermaid',
  'graph TD; A-->B',
  '```',
  '',
  '```js',
  'const a = 1;',
  '```',
].join('\n');

const ana = await apiLogin(USERS.ana);
await apiLogin(USERS.ben); // signs the second account in once, so it exists before the live-editing check
const created = [];
const make = async (title, content, api = ana) => {
  const n = await api('POST', '/notes', { title, content });
  created.push(n.id);
  return n.id;
};
const read = async (id) => (await ana('GET', `/notes/${id}`)).content;
// Saves are debounced and then synced: wait until the server has text that passes `ok`.
async function serverText(id, ok, ms = 12000) {
  const end = Date.now() + ms;
  let c;
  while (Date.now() < end) {
    c = await read(id);
    if (ok(c)) return c;
    await new Promise((r) => setTimeout(r, 400));
  }
  return c;
}
const richPref = () => localStorage.setItem('notes.pref.editor', '"rich"');
const results = [];

for (const name of names) {
  const browser = await engines[name].launch();
  for (const kind of kinds) {
    const r = { engine: name, profile: kind, checks: {} };
    const ctx = await browser.newContext(contextOptions(name, kind));
    await ctx.addInitScript(richPref);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const open = async (id, q = '') => {
      await page.goto(`${BASE}/note/${id}${q}`);
      await page.locator('.wysiwyg').waitFor({ timeout: 20000 });
      await page.waitForTimeout(600);
    };
    try {
      await login(page);
      const tag = `${name}-${kind}-${Date.now() % 100000}`;
      const target = await make(`Target ${tag}`, 'Linked note');
      const id = await make(`Rich ${tag}`, FIXTURE);
      await page.waitForTimeout(300);

      await open(id);
      r.checks.noPreviewButton = (await page.getByRole('button', { name: 'Preview' }).count()) === 0;
      await page.waitForTimeout(1500);
      r.checks.opensUnchanged = (await read(id)) === FIXTURE;
      if (shots) await page.screenshot({ path: `${shots}/${name}-${kind}-open.png` });

      // Typing at the end of the first heading changes only that line.
      await page.locator('.wysiwyg h2').first().click();
      await page.keyboard.press('End');
      await page.keyboard.type(' today');
      let md = await serverText(id, (c) => c !== FIXTURE);
      r.checks.typeInHeading = md === FIXTURE.replace('## Buy at Don Don Donki', '## Buy at Don Don Donki today');
      if (!r.checks.typeInHeading) r.typed = md.slice(0, 120);

      // A new paragraph; then Bold from the toolbar, which also shows as on.
      await page.keyboard.press('Enter');
      await page.keyboard.type('Plain line ');
      await page.getByRole('button', { name: 'Bold', exact: true }).click();
      await page.keyboard.type('strong');
      r.checks.boldShowsOn = (await page.getByRole('button', { name: 'Bold', exact: true }).getAttribute('aria-pressed')) === 'true';
      await page.getByRole('button', { name: 'Bold', exact: true }).click();
      await page.keyboard.type(' and ');
      // The [[ picker: type, pick with Enter, get a link chip.
      await page.keyboard.type('[[Target ' + name.slice(0, 3));
      await page.getByLabel('Link suggestions').getByRole('button').first().waitFor({ timeout: 4000 });
      await page.keyboard.press('Enter');
      md = await serverText(id, (c) => c.includes('[[Target'));
      r.checks.boldAndPicker = md.includes(`Plain line **strong** and [[Target ${tag}]]`);
      r.checks.linkChip = (await page.locator('.wysiwyg .md-wiki').filter({ hasText: `Target ${tag}` }).count()) === 1;

      // Typed [[...]] and a due date become chips as you type.
      await page.keyboard.type(' due 📅 2026-12-24 ok');
      md = await serverText(id, (c) => c.includes(' ok'));
      r.checks.dueChip = md.includes('due 📅 2026-12-24 ok') && (await page.locator('.wysiwyg .due-node').count()) >= 3;
      if (!r.checks.dueChip) r.due = [md.slice(md.indexOf('Plain'), md.indexOf('Plain') + 120), await page.locator('.wysiwyg .due-node').count()];

      // Markdown source switch keeps the text, and back.
      await page.getByRole('button', { name: 'More options' }).click();
      await page.getByRole('menuitem', { name: 'Edit as Markdown' }).click();
      const area = page.getByLabel('Note text').and(page3.locator('textarea'));
      await area.waitFor();
      r.checks.sourceSwitch = (await area.inputValue()) === md;
      await page.getByRole('button', { name: 'More options' }).click();
      await page.getByRole('menuitem', { name: 'Edit as rich text' }).click();
      await page.locator('.wysiwyg').waitFor();

      // Open at a line (Tasks and AI links): that line flashes.
      const line = md.split('\n').findIndex((l) => l.includes('1 large onion'));
      await open(id, `?line=${line}`);
      const flashed = (await page.locator('.wysiwyg .line-flash').allInnerTexts()).join('');
      r.checks.openAtLineFlash = flashed === '1 large onion';
      if (!r.checks.openAtLineFlash) r.flash = flashed;

      // Cards.
      const cards = await make(`Cards ${tag}`, CARDS);
      await open(cards);
      await page.waitForTimeout(1500);
      r.checks.cards = {
        picture: (await page.locator('.wysiwyg .pic-node img').count()) === 1,
        voice: (await page.locator('.wysiwyg .voice-note audio').count()) === 1,
        file: (await page.locator('.wysiwyg .attachment').count()) === 1,
        maths: (await page.locator('.wysiwyg .math-node .katex').count()) === 1,
        diagram: (await page.locator('.wysiwyg .code-node--diagram svg').count()) >= 1,
        codeColours: (await page.locator('.wysiwyg pre .hljs-keyword').count()) >= 1,
      };
      if (shots) await page.screenshot({ path: `${shots}/${name}-${kind}-cards.png`, fullPage: true, scale: 'device' });
      r.checks.cardsUnchanged = (await read(cards)) === CARDS;

      // Pasting Markdown text gives formatted blocks.
      await page.locator('.wysiwyg h1').click();
      await page.keyboard.press('End');
      await page.keyboard.press('Enter');
      // (Firefox drops clipboardData from a made-up paste event, so there this check can't run.)
      const pasted = await page.evaluate(() => {
        const dt = new DataTransfer();
        dt.setData('text/plain', '- pasted one\n- pasted **two**');
        const e = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
        if (!e.clipboardData?.getData('text/plain')) return false;
        document.querySelector('.wysiwyg').dispatchEvent(e);
        return true;
      });
      if (pasted) {
        md = await serverText(cards, (c) => c.includes('pasted'));
        r.checks.pasteMarkdown = md.includes('- pasted one\n- pasted **two**') && (await page.locator('.wysiwyg ul li').filter({ hasText: 'pasted one' }).count()) === 1;
      } else r.skipped = ['pasteMarkdown'];

      // An uploaded picture goes in at the caret as a picture.
      await page.locator('.wysiwyg h1').click();
      await page.keyboard.press('End');
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
      await page.locator('input[type=file][accept="image/*,audio/*"]').setInputFiles({ name: 'dot.png', mimeType: 'image/png', buffer: png });
      md = await serverText(cards, (c) => (c.match(/!\[/g) || []).length > 2, 15000);
      r.checks.upload = /# Cards\n\n!\[dot\]\(\S+\.png\)/.test(md) && (await page.locator('.wysiwyg .pic-node').count()) === 2;
      if (!r.checks.upload) r.uploaded = md.slice(0, 160);

      // A file uploaded into an empty note leaves the caret on a line after its card; a tap under a card
      // that ends the note opens a line there too (there is no text position after a card to tap on).
      const lone = await make(`File only ${tag}`, '');
      await open(lone);
      await page.locator('input[type=file]:not([accept])').setInputFiles({ name: 'doc.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
      await page.locator('.wysiwyg .attachment').waitFor({ timeout: 15000 });
      await page.keyboard.type('after the file');
      md = await serverText(lone, (c) => c.includes('after the file'));
      r.checks.typeAfterUpload = /^\[📎 doc\.txt\]\(\S+ "attachment 5 B"\)\n\nafter the file$/.test(md);
      const cardOnly = await make(`Card only ${tag}`, '[📎 doc.txt](/uploads/x.txt "attachment 5 B")');
      await open(cardOnly);
      await page.locator('.wysiwyg .attachment').waitFor();
      const cardBox = await page.locator('.wysiwyg .attachment').boundingBox();
      const edBox = await page.locator('.wysiwyg').boundingBox();
      const at = [edBox.x + 60, cardBox.y + cardBox.height + 40];
      if (kind === 'phone') await page.touchscreen.tap(...at);
      else await page.mouse.click(...at);
      await page.keyboard.type('tapped below');
      md = await serverText(cardOnly, (c) => c.includes('tapped below'));
      r.checks.tapBelowCard = md === '[📎 doc.txt](/uploads/x.txt "attachment 5 B")\n\ntapped below';
      if (!r.checks.tapBelowCard) r.tapped = md;

      // Live editing: Ben has the note open too; each sees the other's typing and caret.
      const shared = await make(`Live ${tag}`, 'First paragraph.\n\nSecond paragraph.');
      await ana('POST', `/notes/${shared}/collaborators`, { username: USERS.ben, permission: 'edit' });
      const ctx2 = await browser.newContext(contextOptions(name, 'desktop'));
      await ctx2.addInitScript(richPref);
      const page2 = await ctx2.newPage();
      await login(page2, USERS.ben);
      await page2.goto(`${BASE}/note/${shared}`);
      await page2.locator('.wysiwyg').waitFor({ timeout: 20000 });
      await open(shared);
      await page.waitForTimeout(2500);
      await page.locator('.wysiwyg p').last().click();
      await page.keyboard.press('End');
      await page.keyboard.type(' Ana was here.', { delay: 30 });
      await page2.locator('.wysiwyg p', { hasText: 'Ana was here.' }).waitFor({ timeout: 10000 }).catch(() => {});
      r.checks.liveSeesTyping = (await page2.locator('.wysiwyg p', { hasText: 'Ana was here.' }).count()) === 1;
      // Ben types in the first paragraph while Ana's caret stays at the end of hers.
      await page2.locator('.wysiwyg p').first().click();
      await page2.keyboard.press('End');
      await page2.keyboard.type(' Ben too.', { delay: 30 });
      await page.locator('.wysiwyg p', { hasText: 'Ben too.' }).waitFor({ timeout: 10000 }).catch(() => {});
      await page.keyboard.type('!');
      await page.waitForTimeout(2500);
      r.checks.liveMerge = (await page.locator('.wysiwyg').innerText()).includes('First paragraph. Ben too.') && (await page2.locator('.wysiwyg').innerText()).includes('Ana was here.!');
      r.checks.liveCaret = (await page.locator('.wysiwyg .live-caret').count()) >= 1;
      // A word being composed (Android keyboards, CJK input) isn't broken by someone else's edit:
      // their change waits until the word is done.
      if (name === 'chromium') {
        const cdp = await ctx.newCDPSession(page);
        await page.locator('.wysiwyg p').last().click();
        await page.keyboard.press('End');
        await cdp.send('Input.imeSetComposition', { text: ' wor', selectionStart: 4, selectionEnd: 4 });
        await page2.keyboard.type(' More.', { delay: 30 });
        await page.waitForTimeout(2500);
        const during = await page.locator('.wysiwyg').innerText();
        await cdp.send('Input.insertText', { text: ' world' });
        await page.waitForTimeout(2500);
        const after = await page.locator('.wysiwyg').innerText();
        r.checks.composeGuard = !during.includes('More.') && after.includes('Ben too. More.') && after.includes('Ana was here.! world');
        if (!r.checks.composeGuard) r.compose = [during, after];
      }
      if (shots) await page.screenshot({ path: `${shots}/${name}-${kind}-live.png` });
      // A view-only note: the same editor, read-only. Ticking does nothing, links still work.
      const viewOnly = await make(`View ${tag}`, FIXTURE);
      await ana('POST', `/notes/${viewOnly}/collaborators`, { username: USERS.ben, permission: 'view' });
      await page2.goto(`${BASE}/note/${viewOnly}`);
      await page2.locator('.wysiwyg').waitFor({ timeout: 20000 });
      await page2.waitForTimeout(800);
      await page2.locator('.wysiwyg input[type=checkbox]').first().click({ force: true }).catch(() => {});
      await page2.waitForTimeout(1500);
      r.checks.viewOnly = {
        readOnly: (await page2.locator('.wysiwyg[contenteditable=false]').count()) === 1,
        noToolbar: (await page2.getByRole('button', { name: 'Bold', exact: true }).count()) === 0,
        noTick: (await read(viewOnly)) === FIXTURE,
        noteLinks: (await page2.locator('.wysiwyg .md-wiki[tabindex="0"]').count()) >= 2,
      };
      await ctx2.close();
      const want = name === 'chromium' ? 'First paragraph. Ben too. More.\n\nSecond paragraph. Ana was here.! world' : 'First paragraph. Ben too.\n\nSecond paragraph. Ana was here.!';
      r.checks.liveSaved = (await serverText(shared, (c) => c === want)) === want;
      void target;
      // Rich text is the default; with Markdown chosen, there is no reading view and Ctrl+E switches.
      const ctx3 = await browser.newContext(contextOptions(name, kind));
      const page3 = await ctx3.newPage();
      await login(page3);
      await page3.goto(`${BASE}/note/${id}`);
      r.checks.richByDefault = await page3.locator('.wysiwyg').waitFor({ timeout: 20000 }).then(() => true, () => false);
      await page3.evaluate(() => localStorage.setItem('notes.pref.editor', '"markdown"'));
      await page3.reload();
      const field = page3.getByLabel('Note text').and(page3.locator('textarea'));
      await field.waitFor({ timeout: 20000 });
      r.checks.markdownChoice = (await page3.getByRole('button', { name: 'Preview' }).count()) === 0;
      await field.click();
      await page3.keyboard.press(`${mod}+e`);
      r.checks.ctrlESwitches = await page3.locator('.wysiwyg').waitFor({ timeout: 10000 }).then(() => true, () => false);
      await ctx3.close();
    } catch (e) {
      r.error = e.message.split('\n')[0];
    }
    r.pageErrors = errors.slice(0, 3);
    results.push(r);
    console.log(JSON.stringify(r));
    await ctx.close();
  }
  await browser.close();
}

for (const n of created) await ana('DELETE', `/notes/${n}`).catch(() => {});
const flat = (c) => Object.values(c).flatMap((v) => (typeof v === 'object' ? flat(v) : [v]));
const bad = results.filter((x) => x.error || flat(x.checks).some((v) => !v));
console.log(bad.length ? `${bad.length} run(s) with failures` : 'All checks passed');
process.exit(bad.length ? 1 : 0);
