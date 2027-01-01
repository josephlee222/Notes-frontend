// @vitest-environment jsdom
// Dragging, on a page whose sizes are made up: columns of 200 px beside each other from 100 px on, each with a list 50 px down, in it things of 40 px with 8 px between.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dragging, sortable } from './drag.js';
import { el } from './elements.js';

const LEFT = 100;
const WIDTH = 200;
const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
const indexOf = (node) => [...node.parentNode.children].indexOf(node);
const isItem = (node) => node.tagName === 'LI';
let scroll = { page: 0, pageHeight: 600 };
const boxOf = (node) => {
  const zone = node.closest('section');
  if (!zone) return rect(LEFT, 0, 3 * WIDTH, 600);
  const left = LEFT + indexOf(zone) * WIDTH;
  return isItem(node) ? rect(left, 50 + indexOf(node) * 48 - scroll.page, WIDTH, 40) : rect(left, node === zone ? 0 : 50 - scroll.page, WIDTH, node === zone ? 600 : 400);
};
const sizes = {
  offsetTop: (node) => (isItem(node) ? indexOf(node) * 48 : 0), offsetLeft: () => 0, offsetHeight: (node) => boxOf(node).height, offsetWidth: (node) => boxOf(node).width, offsetParent: (node) => node.parentNode,
  clientWidth: (node) => boxOf(node).width, clientHeight: (node) => boxOf(node).height,
};

let root;
let dropped;
let frames;
const board = (...columns) => el('main', null, ...columns.map((names) => el('section', null, el('h2', null, 'Column'), el('ul', null, ...names.map((name) => el('li', { id: name }, name, el('button', null, '⋮')))))));
const names = () => [...root.querySelectorAll('ul')].map((list) => [...list.children].map((node) => node.id).join(''));
const at = (name) => document.getElementById(name);
const fire = (type, x, y, more) => (type === 'pointerdown' ? more?.on || document.elementFromPoint(x, y) : window).dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, button: type === 'pointermove' ? -1 : 0, clientX: x, clientY: y }), { pointerId: 1, isPrimary: true, pointerType: 'mouse', ...more }));
/** Draws what was dropped where it was dropped, as a page does, and says so. */
const onDrop = (node, where) => {
  const rest = where.list && [...where.list.children].filter((n) => n !== node);
  if (rest) where.list.insertBefore(node, rest[where.at] || null);
  dropped.push({ name: node.id, column: where.list && indexOf(where.list.closest('section')), at: where.at, rect: where.rect, was: where.was });
};
function begin(more = {}, ...columns) {
  root = board(...(columns.length ? columns : [['a', 'b', 'c'], ['d'], []]));
  document.body.append(root);
  return sortable({ root, item: 'li', list: 'ul', zone: 'section', onDrop, ...more });
}

