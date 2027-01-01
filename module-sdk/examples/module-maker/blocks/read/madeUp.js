// What the writers of blocks are asked with, to see what code each kind of block becomes: blocks with a sign in each field and each gap, in a project that has one of everything
// under the same signs. heads.js and patterns.js read what comes out.
import { codeFrom } from '../generate.js';
import { argsOf } from '../catalogue.js';

export const KINDS = ['list', 'records', 'number', 'text', 'yesno', 'date'];
export const PLACE = '$SCREEN';
/** A project in which $DATA is of this kind. */
export const madeUp = (kind) => ({
  language: 'en', words: {}, logic: {}, files: {}, pictures: {}, network: [], places: { page: { screens: [PLACE] } },
  data: {
    $DATA: { kind, start: [], fields: { $FIELD: { kind: 'any' } } }, $list: { kind: 'list', start: [] }, $things: { kind: 'records', start: [], fields: { $FIELD: { kind: 'any' } } }, $day: { kind: 'date' },
  },
  screens: { [PLACE]: { title: '', bar: [], parts: [{ type: 'list', name: '$PART', props: { items: '$things' } }] } },
});
/** All ways to take one out of each list: [[1, 2], [3]] is [1, 3], [2, 3]. */
export const product = (lists) => lists.reduce((all, list) => all.flatMap((a) => list.map((b) => [...a, b])), [[]]);
/** The choices that a block has, as fields: [{ OP: '=' }, …]. */
export function choicesOf(block) {
  const some = argsOf(block).filter((a) => a.options);
  return product(some.map((a) => a.options.map(([value]) => value))).map((values) => Object.fromEntries(some.map((a, i) => [a.field, values[i]])));
}
export const TIME = '07:43'; // (a time of day has to be one)
/** What is written or picked in a block, by its field: a sign that says which it is. */
export const signsOf = (block) => Object.fromEntries(argsOf(block).filter((a) => a.pick || a.write).map((a) => [a.field, a.write === 'number' ? 1 : a.time ? TIME : `$${a.field}`]));
/** The code of this block and what is under it. */
export const written = (top, kind = 'text') => codeFrom({ blocks: { blocks: [top] } }, { project: madeUp(kind), name: PLACE }).code;
