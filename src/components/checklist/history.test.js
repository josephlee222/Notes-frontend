import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { History } from './history';
import { read, remove, setText, write } from './model';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function typed(text, words, keys, wait = 100) {
  const h = new History();
  let list = read(text);
  const { key } = list.items.find((i) => i.text === words);
  for (const c of keys) {
    const next = setText(list, key, list.items.find((i) => i.key === key).text + c);
    h.add(list, next, key);
    list = next;
    vi.advanceTimersByTime(wait);
  }
  return { h, list, key };
}

describe('history of a checklist', () => {
  it('takes back what was typed in one go as one step', () => {
    const { h, list } = typed('- [ ] a\n- [ ] b', 'a', 'bcd');
    expect(h.state).toEqual({ undo: true, redo: false });
    const back = h.go(list).list;
    expect(write(back)).toBe('- [ ] a\n- [ ] b');
    expect(h.state).toEqual({ undo: false, redo: true });
    expect(h.go(back)).toBeNull();
    expect(write(h.go(back, true).list)).toBe('- [ ] abcd\n- [ ] b');
  });

  it('starts a new step after a pause', () => {
    const { h, list } = typed('- [ ] a', 'a', 'bc', 1500);
    expect(write(h.go(list).list)).toBe('- [ ] ab');
  });

  it('brings a removed item back with the same rows', () => {
    const h = new History();
    const was = read('- [ ] a\n  - [ ] a1\n- [ ] b');
    const { list } = remove(was, was.items[0].key);
    const caret = { key: was.items[1].key, start: 1, end: 1 };
    const then = { key: was.items[2].key, start: 0, end: 0 };
    h.add(was, list, undefined, caret, then);
    expect(h.go(list)).toEqual({ list: was, caret });
    expect(h.go(was, true)).toEqual({ list, caret: then });
  });

  it('leaves alone what came from elsewhere since', () => {
    const { h, list } = typed('- [ ] milk\n- [ ] eggs', 'milk', ' x2');
    const now = read('- [ ] milk x2\n- [x] eggs and bread\n- [ ] new', list.items);
    expect(write(h.go(now).list)).toBe('- [ ] milk\n- [x] eggs and bread\n- [ ] new');
    const undone = read('- [ ] milk\n- [x] eggs and bread\n- [ ] new', now.items);
    expect(write(h.go(undone, true).list)).toBe('- [ ] milk x2\n- [x] eggs and bread\n- [ ] new');
  });

  it('an item that is gone since takes no part of the others along', () => {
    const h = new History();
    const was = read('- [ ] milk fresh\n- [ ] eggs');
    const list = read('- [ ] milk fresh\n- [ ] butter\n- [ ] eggs', was.items);
    h.add(was, list, undefined);
    expect(write(h.go(read('- [ ] milk\n- [ ] eggs', list.items)).list)).toBe('- [ ] milk\n- [ ] eggs');
  });
});
