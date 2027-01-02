// What can be picked is kept as it is written, so all that is compared with it has to go along when it is written in another way.
import { describe, expect, it } from 'vitest';
import { b, data_, savedAs, txt, under, words } from '../blocks/testing.js';
import { TEMPLATES } from '../templates/index.js';
import { turnTo } from '../templates/turn.js';
import { isInCode, valuesInCode } from './inLogic.js';
import { codeOf } from './logic.js';
import { addData, addPlace, copyScreen, findPart, newPart, newProject, putPart, renamePart, renamePick, setData, setFields, setFile, setLogic, setProps } from './project.js';

const week = await TEMPLATES.find(({ id }) => id === 'week').load();
const codeIn = (project, screen = 'main') => codeOf(project, screen).code;
const put = (project, type, name, props, to) => putPart(project, { ...newPart(project, type, props), name }, { screen: 'main', ...to });

describe('another name for a column', () => {
  it('goes along in the choice of the same field, in blocks and in the data', () => {
    const before = setData(week, 'tasks', { start: [{ id: 'a', title: 'Milk', state: 'Done' }, { id: 'b', title: 'Tea', state: 'Doing' }] });
    const now = renamePick(setProps(before, 'board', { columns: ['To do', 'Doing', 'Finished'] }), 'board', 'Done', 'Finished');
    expect(findPart(now, 'stateField').part.props.options).toEqual(['To do', 'Doing', 'Finished']);
    expect(now.data.tasks.start.map(({ state }) => state)).toEqual(['Finished', 'Doing']);
    expect(codeIn(now).match(/'Finished'/g)).toHaveLength(codeIn(week).match(/'Done'/g).length);
    expect(codeIn(now)).not.toContain("'Done'");
    expect(codeIn(now)).toContain("toast('All tasks completed')");
  });
  it('goes along in sums, in code and in files', () => {
    let p = setFields(newProject(), { data: { tasks: { kind: 'records', start: [], fields: { state: { kind: 'text' } } }, now: { kind: 'text', start: 'Done' } }, words: { ja: { "{count(where(tasks, 'state', 'Done'))} are ready": "{count(where(tasks, 'state', 'Done'))}件" } } });
    p = put(p, 'board', 'board', { items: 'tasks', field: 'state', columns: ['To do', 'Ready'], only: 'state != "Done"' });
    p = put(p, 'text', 'says', { text: "{count(where(tasks, 'state', 'Done'))} are ready", showWhen: "now = 'Done'" });
    p = setLogic(p, 'main', { use: 'code', text: "when.moved('board', (task, column) => {\n  if (column === 'Done') toast('Done'); // 'Done'\n  task.state = column === \"Done\" ? 'To do' : 'Done';\n});\n" });
    p = setFile(p, 'more.js', "export const ALL = ['To do', 'Done'];\n");
    const now = renamePick(p, 'board', 'Done', "It's ready");
    expect([findPart(now, 'board').part.props.only, findPart(now, 'says').part.props]).toMatchObject(["state != 'It\\'s ready'", { text: "{count(where(tasks, 'state', 'It\\'s ready'))} are ready", showWhen: "now = 'It\\'s ready'" }]);
    expect(now.words.ja).toEqual({ "{count(where(tasks, 'state', 'It\\'s ready'))} are ready": "{count(where(tasks, 'state', 'It\\'s ready'))}件" });
    expect(now.data.now.start).toBe("It's ready");
    expect(codeIn(now)).toContain("  if (column === 'It\\'s ready') toast('Done'); // 'Done'\n  task.state = column === 'It\\'s ready' ? 'To do' : 'It\\'s ready';");
    expect(now.files['more.js']).toBe("export const ALL = ['To do', 'It\\'s ready'];\n");
  });
  it('leaves what another part still gives, and says when there was nothing', () => {
    const two = put(week, 'choice', 'sure', { options: ['Done', 'Open'] });
    const now = renamePick(setProps(two, 'board', { columns: ['To do', 'Doing', 'Finished'] }), 'board', 'Done', 'Finished');
    expect(findPart(now, 'stateField').part.props.options).toContain('Finished');
    expect(codeIn(now)).toBe(codeIn(week));
    const none = put(newProject(), 'choice', 'size', { options: ['Small', 'Large'] });
    expect(renamePick(none, 'size', 'Huge', 'Large')).toBe(none);
  });
  it('goes along wherever code takes it for a value', () => {
    for (const code of ["case 'Done':", "return 'Done'", "() => 'Done'", "x || 'Done'", "x && 'Done'", "all.push('Done')", "all.includes('Done')", "all.indexOf('Done')", "a ? 'Done' : b", "x ?? 'Done'"]) expect(valuesInCode(code, () => 'x')).toBe(code.replace('Done', 'x'));
  });
  it('says when code has it in another way', () => {
    for (const code of ["COLORS = { Done: 1 }", "{ 'Done': 1 }", "toast('Done')"]) expect(isInCode(code, 'Done'), code).toBe(true);
    for (const code of ['allDone()', "'Done2'", "'done'"]) expect(isInCode(code, 'Done'), code).toBe(false);
    expect(isInCode("'A (b)?'", 'A (b)?')).toBe(true);
  });
  it('is not taken for the name of something', () => {
    const same = "part('done').open(); when.pressed('done', () => go('done')); sorted(list, 'done'); t('done'); ok({ label: 'done', text: 'done' }); all['done'];";
    expect(valuesInCode(same, () => 'x')).toBe(same);
    expect(valuesInCode("a = `${b === 'done' ? 1 : 2} 'done'`", () => 'x')).toBe("a = `${b === 'x' ? 1 : 2} 'done'`");
  });
});

