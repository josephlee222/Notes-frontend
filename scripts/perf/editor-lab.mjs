// WYSIWYG editor checks on the test page (/lab/editor) in Chromium, Firefox and WebKit, phone and
// desktop: the note opens unchanged, typing and formatting give the expected Markdown, checklists
// tick, every note on the device reads back, and keystroke time on a 47 KB note.
//   node scripts/perf/editor-lab.mjs [chromium,firefox,webkit] [phone,desktop]   (SHOTS=dir for screenshots)
import { BASE, contextOptions, engines, login } from './lib.mjs';

const pick = (arg, all) => (arg ? arg.split(',') : all);
const names = pick(process.argv[2], ['chromium', 'firefox', 'webkit']);
const kinds = pick(process.argv[3], ['desktop', 'phone']);
const shots = process.env.SHOTS;
const results = [];

// The panel updates once typing pauses.
const markdown = async (page) => (await page.waitForTimeout(400), page.locator('[data-testid=lab-markdown]').innerText());
const status = async (page) => (await page.waitForTimeout(400), page.locator('[data-testid=lab-status]').innerText());

for (const name of names) {
  const browser = await engines[name].launch();
  for (const kind of kinds) {
    const r = { engine: name, profile: kind, checks: {} };
    const ctx = await browser.newContext(contextOptions(name, kind));
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
    try {
      await login(page);
      await page.goto(BASE + '/lab/editor');
      await page.locator('.wysiwyg').waitFor();
      await page.waitForTimeout(500);
      r.checks.opensUnchanged = /Text unchanged/.test(await status(page));
      if (shots) await page.screenshot({ path: `${shots}/${name}-${kind}-open.png` });

      // Type at the end of the first heading.
      await page.locator('.wysiwyg h2').first().click();
      await page.keyboard.press('End');
      await page.keyboard.type(' today');
      let md = await markdown(page);
      r.checks.typeInHeading = md.startsWith('## Buy at Don Don Donki today\n- [ ] Boneless');

      // A new paragraph, a list from "- ", bold with the shortcut.
      await page.keyboard.press('Enter');
      await page.keyboard.type('Plain line');
      await page.keyboard.press('Enter');
      await page.keyboard.type('- first');
      await page.keyboard.press('Enter');
      await page.keyboard.type('second ');
      await page.keyboard.press(`${mod}+b`);
      await page.keyboard.type('bold');
      await page.keyboard.press(`${mod}+b`);
      md = await markdown(page);
      r.checks.listAndBold = md.includes('## Buy at Don Don Donki today\n\nPlain line\n\n- first\n- second **bold**\n\n- [ ] Boneless');

      // Tick the first checklist item.
      await page.locator('ul[data-type=taskList] > li input[type=checkbox]').first().click();
      md = await markdown(page);
      r.checks.tickTask = md.includes('- [x] Boneless chicken thighs, 250 g');

      // Undo everything: the note goes back to exactly what it was.
      for (let i = 0; i < 30; i++) await page.keyboard.press(`${mod}+z`);
      await page.waitForTimeout(200);
      r.checks.undoToOriginal = /Text unchanged/.test(await status(page));
      if (!r.checks.undoToOriginal) r.undoStatus = await status(page);

      // Keystroke time on a long note: type in the middle of it.
      await page.locator('[data-testid=lab-status]').scrollIntoViewIfNeeded();
      await page.getByLabel('Load', { exact: true }).click();
      await page.getByRole('option', { name: /Long note/ }).click();
      await page.waitForTimeout(800);
      const para = page.locator('.wysiwyg p').nth(40);
      await para.scrollIntoViewIfNeeded();
      await para.click();
      await page.keyboard.press('End');
      await page.keyboard.type(' the quick brown fox jumps over the lazy dog again', { delay: 40 });
      await page.waitForTimeout(300);
      r.keystroke = (await status(page)).match(/Keystroke:[^\n]*/)?.[0];
      md = await markdown(page);
      r.checks.longNoteTyped = md.includes('the quick brown fox jumps over the lazy dog again');

      // Every note on the device.
      await page.getByRole('button', { name: /^Check \d+ notes$/ }).click();
      await page.locator('[data-testid=lab-check] .MuiAlert-root').waitFor({ timeout: 60000 });
      r.notes = await page.locator('[data-testid=lab-check]').innerText();
      r.checks.notesReadBack = /come back unchanged/.test(r.notes);
      if (shots) await page.screenshot({ path: `${shots}/${name}-${kind}-end.png` });
    } catch (e) {
      r.error = e.message.split('\n')[0];
    }
    r.errors = errors;
    results.push(r);
    console.log(JSON.stringify(r));
    await ctx.close();
  }
  await browser.close();
}
const failed = results.filter((r) => r.error || r.errors.length || Object.values(r.checks).some((v) => !v));
console.log(failed.length ? `${failed.length} run(s) with problems` : 'All runs passed');
process.exit(failed.length ? 1 : 0);
