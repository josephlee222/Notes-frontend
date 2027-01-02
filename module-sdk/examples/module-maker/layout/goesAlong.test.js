import { describe, expect, it } from 'vitest';
import { b, project as water, savedAs, txt, under } from '../blocks/testing.js';
import { takePart } from '../model/own.js';
import { findPart, setData, setLogic, setProps } from '../model/project.js';
import { goesAlong, startWords, titleFor } from './goesAlong.js';

const part = (type, props = {}, parts) => ({ type, name: 'x', props, ...(parts && { parts }) });
const CHOSEN = { screens: true, start: true };
const rows = (project, name, options = CHOSEN) => goesAlong(project, findPart(project, name).part, { all: takePart(project, name), now: takePart(project, name, options), options });

describe('what goes along with a part', () => {
  it('is called by its words', () => {
    expect(titleFor(part('button', { label: 'Add a glass' }))).toBe('Add a glass');
    expect(titleFor(part('heading', { text: '{glasses} of {goal}' }))).toBe('Heading');
    expect(titleFor(part('card', {}, [part('heading', { text: '{left} left today' }), part('button', { label: 'Go' }), part('text', { text: 'This week' })]))).toBe('This week');
    expect(titleFor(part('text', { text: '{glasses} / {goal}' }))).toBe('Text');
    expect(titleFor(part('card', {}, [part('row', {}, [part('button', { label: 'Go' }), part('heading', { text: 'This week' })])]))).toBe('This week');
    expect(titleFor(part('divider'))).toBe('Divider');
    const long = titleFor(part('text', { text: '👨‍👩‍👧 '.repeat(30) + 'family' }));
    expect([...long].length).toBeLessThanOrEqual(40);
    expect(long).toMatch(/…$/);
  });
  it('is said in words', () => {
    let p = setLogic(water(), 'main', { use: 'blocks', blocks: savedAs(under(b('when_pressed', { PART: 'add' }), b('go', { SCREEN: 'book' }), b('say', { TEXT: txt('Yes') }))) });
    expect(rows(p, 'add')).toMatchObject([{ id: 'part', title: 'Button' }, { id: 'does', text: '1 set of blocks' }, { id: 'screens', isOn: true, text: 'Opened by this component' }]);
    // What was left out still stands there, to be taken in again.
    expect(rows(p, 'add', { ...CHOSEN, screens: false }).find(({ id }) => id === 'screens')).toMatchObject({ isOn: false });
    p = setProps(setData(p, 'glasses', { kind: 'number', start: 3 }), 'add', { text: '{glasses}' });
    expect(rows(p, 'add').find(({ id }) => id === 'data').text).toContain('glasses');
    expect(startWords({ words: ['Dune', 'Emma'], more: 0 })).toBe('Dune, Emma');
    expect(startWords({ words: ['Dune', 'Emma'], more: 3 })).toBe('Dune, Emma and 3 more');
  });
});
