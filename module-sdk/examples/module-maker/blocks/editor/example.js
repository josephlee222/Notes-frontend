// The module that blocks are about in the guide: small, with something of everything that a block can name.
import { language, t } from 'notes-kit/react';
import { addData, addScreen, newPart, newProject, putPart, setLogic } from '../../model/project.js';
import { savedWith } from '../edit.js';

export function exampleProject() {
  let p = newProject({ name: 'Example', language: language(), languages: [] });
  const data = { glasses: { kind: 'number', start: 3 }, goal: { kind: 'number', start: 8 }, week: { kind: 'list', start: [6, 8, 7] }, books: { kind: 'records', fields: { title: { kind: 'text' }, pages: { kind: 'number' }, done: { kind: 'yesno' } } }, loud: { kind: 'yesno' } };
  for (const [name, field] of Object.entries(data)) p = addData(p, name, field).project;
  const put = (name, type, props) => (p = putPart(p, { ...newPart(p, type, props), name }, { screen: 'main' }));
  put('add', 'button', { text: t('Add') });
  put('title', 'textField', { label: t('A new book') });
  p = addScreen(p, 'page', t('Details')).project;
  const own = { type: 'function', id: 'example', x: 0, y: 0, fields: { NAME: 'double', IN0: 'number' }, extraState: { inputs: 1 }, next: { block: { type: 'give_back', id: 'example2' } } };
  return setLogic(p, 'shared', { use: 'blocks', blocks: savedWith(null, [own]) });
}
