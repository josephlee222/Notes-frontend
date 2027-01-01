// @vitest-environment jsdom
// A value that is pressed in the drawer goes where one would have carried it.
import * as Blockly from 'blockly/core';
import { beforeAll, expect, it } from 'vitest';
import { project } from '../testing.js';
import { newBlock } from '../toolbox.js';
import { defineBlocks } from './define.js';
import { emptyBody, gapFor } from './gap.js';
import { setWorld } from './world.js';

const { blocks } = Blockly.serialization;
const at = { project: project(), name: 'main' };
let ws;
beforeAll(() => {
  defineBlocks();
  ws = new Blockly.Workspace();
  setWorld(ws, { ...at, known: () => new Map() });
});
const put = (type, more) => blocks.append(newBlock(type, at, more), ws);
const press = (touched, type, more) => {
  const value = put(type, more);
  const gap = gapFor(touched, at, value, (connection) => ws.connectionChecker.canConnect(connection, value.outputConnection, false));
  gap?.connect(value.outputConnection);
  return { value, in: gap && `${gap.getSourceBlock().type} ${gap.getParentInput().name}` };
};
const data = (name) => ({ fields: { DATA: name } });
const num = (n) => ({ shadow: { type: 'number', fields: { NUM: n } } });

it('goes into the first gap, and the next one into the next', () => {
  const compare = put('compare');
  const first = press(compare, 'data', data('glasses'));
  expect(first.in).toBe('compare A');
  expect(press(first.value, 'data', data('goal')).in).toBe('compare B');
  expect(compare.getInputTargetBlock('A').getFieldValue('DATA')).toBe('glasses');
});
it('goes to the 0 in an if, but a yes or no takes the place of all of it', () => {
  const withZeros = () => put('if', { inputs: { IF0: { block: newBlock('compare', at) } } });
  expect(press(withZeros(), 'data', data('glasses')).in).toBe('compare A');
  expect(press(withZeros(), 'and_or').in).toBe('if IF0');
  expect(press(put('if'), 'and_or').in).toBe('if IF0');
});
it('leaves what the person wrote, and what goes with something else', () => {
  const change = put('change_data', { inputs: { BY: num(5) } });
  expect(press(change, 'data', data('goal')).in).toBe(null);
  expect(press(put('change_data', { inputs: { BY: num(1) } }), 'data', data('goal')).in).toBe('change_data BY');
});
it('takes the gap itself when that was touched', () => {
  const compare = put('compare');
  expect(press(compare.getInputTargetBlock('B'), 'data', data('goal')).in).toBe('compare B');
});
it('goes into an if that does nothing yet, and under one that does', () => {
  const block = put('if');
  const body = emptyBody(block);
  expect(body.getParentInput().name).toBe('DO0');
  body.connect(put('change_data').previousConnection);
  expect(emptyBody(block)).toBe(undefined);
});