describe('the name of a tab', () => {
  it('goes along in what is asked about the tabs', () => {
    const now = renamePart(week, 'monthTab', 'days');
    expect(codeIn(now)).toContain("part('tabs').value === 'days'");
    expect(codeIn(now)).not.toContain('monthTab');
    expect(renamePart(now, 'days', 'monthTab')).toEqual(week);
  });
  it('is that of the copy on a screen that was copied', () => {
    const { project, name } = copyScreen(week, 'main');
    expect(codeIn(project, name)).toMatch(/part\('tabs2'\)\.value === 'monthTab2'/);
    expect(codeIn(project)).toBe(codeIn(week));
  });
  it('is that of the copy in what shows only there, and in its words', () => {
    const open = "{if(open = 'history', 'Past', 'Now')}";
    let p = addData(newProject({ words: { ja: { [open]: "{if(open = 'history', '過去', '今')}" } } }), 'open', { kind: 'text', start: 'today' }).project;
    p = put(p, 'tabs', 'tabs', { data: 'open' });
    for (const [from, to] of findPart(p, 'tabs').part.parts.map(({ name }, i) => [name, ['today', 'history'][i]])) p = renamePart(p, from, to);
    p = put(p, 'text', 'says', { text: open, showWhen: "open = 'history'" });
    const { project } = copyScreen(p, 'main');
    expect(findPart(project, 'says2').part.props).toMatchObject({ text: open.replace('history', 'history2'), showWhen: "open = 'history2'" });
    expect(project.words.ja).toEqual({ ...p.words.ja, [open.replace('history', 'history2')]: "{if(open = 'history2', '過去', '今')}" });
    expect(findPart(project, 'says')).toEqual(findPart(p, 'says'));
    expect(project.data).toEqual(p.data);
  });
});

it('in another language sums and code know what is picked, too', () => {
  let p = setFields(newProject(), { words: { ja: { Small: '小', Large: '大' } } });
  p = addPlace(addData(p, 'size', { kind: 'text', start: 'Small' }).project, 'panel');
  p = put(put(p, 'choice', 'pick', { options: ['Small', 'Large'], data: 'size' }), 'text', 'says', { text: 'Large', showWhen: "size = 'Large'" });
  p = setLogic(p, 'main', { use: 'code', text: "when.edited('pick', (size) => { if (size === 'Large') toast('Large'); });\n" });
  p = setLogic(p, 'panelScreen', { use: 'blocks', blocks: savedAs(under(b('when_opens'), b('if', { IF0: b('compare', { A: data_('size'), OP: '=', B: txt('Large') }), DO0: [b('say', { TEXT: words('Large') })] }))) });
  const now = turnTo(p, 'ja');
  expect([now.data.size.start, findPart(now, 'says').part.props]).toMatchObject(['小', { text: '大', showWhen: "size = '大'" }]);
  expect(codeIn(now)).toContain("if (size === '大') toast('大');");
  expect(codeIn(now, 'panelScreen')).toMatch(/data\.size === '大'\) toast\('大'\)/);
  expect(turnTo(now, 'en')).toMatchObject({ data: p.data, screens: p.screens, logic: p.logic });
});
