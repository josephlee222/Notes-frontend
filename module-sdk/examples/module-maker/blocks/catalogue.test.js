import { describe, expect, it } from 'vitest';
import { entryOf } from '../guide/data/index.js';
import { argsOf, blockOf, BLOCKS, blocksFor, blockWords, CATEGORIES, CHOSEN } from './catalogue.js';
import { contentsOf, newBlock, searched } from './toolbox.js';
import { allBlocks } from './edit.js';
import { newProject } from '../model/project.js';
import { putMadeUp, withMadeUp } from '../model/testing.js';
import { project } from './testing.js';

const at = { project: project(), name: 'main' };

describe('the blocks', () => {
  it('each have a type of their own, and a room for each of their args', () => {
    expect(BLOCKS.map((b) => b.type).filter((type, i, all) => all.indexOf(type) !== i)).toEqual([]);
    const wrong = BLOCKS.filter((b) => [[b.text, b.args || []], ...(b.more || [])].some(([text, args]) => (text.match(/%\d/g) || []).map((m) => +m[1]).sort().join() !== args.map((_, i) => i + 1).join()));
    expect(wrong.map((b) => b.type)).toEqual([]);
    const twice = BLOCKS.filter((b) => new Set(argsOf(b).map((a) => a.field || a.input || a.body)).size !== argsOf(b).length);
    expect(twice.map((b) => b.type)).toEqual([]);
  });
  it('are explained, in simple words and with an entry of the guide', () => {
    expect([...new Set(BLOCKS.map((b) => b.guide))].filter((id) => !entryOf(id))).toEqual([]);
    expect(BLOCKS.filter((b) => !b.about || b.about.includes('—')).map((b) => b.type)).toEqual([]);
    expect(blocksFor('toast')).toEqual(['remove_undo', 'say', 'say_undo']);
    expect(blockWords()).toContain('when %1 is pressed');
  });
  it('are shown with the entries that they do once something else is chosen in them', () => {
    const wrong = Object.entries(CHOSEN).flatMap(([id, blocks]) => [
      ...(entryOf(id) ? [] : [id]),
      ...Object.entries(blocks).flatMap(([type, fields]) => Object.entries(fields).filter(([field, value]) => !argsOf(blockOf(type) || {}).some((a) => a.field === field && a.options.some(([v]) => v === value))).map(([field]) => `${type}.${field}`)),
    ]);
    expect(wrong).toEqual([]);
    expect([blocksFor('average'), blocksFor('dateText')]).toEqual([['total'], ['day_text']]);
  });
});

describe('the toolbox', () => {
  const all = (where) => CATEGORIES.flatMap(({ id }) => contentsOf(id, where)).filter((one) => one.kind === 'block');
  it('has every block that is of any use here', () => {
    const types = new Set(all(at).map((one) => one.type));
    expect(BLOCKS.map((b) => b.type).filter((type) => !types.has(type))).toEqual(['when_done', 'when_moved', 'when_note_change', 'close', 'timer_do', 'open_tab', 'note_beside', 'block_text', 'set_block_text', 'run', 'result']);
  });
  it('fills the gaps out of the project', () => {
    const button = contentsOf('when', at)[0];
    expect(button.fields.PART).toBe('add');
    expect(newBlock('set_data', at).inputs.VALUE.shadow.type).toBe('number');
    expect(newBlock('set_field', at).fields.FIELD).toBe('title');
    expect(newBlock('change_field', at).fields.FIELD).toBe('pages');
    expect(newBlock('total', at).inputs.LIST.shadow.fields.DATA).toBe('week');
    expect(Object.keys(newBlock('add_thing', at).inputs)).toEqual(['FIELD_title', 'FIELD_done', 'FIELD_pages']);
  });
  it('has what the blocks here keep under a name, each as a block of its own', () => {
    const named = (names) => contentsOf('data', { ...at, names }).filter((one) => one.type === 'name').map((one) => one.fields.USE);
    expect(named(['before', 'made'])).toEqual(['before', 'made']);
    expect(named([])).toEqual(['item']);
  });
  it('takes what a screen was opened for, where nothing else is pressed', () => {
    const made = project();
    const screens = { ...made.screens, main: { ...made.screens.main, parts: [{ type: 'list', name: 'all', props: { items: 'books', opens: 'one' }, parts: [] }] }, one: { title: 'One', bar: [], parts: [{ type: 'button', name: 'gone', props: { text: 'Delete' } }] } };
    const thing = (name, type) => newBlock(type, { project: { ...made, screens }, name }).inputs.THING.shadow;
    expect(thing('one', 'remove_undo')).toEqual({ type: 'given', fields: {} });
    expect(thing('one', 'field')).toEqual({ type: 'given', fields: {} });
    expect(thing('main', 'remove_undo')).toEqual({ type: 'name', fields: { USE: 'item' } });
  });
  it('works for a project with nothing in it yet', () => {
    const empty = { project: newProject({ name: 'New' }), name: 'main' };
    expect(all(empty).length).toBeGreaterThan(80);
    expect(all(empty).flatMap(allBlocks).filter((one) => Object.values(one.fields || {}).some((v) => v === undefined || v === null))).toEqual([]);
  });
  it('finds blocks by what they say and by what they are for', () => {
    const types = (text) => searched(text, at).map((one) => one.type);
    expect(types('message')[0]).toBe('say');
    expect(types('random')).toContain('chance');
    expect(types('glasses')[0]).toBe('data');
    expect(types('loop').length).toBeGreaterThan(3);
    expect(types('xyzzy')).toEqual([]);
  });
});

describe('the toolbox of a module with a timer, tabs and a board', () => {
  withMadeUp();
  it('has the blocks about them, each with one that fits', () => {
    const where = { project: putMadeUp(project()), name: 'main' };
    const types = ['when_done', 'when_moved', 'timer_do', 'open_tab'];
    const there = CATEGORIES.flatMap(({ id }) => contentsOf(id, where)).filter((one) => types.includes(one.type));
    expect(there.map(({ type, fields }) => [type, fields.PART])).toEqual([['when_done', 'rest'], ['when_moved', 'board'], ['timer_do', 'rest'], ['open_tab', 'first']]);
    expect([blocksFor('part.start'), blocksFor('part.pause'), blocksFor('part.reset'), blocksFor('part.open'), blocksFor('when.done'), blocksFor('when.moved')]).toEqual([['timer_do'], ['timer_do'], ['timer_do'], ['open_tab'], ['when_done'], ['when_moved']]);
  });
});
