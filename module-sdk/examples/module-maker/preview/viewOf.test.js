import { expect, it } from 'vitest';
import { codeOf } from '../model/logic.js';
import { newProject, setFile, setLogic } from '../model/project.js';
import { viewOf } from './viewOf.js';

const project = setFile(setLogic(newProject(), 'main', { use: 'code', text: '1;' }), 'sums.js', 'export const a = 1;');

it('finds the place in the editor', () => {
  expect(viewOf(project, { file: 'main.js', line: 3, column: 5 })).toMatchObject({ tab: 'logic', screen: 'main', logic: null, asCode: false, preview: false, reveal: { line: 3, column: 5 } });
  expect(viewOf(project, { file: 'sums.js', line: 1 })).toMatchObject({ tab: 'logic', logic: 'sums.js', reveal: { line: 1 } });
  expect(viewOf(project, { file: 'shared.js', line: 1 })).toMatchObject({ logic: 'shared' });
});
it('finds the block that a line comes from', () => {
  const blocks = { blocks: { languageVersion: 0, blocks: [{ type: 'when_starts', id: 'top', next: { block: { type: 'say', id: 'says', inputs: { TEXT: { shadow: { type: 'text', id: 't', fields: { TEXT: 'Hi' } } } } } } }] } };
  const made = setLogic(newProject(), 'main', { use: 'blocks', blocks });
  const code = codeOf(made, 'main').code.split('\n');
  const at = (text) => viewOf(made, { file: 'main.js', line: code.findIndex((line) => line.includes(text)) + 1 });
  expect(at('when.opens')).toMatchObject({ tab: 'logic', screen: 'main', asCode: false, reveal: { block: 'top' } });
  expect(at('toast(')).toMatchObject({ asCode: false, reveal: { block: 'says' } });
  // (Nothing stands for what is imported: then the line of the code.)
  expect(at('import')).toMatchObject({ asCode: true, reveal: { line: 1 } });
});
it('has none for what the maker writes', () => {
  for (const file of ['page.js', 'project.js', 'kit.js', undefined, 'constructor.js']) expect(viewOf(project, { file, line: 1 })).toBe(null);
});
