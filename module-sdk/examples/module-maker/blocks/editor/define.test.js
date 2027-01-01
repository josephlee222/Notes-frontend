// @vitest-environment jsdom
// Blocks go in as they are saved and come out the same, and what changes by itself when something in them is changed is right. Without anything drawn.
import * as Blockly from 'blockly/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { BLOCKS } from '../catalogue.js';
import { allBlocks } from '../edit.js';
import { readBlocks } from '../generate.js';
import { b, n, project, savedAs, words } from '../testing.js';
import { contentsOf, newBlock } from '../toolbox.js';
import { defineBlocks, defineUnknown } from './define.js';
import { GROWS } from './grow.js';
import { setWorld } from './world.js';

const { blocks } = Blockly.serialization;
const at = { project: project(), name: 'main' };
function place() {
  const ws = new Blockly.Workspace();
  const world = { ...at, known: () => readBlocks(Blockly.serialization.workspaces.save(ws), at) };
  setWorld(ws, world);
  return { ws, world, put: (saved) => blocks.append(saved, ws), out: (block) => plain(blocks.save(block)) };
}
/** Only what matters: no ids, no places, nothing empty. */
const plain = (block) => JSON.parse(JSON.stringify(block, (key, value) => (['id', 'x', 'y', 'kind'].includes(key) || (value && typeof value === 'object' && !Object.keys(value).length) ? undefined : value)));
beforeAll(defineBlocks);

describe('blocks as they are saved', () => {
  it('are the same after they were shown, each of them', () => {
    const { put, out } = place();
    for (const { type } of BLOCKS) {
      const saved = newBlock(type, at);
      expect(out(put(saved)), type).toEqual(plain(saved));
    }
  });
  it('fit together as the drawers offer them', () => {
    const { put, out } = place();
    for (const id of ['when', 'screen', 'data', 'notes', 'messages', 'logic', 'maths', 'text', 'dates', 'functions']) for (const item of contentsOf(id, at)) if (item.kind === 'block') expect(out(put(item)), item.type).toEqual(plain(item));
  });
  it('keep one that nobody knows, with all that is in it', () => {
    const { put, out } = place();
    const later = b('from_later', { NAME: 'x', VALUE: n(3), DO: [b('back')] }, { extraState: { parts: 2 } });
    defineUnknown(later, 'do');
    const saved = b('when_opens', {}, { next: { block: later } });
    expect(out(put(saved))).toEqual(plain(saved));
  });
});

describe('blocks that grow', () => {
  const inputs = (block) => block.inputList.map((i) => i.name).filter(Boolean);
  const press = (block, label, nth = 0) => [...block.getFields()].filter((f) => f.label === label)[nth].press(block);
  it('if: one “else if” less takes along what is in it, and the others move up', () => {
    const { put, out } = place();
    const block = put(b('if', { DO0: [b('say', { TEXT: words('A') })], DO1: [b('say', { TEXT: words('B') })], DO2: [b('say', { TEXT: words('C') })], ELSE: [b('back')] }, { extraState: { elseif: 2, else: true } }));
    press(block, 'Take this part away');
    expect(inputs(block)).toEqual(['IF0', 'DO0', 'IF1', 'DO1', 'ELSE']);
    expect(block.saveExtraState()).toEqual({ elseif: 1, else: true });
    expect(out(block).inputs.DO1.block.inputs.TEXT.block.fields.TEXT).toBe('C');
    expect(out(block).inputs.ELSE.block.type).toBe('back');
  });
  it('a list: one more has something in it, one less goes at the end', () => {
    const { put, out } = place();
    const block = put(newBlock('list', at));
    press(block, 'One more');
    expect(inputs(block)).toEqual(['ITEM0', 'ITEM1', 'ITEM2']);
    expect(out(block).inputs.ITEM2.shadow.type).toBe('text');
    press(block, 'One less');
    press(block, 'One less');
    press(block, 'One less');
    expect(block.saveExtraState()).toEqual({ items: 0 });
  });
  it('a thing has the fields of the list that it is added to', () => {
    const { put } = place();
    const block = put(newBlock('add_thing', at));
    expect(inputs(block)).toEqual(['FIELD_title', 'FIELD_done', 'FIELD_pages']);
    press(block, 'Leave this field out', 1);
    expect(inputs(block)).toEqual(['FIELD_title', 'FIELD_pages']);
  });
  it('a function that is given something else has other gaps where it is used, and what was in them stays with its name', () => {
    const { ws, world, put } = place();
    const own = put(b('function', { NAME: 'pay', IN0: 'what', IN1: 'much' }, { extraState: { inputs: 2 } }));
    const use = put(b('run', { NAME: 'pay', ARG0: words('tea'), ARG1: n(7) }, { extraState: { inputs: ['what', 'much'] } }));
    press(own, 'Take this away');
    world.project = { ...at.project, logic: { ...at.project.logic, main: { use: 'blocks', blocks: Blockly.serialization.workspaces.save(ws) } } };
    GROWS.given.match(use);
    expect(use.saveExtraState()).toEqual({ inputs: ['much'] });
    expect(use.getInputTargetBlock('ARG0').getFieldValue('NUM')).toBe(7);
  });
});

describe('what follows', () => {
  it('another data, another value', () => {
    const { put, out } = place();
    const block = put(newBlock('set_data', at));
    expect(out(block).inputs.VALUE.shadow.type).toBe('number');
    block.setFieldValue('loud', 'DATA');
    block.follow('DATA');
    expect(out(block).inputs.VALUE.shadow.type).toBe('yes_no');
  });
  it('a name that is written anew is also new where it is used', () => {
    const { put } = place();
    const loop = put(b('for_each', { VAR: 'book', LIST: b('data', { DATA: 'books' }), DO: [b('say', { TEXT: b('name', { USE: 'book' }) })] }));
    loop.setFieldValue('one', 'VAR');
    loop.renamed('VAR', 'book', 'one');
    expect(loop.getDescendants(true).find((block) => block.type === 'name').getFieldValue('USE')).toBe('one');
  });
  it('what is saved has all that there is', () => {
    const { ws, put } = place();
    for (const top of savedAs(b('when_opens', {}, { next: { block: b('back') } }), b('number', { NUM: 3 })).blocks.blocks) put(top);
    expect(Blockly.serialization.workspaces.save(ws).blocks.blocks.flatMap(allBlocks)).toHaveLength(3);
  });
});