beforeEach(() => {
  scroll = { page: 0, pageHeight: 600 };
  dropped = [];
  frames = [];
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('requestAnimationFrame', (fn) => frames.push(fn));
  vi.stubGlobal('cancelAnimationFrame', (id) => void (frames[id - 1] = null));
  vi.stubGlobal('innerWidth', 800);
  vi.stubGlobal('innerHeight', 600);
  for (const [name, get] of Object.entries(sizes)) vi.spyOn(HTMLElement.prototype, name, 'get').mockImplementation(function () { return get(this); });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () { return boxOf(this); });
  Object.defineProperty(document, 'scrollingElement', { configurable: true, value: { get scrollTop() { return scroll.page; }, set scrollTop(to) { scroll.page = to; }, clientHeight: 600, get scrollHeight() { return scroll.pageHeight; } } });
  document.elementFromPoint = (x, y) => {
    const zone = root.children[Math.floor((x - LEFT) / WIDTH)];
    if (x < LEFT || !zone) return document.body;
    return [...zone.querySelectorAll('li')].find((node) => y >= boxOf(node).top && y < boxOf(node).bottom) || zone;
  };
});
afterEach(() => {
  fire('pointercancel', 0, 0);
  document.body.replaceChildren();
  vi.runOnlyPendingTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('dragging with a mouse', () => {
  it('begins after a few px, shows a copy and its room, and says where it was let go', () => {
    begin();
    fire('pointerdown', 120, 60);
    fire('pointermove', 123, 62);
    expect([dragging(), document.querySelector('.ghost')]).toEqual([false, null]);
    fire('pointermove', 126, 62);
    fire('pointermove', 326, 55);
    expect([dragging(), at('a').className, root.className]).toEqual([true, 'placeholder', 'dragging']);
    const ghost = document.querySelector('.ghost');
    expect([ghost.textContent, ghost.id, ghost.style.left, ghost.style.position, ghost.style.pointerEvents]).toEqual(['a⋮', '', '300px', 'fixed', 'none']);
    expect(ghost.className).toBe('ghost sort-ghost'); // (the second is the kit's own: its look isn't for what else a module calls a ghost)
    // The one it would go before moves down, those after it in its own column close up.
    expect(['b', 'c', 'd'].map((name) => at(name).style.transform)).toEqual(['translateY(-48px)', 'translateY(-48px)', 'translateY(48px)']);
    const [from, to] = root.querySelectorAll('ul');
    expect([from, to].map((list) => ['--room', '--less'].map((name) => list.style.getPropertyValue(name)))).toEqual([['0px', '-48px'], ['48px', '0px']]);
    expect(['--at', '--size'].map((name) => to.style.getPropertyValue(name))).toEqual(['0px', '40px']);
    expect([...root.children].map((zone) => zone.className)).toEqual(['', 'drop', '']);
    fire('pointermove', 320, 120);
    expect([at('d').style.transform, to.style.getPropertyValue('--at')]).toEqual(['', '48px']);
    fire('pointerup', 320, 120);
    expect(names()).toEqual(['bc', 'da', '']);
    expect(dropped[0]).toMatchObject({ name: 'a', column: 1, at: 1, rect: { left: 294, width: 200, height: 40 } });
    expect(dropped[0].was.get(at('b'))).toMatchObject({ left: 100 });
    // Nothing of it stays.
    expect([dragging(), document.querySelector('.ghost'), root.querySelector('.placeholder, .drop, .dragging')]).toEqual([false, null, null]);
    expect([...root.querySelectorAll('li, ul')].map((node) => node.getAttribute('style')).filter(Boolean)).toEqual([]);
  });
  it('puts it between the others of its own list, and into an empty one', () => {
    begin();
    fire('pointerdown', 120, 60);
    fire('pointermove', 120, 112);
    expect(['b', 'c'].map((name) => at(name).style.transform)).toEqual(['translateY(-48px)', '']);
    expect(root.querySelector('ul').style.getPropertyValue('--at')).toBe('48px');
    fire('pointerup', 120, 112);
    expect(names()).toEqual(['bac', 'd', '']);
    fire('pointerdown', 320, 60);
    fire('pointermove', 520, 400);
    // (The only one in a list has no gap beside it.)
    expect([...root.querySelectorAll('ul')].map((list) => ['--room', '--less'].map((name) => list.style.getPropertyValue(name)))).toEqual([['0px', '0px'], ['0px', '-40px'], ['40px', '0px']]);
    fire('pointerup', 520, 400);
    expect(names()).toEqual(['bac', '', 'd']);
  });
  it('is no click when it is let go', () => {
    const click = vi.fn();
    begin();
    root.addEventListener('click', click);
    const press = () => at('a').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    fire('pointerdown', 120, 60);
    fire('pointermove', 320, 62);
    fire('pointerup', 320, 62);
    press();
    expect(click).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    press();
    expect(click).toHaveBeenCalledTimes(1);
  });
  it('goes back with Escape, and outside', () => {
    begin();
    for (const end of [() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })), () => (fire('pointermove', 20, 62), fire('pointerup', 20, 62)), () => fire('pointercancel', 320, 62)]) {
      fire('pointerdown', 120, 60);
      fire('pointermove', 320, 62);
      end();
      expect([dragging(), dropped.pop().column, names()]).toEqual([false, null, ['abc', 'd', '']]);
    }
  });
  it('still counts a little beside what it is dragged in, where that scrolls', () => {
    begin();
    fire('pointerdown', 120, 60);
    fire('pointermove', 740, 62);
    expect(root.children[2].className).toBe('drop');
    fire('pointermove', 760, 62);
    expect(root.children[2].className).toBe('');
    fire('pointermove', 70, 62);
    expect(root.children[0].className).toBe('drop');
  });
  it('counts at the edge too, where what it is dragged in has nothing but its padding', () => {
    begin();
    root.style.padding = '0 15px 0 0';
    document.elementFromPoint = (x) => (x >= 685 ? root : root.children[Math.floor((x - LEFT) / WIDTH)]);
    fire('pointerdown', 120, 60, { on: at('a') });
    fire('pointermove', 690, 62);
    fire('pointerup', 690, 62);
    expect(names()).toEqual(['bc', 'd', 'a']);
  });
  it('is a press when it does not move, and leaves buttons and what cannot be dragged alone', () => {
    const [onTap, canDrag] = [vi.fn(), vi.fn(() => false)];
    begin({ onTap, canDrag });
    fire('pointerdown', 120, 60);
    fire('pointerup', 120, 60);
    expect(onTap).toHaveBeenCalledTimes(1);
    fire('pointerdown', 120, 60, { on: at('a').querySelector('button') });
    fire('pointerup', 120, 60);
    fire('pointerdown', 120, 60);
    fire('pointermove', 320, 62);
    fire('pointerup', 320, 62);
    expect([onTap.mock.calls.length, canDrag.mock.calls.length, dropped]).toEqual([1, 1, []]);
  });
  it('is for the innermost of those that can be dragged', () => {
    begin();
    const [inner, outer] = [vi.fn(), vi.fn()];
    sortable({ root: root.firstChild, item: 'li', list: 'ul', onTap: inner, onDrop });
    sortable({ root: document.body, item: 'section', list: 'main', onTap: outer, onDrop });
    fire('pointerdown', 120, 60);
    fire('pointerup', 120, 60);
    expect([inner.mock.calls.length, outer.mock.calls.length]).toEqual([1, 0]);
  });
});

