// Where parts can be: in those that only hold some, such as tabs, and those that are only in such. Tried with made-up ones.
import { describe, expect, it } from 'vitest';
import { canRemove, copyPart, findPart, fitPlace, movePart, newPart, newProject, panesOf, partNames, placeOut, putPart, removePart, stepPart, tidy } from './project.js';
import { withMadeUp } from './testing.js';

const part = (type, name, parts, props = {}) => ({ type, name, props, ...(parts && { parts }) });
const project = (...parts) => newProject({ screens: { main: { title: '', bar: [], parts } } });
const tree = (p) => (function go(parts) { return parts.map((one) => (one.parts ? `${one.name}[${go(one.parts)}]` : one.name)).join(' '); })(p.screens.main.parts);
const at = (inside, place) => ({ screen: 'main', ...(inside && { inside }), ...(place != null && { at: place }) });
/** title boxes[a[text] b[]] card[end] */
const made = () => project(part('heading', 'title'), part('boxes', 'boxes', [part('box', 'a', [part('text', 'text')]), part('box', 'b', [], { title: 'Two', gap: 'large' })]), part('card', 'card', [part('text', 'end')]));

describe('parts that only hold some', () => {
  withMadeUp();
  it('begin with those in them, under names that are free', () => {
    const p = putPart(made(), part('button', 'box'), at());
    const boxes = newPart(p, 'boxes');
    expect(boxes.parts.map(({ type, name, props, parts }) => [type, name, props.title, parts])).toEqual([['box', 'box2', 'One', []], ['box', 'box3', 'Two', []]]);
    expect(boxes.name).toBe('boxes2');
    expect(newPart(p, 'card').parts).toEqual([]);
    expect('parts' in newPart(p, 'text')).toBe(false);
  });
  it('take what is put into them into the one that shows', () => {
    expect(fitPlace(made(), at('boxes'), 'text')).toEqual({ screen: 'main', inside: 'a' });
    expect(fitPlace(made(), at('boxes', 1), 'text', { boxes: 'b' })).toEqual({ screen: 'main', inside: 'b' });
    expect(fitPlace(made(), at('boxes'), 'text', { boxes: 'gone' })).toEqual({ screen: 'main', inside: 'a' });
    expect(fitPlace(made(), at('boxes', 1), 'box')).toEqual({ screen: 'main', inside: 'boxes', at: 1 });
    for (const to of [at(), at('card', 0), at('a')]) expect([fitPlace(made(), to, 'box'), fitPlace(made(), to, 'text')]).toEqual([null, to]);
    expect(tree(putPart(made(), part('text', 'new'), at('boxes', 0)))).toBe('title boxes[a[text new] b[]] card[end]');
    expect(tree(movePart(made(), 'title', at('boxes', 2)))).toBe('boxes[a[text title] b[]] card[end]');
  });
  it('show the one that was opened last, or else the first', () => {
    const open = (...names) => panesOf(made().screens.main.parts, names);
    expect([open(), open('b'), open('gone', 'a', 'b'), open('b', 'a')]).toEqual([{ boxes: 'a' }, { boxes: 'b' }, { boxes: 'a' }, { boxes: 'b' }]);
    expect(panesOf(made().screens.main.parts[2].parts, ['b'])).toEqual({});
  });
  it('let one of theirs be a column elsewhere, with what it has in common with one', () => {
    const p = movePart(made(), 'b', at('card', 0));
    expect(tree(p)).toBe('title boxes[a[text]] card[b[] end]');
    expect(findPart(p, 'b').part).toEqual({ type: 'column', name: 'b', props: { gap: 'large' }, parts: [] });
    expect(tree(movePart(made(), 'b', at('boxes', 0)))).toBe('title boxes[b[] a[text]] card[end]');
  });
  it('always keep one', () => {
    const p = removePart(made(), 'b');
    expect([tree(p), canRemove(p, 'a'), canRemove(made(), 'a'), canRemove(made(), 'gone')]).toEqual(['title boxes[a[text]] card[end]', false, true, false]);
    expect([removePart(p, 'a'), movePart(p, 'a', at())]).toEqual([p, p]);
    expect(tree(removePart(p, 'boxes'))).toBe('title card[end]');
    expect(tree(copyPart(p, 'a').project)).toBe('title boxes[a[text] a2[text2]] card[end]');
  });
  it('are stepped out of as a whole', () => {
    expect(tree(stepPart(made(), 'text', 1))).toBe('title boxes[a[] b[]] text card[end]');
    expect(tree(stepPart(made(), 'text', -1))).toBe('title text boxes[a[] b[]] card[end]');
    expect(tree(stepPart(made(), 'a', 1))).toBe('title boxes[b[] a[text]] card[end]');
    expect([stepPart(made(), 'b', 1), stepPart(made(), 'a', -1)].map(tree)).toEqual([tree(made()), tree(made())]);
    expect([placeOut(made(), 'b'), placeOut(made(), 'end'), placeOut(made(), 'title')]).toEqual([null, { screen: 'main', inside: undefined, at: 3 }, null]);
    const inCard = project(part('card', 'card', [part('boxes', 'boxes', [part('box', 'a', [part('text', 'text')])])]));
    expect(placeOut(inCard, 'text', -1)).toEqual({ screen: 'main', inside: 'card', at: 0 });
  });
});

describe('a project out of a file', () => {
  withMadeUp();
  it('comes through as it is', () => expect(tidy(structuredClone(made()))).toEqual(made()));
  it('has the strays where they can be', () => {
    const p = tidy(project(
      part('box', 'lost', [part('text', 'x')], { title: 'Lost', gap: 'none' }),
      part('boxes', 'boxes', [part('text', 'first'), part('box', 'a', [part('text', 'y')]), part('card', 'second', []), part('box', 'b')]),
      part('boxes', 'empty', []),
      part('boxes', 'others', [part('text', 'z')]),
      part('boxes', 'none'),
    ));
    expect(tree(p)).toBe('lost[x] boxes[a[y first second[]] b[]] empty[box[]] others[box2[z]] none[box3[]]');
    expect(findPart(p, 'lost').part).toMatchObject({ type: 'column', props: { gap: 'none' } });
    expect(findPart(p, 'lost').part.props).not.toHaveProperty('title');
    expect(new Set(partNames(p)).size).toBe(partNames(p).length);
    expect(tidy(structuredClone(p))).toEqual(p);
  });
});
