import { describe, expect, it } from 'vitest';
import { b, project as water, savedAs, txt, under } from '../blocks/testing.js';
import { copyOf } from '../home/rename.js';
import { canReadNotes, foreign, fromList, hasOwnCode, madeByMe, startedFrom, withFrom } from './from.js';
import { sourceFile } from './generate.js';
import * as code from './ownCode.js';
import { putOwn, takePart } from './own.js';
import { newProject, setFile, setLogic, tidy } from './project.js';

const gallery = { kind: 'gallery', what: 'module', name: 'Reading list', by: 'Aoi' };
const file = { kind: 'file', what: 'module', name: 'Dice' };
const coded = (one) => ({ ...one, code: true });
const blocks = (...inner) => setLogic(newProject(), 'main', { use: 'blocks', blocks: savedAs(under(b('when_opens'), ...inner)) });
const written = (text = 'let x = 1;') => setLogic(newProject(), 'main', { use: 'code', text });

describe('where a project came from', () => {
  it('is kept once for each, the newest at the end', () => {
    expect(newProject()).not.toHaveProperty('from');
    const p = withFrom(withFrom(withFrom(newProject(), coded(gallery)), file), gallery);
    expect(p.from).toEqual([file, coded(gallery)]);
    expect(withFrom(newProject(), [gallery, file]).from).toEqual([gallery, file]);
    expect(withFrom(newProject(), [])).not.toHaveProperty('from');
  });
  it('goes through storage, files and copies, and nothing else with it', () => {
    const p = withFrom(newProject(), [coded(gallery), file]);
    expect(tidy(JSON.parse(JSON.stringify(p))).from).toEqual(p.from);
    expect(JSON.parse(sourceFile(p)).from).toEqual(p.from);
    expect(copyOf(p, 'Another').from).toEqual(p.from);
    expect(tidy({ ...p, from: [{ ...gallery, code: 'yes', more: 1 }, null, 'x', { kind: 'mail', what: 'module', name: 'x' }, { kind: 'file', what: 'part', name: ' ' }] }).from).toEqual([gallery]);
    for (const from of [undefined, null, {}, 'x', [{}]]) expect(tidy({ ...p, from })).not.toHaveProperty('from');
  });
  it('is a short list, and what had code is the last to go', () => {
    const many = Array.from({ length: 25 }, (_, i) => ({ kind: 'gallery', what: 'part', name: `Part ${i}` }));
    expect(fromList(many).map(({ name }) => name)).toEqual(many.slice(5).map(({ name }) => name));
    expect(fromList([coded(gallery), ...many]).map(({ name }) => name)).toEqual(['Reading list', ...many.slice(6).map(({ name }) => name)]);
    expect(fromList([coded(gallery), ...many.map((one) => coded({ ...one, kind: 'file' }))]).filter(({ kind }) => kind === 'gallery')).toHaveLength(1);
  });
  it('says what it was at first', () => {
    expect(startedFrom(newProject())).toBe(undefined);
    expect(startedFrom(withFrom(newProject(), [gallery, { ...gallery, what: 'part', name: 'Stars' }, file]))).toEqual(gallery);
  });
});

describe('code of its own', () => {
  it('is in screens, in files and in blocks, wherever they are', () => {
    expect([newProject(), written(''), written(' \n'), blocks(b('say', { TEXT: txt('code') }))].map(hasOwnCode)).toEqual([false, false, false, false]);
    expect(hasOwnCode(setFile(newProject(), 'look.css', 'a {}'))).toBe(false);
    expect(hasOwnCode(setFile(newProject(), 'week.js', ''))).toBe(true);
    expect(hasOwnCode(written())).toBe(true);
    expect(hasOwnCode(blocks(b('code', { CODE: 'x' })))).toBe(true);
    expect(hasOwnCode(blocks(b('if', { IF: b('not', { VALUE: b('code_value', { CODE: 'x' }) }), DO: [b('log')] })))).toBe(true);
    expect(hasOwnCode({ ...newProject(), logic: { main: { use: 'blocks', text: '', blocks: savedAs({ type: 'say', inputs: { TEXT: { shadow: { type: 'code_value' }, block: { type: 'text' } } } }) } } })).toBe(true);
  });
  it('lets a project read real notes only when somebody here wrote it', () => {
    expect(canReadNotes(written())).toBe('yes');
    expect(canReadNotes(withFrom(written(), file))).toBe('yes'); // (it came without, so this is from here)
    expect(canReadNotes(withFrom(written(), coded(file)))).toBe('ask');
    expect(canReadNotes(withFrom(written(), [coded(gallery), coded(file)]))).toBe('no');
    expect(canReadNotes(withFrom(written(), { ...coded(gallery), what: 'part' }))).toBe('no');
    expect(canReadNotes(withFrom(newProject(), [coded(gallery), coded(file)]))).toBe('yes'); // (nothing of that is left)
  });
  it('says whose it is, and takes what is out of files for one of theirs once they say so', () => {
    const both = withFrom(written(), [coded(gallery), coded(file), { ...file, name: 'Stars' }]);
    expect(foreign(both, 'gallery').name).toBe('Reading list');
    expect(foreign(both, 'file').name).toBe('Dice'); // (the other one came without code)
    expect(foreign(newProject(), 'file')).toBe(undefined);
    expect(madeByMe(both).from).toEqual([coded(gallery), { ...file, name: 'Stars' }]);
    expect(canReadNotes(madeByMe(both))).toBe('no');
    const mine = madeByMe(withFrom(written(), coded(file)));
    expect(mine).not.toHaveProperty('from');
    expect(canReadNotes(mine)).toBe('yes');
    expect(madeByMe(newProject())).toEqual(newProject());
  });
  it('is not forgotten when a part of it goes into another project', () => {
    const from = [gallery, coded({ ...gallery, name: 'Dice' })];
    const some = withFrom(setLogic(water(), 'main', { use: 'code', text: "import { data, when } from './kit.js';\nwhen.pressed('add', () => (data.glasses += 1));\n" }), from);
    const { own } = takePart(some, 'add', { code });
    expect(own.from).toEqual([from[1]]);
    const { project } = putOwn(written(), own, { screen: 'main' }, { code });
    expect([project.from, canReadNotes(project)]).toEqual([[from[1]], 'no']);
    expect(takePart(withFrom(water(), from), 'add').own).not.toHaveProperty('from');
  });
});