describe('dragging with a finger', () => {
  const touch = { pointerType: 'touch' };
  it('begins when it rests a moment, and is a scroll before that', () => {
    begin();
    fire('pointerdown', 120, 60, touch);
    fire('pointermove', 120, 80, touch);
    vi.advanceTimersByTime(400);
    expect(dragging()).toBe(false);
    fire('pointerdown', 120, 60, touch);
    vi.advanceTimersByTime(400);
    expect(dragging()).toBe(true);
    const move = Object.assign(new Event('touchmove', { bubbles: true, cancelable: true }));
    at('a').dispatchEvent(move);
    expect(move.defaultPrevented).toBe(true);
    fire('pointermove', 320, 55, touch);
    fire('pointerup', 320, 55, touch);
    expect(names()).toEqual(['bc', 'ad', '']);
  });
  it('tells when it was only held', () => {
    const onHold = vi.fn();
    begin({ onHold });
    fire('pointerdown', 120, 60, touch);
    vi.advanceTimersByTime(400);
    fire('pointerup', 120, 60, touch);
    expect([dropped[0].column, onHold.mock.calls]).toEqual([null, [[at('a'), { x: 120, y: 60 }]]]);
  });
});

describe('near an edge', () => {
  /** The frames of a while, one after the other. */
  const wait = (n) => { for (let i = 0; i < n; i++) frames.splice(0).forEach((fn) => fn?.()); };
  it('the page goes on by itself as far as it can, and then stands still', () => {
    scroll.pageHeight = 700;
    begin();
    fire('pointerdown', 120, 60);
    fire('pointermove', 120, 590);
    wait(5);
    expect(scroll.page).toBeGreaterThan(30);
    wait(50);
    expect([scroll.page, frames.filter(Boolean)]).toEqual([100, []]);
    fire('pointermove', 120, 300);
    wait(5);
    expect(scroll.page).toBe(100);
    fire('pointermove', 120, 2);
    wait(50);
    expect([scroll.page, frames.filter(Boolean)]).toEqual([0, []]);
  });
  it('what scrolls sideways does so, without stopping at its columns', () => {
    const scroller = el('div');
    begin({ scroller });
    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(rect(LEFT, 0, 3 * WIDTH, 600));
    fire('pointerdown', 120, 60);
    fire('pointermove', 690, 300);
    expect(scroller.style.scrollSnapType).toBe('none');
    wait(5);
    expect(scroller.scrollLeft).toBeGreaterThan(20);
    fire('pointerup', 690, 300);
    expect([scroller.style.scrollSnapType, names()]).toEqual(['', ['bc', 'd', 'a']]);
  });
});

it('a list can be what one has to be over itself', () => {
  begin({ zone: undefined });
  document.elementFromPoint = () => root.querySelectorAll('ul')[1];
  fire('pointerdown', 120, 60, { on: at('a') });
  fire('pointermove', 130, 60);
  fire('pointermove', 320, 55);
  fire('pointerup', 320, 55);
  expect(names()).toEqual(['bc', 'ad', '']);
});
it('a row goes along one line only', () => {
  const list = [...'abc'].map((id, i) => Object.assign(el('li', { id }, id), { i }));
  root = el('ul', null, ...list);
  document.body.append(root);
  HTMLElement.prototype.getBoundingClientRect.mockImplementation(function () { return isItem(this) ? rect(indexOf(this) * 100, 0, 90, 30) : rect(0, 0, 300, 30); });
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function () { return indexOf(this) * 100; });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(90);
  sortable({ root, item: 'li', list: 'ul', axis: 'x', gap: 10, onDrop: (node, { at: to }) => dropped.push([node.id, to]) });
  fire('pointerdown', 20, 10, { on: list[0] });
  fire('pointermove', 130, 300);
  expect([document.querySelector('.ghost').style.top, at('b').style.transform, at('c').style.transform]).toEqual(['0px', 'translateX(-100px)', '']);
  fire('pointerup', 130, 300);
  expect(dropped).toEqual([['a', 1]]);
});
