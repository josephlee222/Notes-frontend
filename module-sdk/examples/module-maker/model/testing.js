// For tests only: parts that are made up, in the catalogue as long as the tests of one describe() run. So what goes for every part is tried without leaning on one of the real ones.
import { afterAll, beforeAll } from 'vitest';
import { CATALOGUE } from './catalogue.js';
import { newPart, putPart } from './project.js';

const text = (key) => ({ key, kind: 'text', name: key });
export const MADE_UP = [
  { type: 'boxes', group: 'arrange', name: 'Boxes', holds: true, only: ['box'], starts: [{ type: 'box', props: { title: 'One' } }, { type: 'box', props: { title: 'Two' } }], props: [] },
  { type: 'box', group: 'arrange', name: 'Box', holds: true, inside: 'boxes', tiles: [], does: ['open'], props: [text('title'), { key: 'gap', kind: 'choice', name: 'gap', options: [{ value: 'none' }, { value: 'large' }] }] },
  { type: 'clock', group: 'show', name: 'Clock', large: true, valued: 'number', done: true, does: ['start', 'pause', 'reset'], props: [] },
  { type: 'wall', group: 'arrange', name: 'Wall', large: true, holds: true, repeats: true, pressed: true, moved: true, props: [{ key: 'items', kind: 'list', name: 'items' }] },
];
/** To be called in a describe(): the made-up parts are there in it. */
export function withMadeUp() {
  beforeAll(() => void CATALOGUE.push(...MADE_UP));
  afterAll(() => void MADE_UP.forEach((one) => CATALOGUE.splice(CATALOGUE.indexOf(one), 1)));
}
/** The project with a clock 'rest', boxes with the boxes 'first' and 'second', and a wall 'board' of these things, on its main screen. */
export function putMadeUp(project, items = 'books') {
  const put = (p, type, name, props, inside) => putPart(p, { ...newPart(p, type, props), name }, { screen: 'main', inside });
  let p = put(project, 'clock', 'rest');
  p = putPart(p, { type: 'boxes', name: 'boxes', props: {}, parts: ['first', 'second'].map((name) => ({ type: 'box', name, props: {}, parts: [] })) }, { screen: 'main' });
  return put(p, 'wall', 'board', { items });
}
