import { describe, expect, it } from 'vitest';
import { setLogic } from '../model/project.js';
import { TEMPLATES } from '../templates/index.js';
import { addHandler, allBlocks, countIn, describe as inWords, findBlock, heightOf, renameCalls, topBlocks } from './edit.js';
import { b, n, project, savedAs, under, words } from './testing.js';

const P = project();

describe('from elsewhere', () => {
  it('a handler is made once, under what is there', () => {
    const one = addHandler(P, { kind: 'pressed', part: 'add' });
    const two = addHandler(one.project, { kind: 'edited', part: 'title' });
    const again = addHandler(two.project, { kind: 'pressed', part: 'add' });
    expect(again).toEqual({ project: two.project, block: one.block });
    const tops = topBlocks(two.project.logic.main.blocks);
    expect(tops.map(({ type, fields }) => [type, fields])).toEqual([['when_pressed', { PART: 'add' }], ['when_edited', { PART: 'title' }]]);
    expect(tops[1].y).toBeGreaterThan(tops[0].y + 40);
    expect(topBlocks(addHandler(P, { kind: 'done', part: 'rest', screen: 'main' }).project.logic.main.blocks)[0]).toMatchObject({ type: 'when_done', fields: { PART: 'rest' } });
    expect(topBlocks(addHandler(P, { kind: 'opens', screen: 'book' }).project.logic.book.blocks)[0].type).toBe('when_opens');
  });
  it('how tall they are is known without drawing them', async () => {
    // (Measured on the page.)
    const drawn = { habit: [104, 104, 328, 198, 528, 180, 468], week: [180, 104, 104, 478, 198, 284] };
    for (const [id, heights] of Object.entries(drawn)) {
      const project = await TEMPLATES.find((one) => one.id === id).load();
      const said = topBlocks(project.logic.main.blocks).map(heightOf);
      for (const [i, height] of heights.entries()) expect([said[i] >= height, said[i] - height < 30], `${i}: ${said[i]}`).toEqual([true, true]);
    }
  });
  it('there is none where a screen is written in code', () => {
    const p = setLogic(P, 'main', { use: 'code', text: 'x' });
    expect(addHandler(p, { kind: 'pressed', part: 'add' })).toEqual({ project: p, block: null });
  });
  it('blocks are counted and said in words', () => {
    const blocks = savedAs(under(b('when_pressed', { PART: 'add' }), b('change_data', { DATA: 'glasses', BY: n(2) }), b('if', { IF0: b('yes_no', { YES: 'true' }), DO0: [b('say', { TEXT: words('Hi') })] })));
    const p = setLogic(P, 'main', { use: 'blocks', blocks });
    expect([countIn(p, 'main', 'add'), countIn(p, 'main', 'remove'), countIn(p, 'main')]).toEqual([3, 0, 3]);
    const [top] = topBlocks(blocks);
    expect(allBlocks(top).map((one) => inWords(one, p))).toEqual(expect.arrayContaining(['when Add a glass is pressed', 'change glasses by 2', 'if yes']));
    expect(findBlock(blocks, top.next.block.id).type).toBe('change_data');
  });
});

describe('another name', () => {
  it('for a block of their own, where it is used', () => {
    const p = setLogic(setLogic(P, 'main', { use: 'blocks', blocks: savedAs(b('run', { NAME: 'save' })) }), 'book', { use: 'blocks', blocks: savedAs(b('run', { NAME: 'save' })) });
    const names = (q) => ['main', 'book'].map((name) => topBlocks(q.logic[name].blocks)[0].fields.NAME);
    expect(names(renameCalls(p, 'main', 'save', 'keep'))).toEqual(['keep', 'save']);
    expect(names(renameCalls(p, 'shared', 'save', 'keep'))).toEqual(['keep', 'keep']);
  });
});
