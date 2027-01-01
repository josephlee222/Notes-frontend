// @vitest-environment jsdom
// What goes back to the AI app: each thing with where it is in what it wrote.
import { describe, expect, it } from 'vitest';
import { filesIn } from './filesIn.js';
import { resultOf } from './result.js';
import { ANSWERS, answer, ICONS } from './testing.js';
import { restFor } from './wrong.js';

const of = (text, more) => resultOf(filesIn(text).files, { icons: ICONS, languages: ['en'], ...more });
const WATER = answer('water');

describe('what is wrong', () => {
  it('is nothing in a good answer', async () => {
    for (const [name, more] of Object.entries(ANSWERS)) expect([name, (await of(answer(name), more)).wrong]).toEqual([name, '']);
  });
  it('is said with the file, the line and the part', async () => {
    const changed = [['"type": "progress"', '"type": "compass"'], ['"values": "week"', '"values": "weeks"'], ['data.cheered = true', 'data.cheerd = true'], ['"icon": "WaterDrop"', '"icon": "Xyzzy"'], ['"data": {', '"data": {\n    "unused": { "kind": "matrix" },']];
    const bad = changed.reduce((text, [from, to]) => (expect(text).toContain(from), text.replace(from, to)), WATER);
    const { wrong, problems, notes } = await of(bad);
    const line = filesIn(bad).files['main.js'].split('\n').findIndex((one) => one.includes('cheerd')) + 1;
    expect(wrong).toBe(`These things are wrong in your last answer:
- module.json, "unused": “unused” can't be “matrix”
- main.json, "${notes.find(({ text }) => /compass/.test(text)).where}": No kind of part “compass”
- main.json, "weekChart": Numbers: There is no data called “weeks”
- main.js, line ${line}, \`data.cheerd = true;\`: There is no data called “cheerd”
Put them right. Answer only with the files that change, each of them whole, in one code block as before, with === end === at the end. To delete a file: === delete NAME.js ===`);
    expect(problems.map(({ level }) => level)).toEqual([...problems.map(({ level }) => level)].sort((a, b) => ['error', 'warning', 'hint'].indexOf(a) - ['error', 'warning', 'hint'].indexOf(b)));
    // (The file that it wrote is called panel.js, whatever it is here.)
    const panel = { 'module.json': '{"name":"x","places":{"panel":["panel"]}}', 'panel.json': '{"parts":[{"type":"button","name":"go","text":"Go"}]}', 'panel.js': "\n\nwhen.opens(() => part('gone').hide());" };
    const { wrong: beside } = await resultOf(panel, { icons: ICONS });
    expect(beside).toContain("- panel.json, \"go\": Nothing happens when it is pressed\n- panel.js, line 3, `when.opens(() => part('gone').hide());`: There is no part called “gone”\n");
  });
  it('is the file in which it was cut off', () => {
    const { cut } = filesIn(WATER.slice(0, WATER.indexOf('=== settings.json ===') + 90));
    expect(restFor(cut)).toBe('Your answer was cut off in settings.json. Send settings.json again from its beginning, and all files after it, in one code block as before, with === end === at the end.');
  });
  it('gives blocks for what is right, and says how much that is', async () => {
    const { project, code, things, asCode, left } = await of(answer('cards.sonnet'));
    expect([project.logic.main.use, code.logic.main.use, things, asCode > 0, left.length > 0]).toEqual(['blocks', 'code', 10, true, true]);
    expect((await of(answer('packing.haiku'))).asCode).toBe(0);
    // (What can't be read stays code, and says why.)
    const broken = await of(WATER.replace('data.cheered = true;', 'data.cheered = ;'));
    expect(broken.project.logic.main.use).toBe('code');
    expect(broken.left[0].why).toMatch(/^Fix the mistake in line \d+ first/);
  });
});
