import { expect, it } from 'vitest';
import { partsOf } from './parts';

const water = { slot: { language: 'water' } };
const parts = (text) => partsOf(text, { water });

it('finds the blocks that the module draws, and leaves the others in the text', () => {
  const [before, block, after] = parts('Today\r\n\n```js\n1\n```\n\n```Water\n8\n```\nEnd');
  expect(before.text).toBe('Today\n\n```js\n1\n```\n\n');
  expect(block).toMatchObject({ renderer: water, code: '8' });
  expect(after.text).toBe('\nEnd');
  expect(parts('Only text')).toEqual([{ text: 'Only text' }]);
});
it('writes other text into a block, with a fence around it that nothing in it closes', () => {
  const block = parts('A\n~~~water big\n8\n~~~\nB')[1];
  expect(block.withIt('9')).toBe('A\n~~~water big\n9\n~~~\nB');
  expect(block.withIt('')).toBe('A\n~~~water big\n~~~\nB');
  const again = block.withIt('~~~\nx\n~~~');
  expect(again).toBe('A\n~~~~water big\n~~~\nx\n~~~\n~~~~\nB');
  expect(parts(again)[1].code).toBe('~~~\nx\n~~~');
});
