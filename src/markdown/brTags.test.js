import { expect, test } from 'vitest';
import { readBrTags } from './brTags';
import { inlinePlain } from '../preview';

const text = (value) => ({ type: 'text', value });
const html = (value) => ({ type: 'html', value });

test('a <br> is a line break, however it is written and wherever it is', () => {
  expect(readBrTags([text('a'), html('<br>'), { type: 'strong', children: [html('<BR />')] }])).toEqual([text('a'), { type: 'break', position: undefined }, { type: 'strong', children: [{ type: 'break', position: undefined }] }]);
});

test('other HTML stays as it is', () => {
  const nodes = [html('<b>'), html('<br class="x">'), text('<br>')];
  expect(readBrTags(nodes)).toEqual(nodes);
});

test('cards show it as a space', () => {
  expect(inlinePlain('one<br>two<br/>three')).toBe('one two three');
});
