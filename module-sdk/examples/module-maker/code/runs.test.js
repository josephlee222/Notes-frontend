// @vitest-environment jsdom
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { linesOf, runs, showRuns } from './runs.js';

let view;
beforeEach(() => (view = new EditorView({ parent: document.body, state: EditorState.create({ doc: 'one\ntwo\nthree', extensions: [runs] }) })));
afterEach(() => view.destroy());
const lit = () => [...view.dom.querySelectorAll('.cm-runs')].map((line) => line.firstChild.textContent);
const said = () => [...view.dom.querySelectorAll('.cm-ran')].map((node) => `${node.parentNode.firstChild.textContent} ${node.textContent}`);

it('lights lines, and says at the end of each what came of it', () => {
  showRuns(view, { lit: [1, 3], ran: new Map([[3, '= 4'], [2, 'No']]) });
  expect(lit()).toEqual(['one', 'three']);
  expect(said()).toEqual(['two No', 'three = 4']);
  expect(view.dom.querySelector('.cm-ran').getAttribute('aria-hidden')).toBe('true');
  expect(view.state.doc.toString()).toBe('one\ntwo\nthree');
  showRuns(view, { lit: [], ran: new Map([[3, '= 5']]) });
  expect(lit()).toEqual([]);
  expect(said()).toEqual(['three = 5']);
});
it('is gone once somebody types, and stays when only the cursor moves', () => {
  showRuns(view, { lit: [1], ran: new Map([[1, 'Yes']]) });
  view.dispatch({ selection: { anchor: 2 } });
  expect(lit()).toEqual(['one']);
  view.dispatch({ changes: { from: 0, insert: 'x' } });
  expect([...lit(), ...said()]).toEqual([]);
});
it('knows the line that each block begins with', () => {
  const starts = linesOf({ lines: ['', '', 'when', 'set', 'loop', 'inner', 'loop', 'show'], heads: { 4: 'if' } });
  expect([...starts]).toEqual([['when', 3], ['set', 4], ['loop', 5], ['inner', 6], ['show', 8], ['if', 4]]);
  expect(linesOf({ code: '' }).size).toBe(0);
});
