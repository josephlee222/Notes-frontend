// Where in the maker a place in the files of the package is: fields for setView(), or null for the files that the maker writes by itself.
import { codeOf } from '../model/logic.js';

/** at: { file: 'main.js', line, column?, block?: its id, when that is known }. What blocks do is shown as the block, or as code where no block stands for the line. */
export function viewOf(project, { file, line, column, block: known }) {
  const name = String(file || '').replace(/\.js$/, '');
  const reveal = { line, ...(column && { column }) };
  const to = { tab: 'logic', preview: false, guide: null, reveal };
  if (project.files[file] != null) return { ...to, logic: file, asCode: false };
  if (name !== 'shared' && !Object.hasOwn(project.screens, name)) return null;
  const own = name === 'shared' ? { logic: 'shared' } : { screen: name, logic: null };
  const asCode = project.logic[name]?.use === 'blocks';
  const block = asCode && (known || codeOf(project, name).lines?.[line - 1]);
  return block ? { ...to, ...own, asCode: false, reveal: { block } } : { ...to, ...own, asCode };
}
