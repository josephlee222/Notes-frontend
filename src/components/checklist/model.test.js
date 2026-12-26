import { describe, expect, it } from 'vitest';
import { add, dateBeside, dateOf, enter, join, moveBy, moveIn, moveOut, outline, paste, pasted, place, putBack, read, remove, setDate, setText, settle, shown, starts, tick, write } from './model';
import { isChecklist } from '../checklist';

const md = (...lines) => lines.join('\n');
const key = (list, text) => list.items.find((i) => i.text === text).key;
const rows = (list, toBottom = true) => {
  const { open, ticked } = shown(list.items, outline(list.items), toBottom);
  return [open, ticked].map((part) => part.map((i) => list.items[i].text));
};
const openOrder = (list) => shown(list.items, outline(list.items), true).open;

describe('reading and writing', () => {
  it('writes back exactly what it read', () => {
    for (const text of [
      '- [ ] a\n- [x] b\n',
      '- [ ] a',
      '\n* [X] a\n\n  + [ ]   two spaces\n\t- [ ] tab 📅 2026-12-26\n\n\n',
      '- [ ]no space\n- [ ]\n- [ ] ',
      '- [ ] due:2026-12-26\n- [ ] milk due:2026-12-26  \n',
    ])
      expect(write(read(text))).toBe(text);
  });

  it('changes only the line an edit is in', () => {
    const list = read('* [X] a\n\n+ [ ]   b\n- [ ]c\n');
    expect(write(setText(list, list.items[2].key, 'cc'))).toBe('* [X] a\n\n+ [ ]   b\n- [ ] cc\n');
    expect(write(tick(list, list.items[0].key, false))).toBe('* [ ] a\n\n+ [ ]   b\n- [ ]c\n');
  });

  it('takes only a date at the end out of the text', () => {
    const [a, b, c] = read('- [ ] Eggs 📅 2026-12-26\n- [ ] on 📅 2026-12-26 buy eggs\n- [ ] 📅 2026-12-27').items;
    expect([a.text, dateOf(a)]).toEqual(['Eggs', '2026-12-26']);
    expect([b.text, dateBeside(b)]).toEqual(['on 📅 2026-12-26 buy eggs', null]);
    expect([c.text, dateOf(c)]).toEqual(['', '2026-12-27']);
  });

  it('says where the words of an item start in the whole line', () => {
    const text = '\n- [ ] one 📅 2026-12-26\n\n  - [x] two\n- [ ] three';
    expect(starts(read(text)).map((s) => text.slice(s, s + 3))).toEqual(['one', 'two', 'thr']);
  });

  it('is quick with hostile lines', () => {
    const began = performance.now();
    for (const c of [' ', '📅', '📅 ', 'due:', '-']) read(`- [ ] ${c.repeat(50000)}x`);
    expect(performance.now() - began).toBeLessThan(500);
  });
});

describe('rows keep who they are when the text comes from outside', () => {
  const names = (was, text, typing) => {
    const now = read(text, was.items, typing);
    return now.items.map((i) => was.items.find((o) => o.key === i.key)?.text ?? '-');
  };
  const was = read(md('- [ ] milk', '- [ ] eggs', '- [ ] milk', '- [ ] bread'));

  it('after an edit, a new item, a removed one', () => {
    expect(names(was, md('- [ ] milk', '- [ ] eggs x6', '- [ ] milk', '- [ ] bread'))).toEqual(['milk', 'eggs', 'milk', 'bread']);
    expect(names(was, md('- [ ] new', '- [ ] milk', '- [ ] eggs', '- [ ] milk', '- [ ] bread'))).toEqual(['-', 'milk', 'eggs', 'milk', 'bread']);
    expect(names(was, md('- [ ] milk', '- [ ] milk', '- [ ] bread'))).toEqual(['milk', 'milk', 'bread']);
  });

  it('after a move or a tick', () => {
    expect(names(was, md('- [ ] eggs', '- [ ] milk', '- [ ] bread', '- [x] milk'))).toEqual(['eggs', 'milk', 'bread', 'milk']);
    expect(names(was, md('- [ ] bread', '- [ ] milk', '- [ ] eggs', '- [ ] milk'))).toEqual(['bread', 'milk', 'eggs', 'milk']);
  });

  it('and two equal items do not swap', () => {
    const now = read(md('- [x] milk', '- [ ] eggs', '- [ ] milk', '- [ ] bread'), was.items);
    expect(now.items.map((i) => i.key)).toEqual(was.items.map((i) => i.key));
    // The ones nothing happened to are the same objects, so their rows are not drawn again.
    expect(now.items[2]).toBe(was.items[2]);
    expect(now.items[0]).not.toBe(was.items[0]);
  });

  it('a date being typed stays in the text while the caret is there', () => {
    let list = read('- [ ] milk\n- [ ] eggs');
    const k = list.items[0].key;
    list = setText(list, k, 'milk 📅 2026-12-26');
    const now = read('- [ ] milk 📅 2026-12-26\n- [ ] eggs and more', list.items, k);
    expect(now.items[0]).toBe(list.items[0]);
    expect(settle(now, k).items[0]).toMatchObject({ text: 'milk', due: ' 📅 2026-12-26' });
    expect(write(settle(now, k))).toBe(write(now));
  });

  it('and so does a space typed before a date', () => {
    let list = read('- [ ] milk 📅 2026-12-26\n- [ ] eggs');
    const k = list.items[0].key;
    list = setText(list, k, 'milk ');
    const now = read('- [ ] milk  📅 2026-12-26\n- [ ] eggs and more', list.items, k);
    expect(now.items[0]).toBe(list.items[0]);
  });
});

describe('ticking', () => {
  const nested = md('- [ ] parent', '  - [ ] sub', '    - [ ] deep', '- [ ] other');

  it('moves an item on screen with its sub-items, and leaves the text in its order', () => {
    let list = read(nested);
    list = tick(list, key(list, 'parent'), true);
    expect(write(list)).toBe(md('- [x] parent', '  - [x] sub', '    - [x] deep', '- [ ] other'));
    expect(rows(list)).toEqual([['other'], ['parent', 'sub', 'deep']]);
    list = tick(list, key(list, 'parent'), false);
    expect(write(list)).toBe(nested);
    expect(rows(list)).toEqual([['parent', 'sub', 'deep', 'other'], []]);
  });

  it('gives back only what was ticked along', () => {
    let list = read(nested.replace('[ ] deep', '[x] deep'));
    list = tick(list, key(list, 'parent'), true);
    expect(write(tick(list, key(list, 'parent'), false))).toBe(nested.replace('[ ] deep', '[x] deep'));
  });

  it('frees the item above when a sub-item is open again', () => {
    let list = tick(read(nested), key(read(nested), 'parent'), true);
    list = read(nested.replaceAll('[ ]', '[x]'));
    expect(write(tick(list, key(list, 'deep'), false))).toBe(md('- [ ] parent', '  - [ ] sub', '    - [ ] deep', '- [x] other'));
  });

  it('keeps an item with something left to do under it in sight', () => {
    const list = read(md('- [x] parent', '  - [ ] sub', '  - [x] done', '  - [ ] sub 2', '- [ ] other'));
    expect(rows(list)).toEqual([['parent', 'sub', 'sub 2', 'done', 'other'], []]);
    expect(rows(list, false)).toEqual([['parent', 'sub', 'done', 'sub 2', 'other'], []]);
  });
});

describe('Enter', () => {
  const press = (text, words, from, to = from) => {
    const list = read(text);
    const got = enter(list, key(list, words), from, to);
    return got && [write(got.list), got.list.items.findIndex((i) => i.key === got.key), got.at];
  };

  it('starts a new item, or cuts one in two; the date stays', () => {
    expect(press('- [ ] milk 📅 2026-12-26\n- [ ] eggs\n', 'milk', 4)).toEqual(['- [ ] milk 📅 2026-12-26\n- [ ] \n- [ ] eggs\n', 1, 0]);
    expect(press('- [ ] milk and eggs 📅 2026-12-26', 'milk and eggs', 4, 9)).toEqual(['- [ ] milk 📅 2026-12-26\n- [ ] eggs', 1, 0]);
    expect(press('- [ ] milk 📅 2026-12-26', 'milk', 0)).toEqual(['- [ ] \n- [ ] milk 📅 2026-12-26', 1, 0]);
  });

  it('below an item with sub-items the new one is the first of them', () => {
    expect(press('- [ ] trip\n    - [ ] tickets', 'trip', 4)).toEqual(['- [ ] trip\n    - [ ] \n    - [ ] tickets', 1, 0]);
  });

  it('on an empty item goes out a level, and then stays', () => {
    expect(press('- [ ] a\n  - [ ] ', '', 0)).toEqual(['- [ ] a\n- [ ] ', 1, 0]);
    expect(press('- [ ] a\n- [ ] ', '', 0)).toBeNull();
  });
});

describe('Backspace at the start of an item', () => {
  const press = (text, words, above) => {
    const list = read(text);
    const got = join(list, key(list, words), key(list, above));
    return [write(got.list), got.at];
  };

  it('joins it to the one above, which keeps its date', () => {
    expect(press('- [ ] milk 📅 2026-12-26\n- [ ] eggs 📅 2026-12-30', 'eggs', 'milk')).toEqual(['- [ ] milkeggs 📅 2026-12-26', 4]);
    expect(press('- [ ] milk\n- [ ] eggs 📅 2026-12-30', 'eggs', 'milk')).toEqual(['- [ ] milkeggs 📅 2026-12-30', 4]);
    expect(press('- [ ] milk\n- [ ] 📅 2026-12-30', '', 'milk')).toEqual(['- [ ] milk 📅 2026-12-30', 4]);
    expect(press('- [ ] \n- [x] eggs 📅 2026-12-30', 'eggs', '')).toEqual(['- [x] eggs 📅 2026-12-30', 0]);
  });

  it('and its sub-items stay under something', () => {
    expect(press('- [ ] a\n  - [ ] b\n    - [ ] c', 'b', 'a')).toEqual(['- [ ] ab\n  - [ ] c', 1]);
    expect(press('- [ ] a\n  - [ ] b\n- [ ] c\n  - [ ] d', 'c', 'b')).toEqual(['- [ ] a\n  - [ ] bc\n  - [ ] d', 1]);
  });
});

describe('removing', () => {
  it('takes the sub-items along and brings them back in place', () => {
    const text = md('- [ ] a', '- [ ] b', '  - [ ] b1 📅 2026-12-26', '- [ ] c');
    const list = read(text);
    const { list: left, gone } = remove(list, key(list, 'b'));
    expect(write(left)).toBe('- [ ] a\n- [ ] c');
    expect(write(putBack(left, gone))).toBe(text);
    // Something else changed meanwhile.
    const later = add(setText(left, key(left, 'a'), 'aa')).list;
    expect(write(putBack(later, gone))).toBe(md('- [ ] aa', '- [ ] b', '  - [ ] b1 📅 2026-12-26', '- [ ] c', '- [ ] '));
    expect(putBack(list, gone)).toBe(list);
  });

  it('leaves an empty item when it was the last one', () => {
    const list = read('  * [x] a\n');
    const { list: left, gone } = remove(list, list.items[0].key);
    expect(write(left)).toBe('* [ ] \n');
    expect(write(putBack(left, gone))).toBe('  * [x] a\n');
  });
});

describe('levels', () => {
  const four = md('- [ ] a', '    - [ ] a1', '- [ ] b', '    - [ ] b1');

  it('are read from any indent', () => {
    for (const one of ['  ', '    ', '\t', '   ']) expect(outline(read(`- [ ] a\n${one}- [ ] b\n${one}${one}- [ ] c\n${one}- [ ] d\n- [ ] e`).items).levels).toEqual([0, 1, 2, 1, 0]);
    expect(outline(read('- [ ] a\n - [ ] b').items).levels).toEqual([0, 0]);
  });

  it('in and out, with the sub-items and the indent the list uses', () => {
    const list = read(four);
    const deeper = moveIn(list, key(list, 'b'), openOrder(list));
    expect(write(deeper)).toBe(md('- [ ] a', '    - [ ] a1', '    - [ ] b', '        - [ ] b1'));
    expect(write(moveOut(deeper, key(deeper, 'b')))).toBe(four);
    expect(moveIn(list, key(list, 'a'), openOrder(list))).toBe(list);
    expect(moveIn(list, key(list, 'b1'), openOrder(list))).toBe(list); // nothing beside it to go under
    expect(moveOut(list, key(list, 'a'))).toBe(list);
    const tabs = read('- [ ] a\n\t- [ ] a1\n- [ ] b');
    expect(write(moveIn(tabs, key(tabs, 'b'), openOrder(tabs)))).toBe('- [ ] a\n\t- [ ] a1\n\t- [ ] b');
    const flat = read('- [ ] a\n- [ ] b');
    expect(write(moveIn(flat, key(flat, 'b'), openOrder(flat)))).toBe('- [ ] a\n  - [ ] b');
  });

  it('goes under the item it is seen under, not under a ticked one that is out of sight', () => {
    const list = read('- [ ] a\n- [x] t\n- [ ] b');
    expect(write(moveIn(list, key(list, 'b'), openOrder(list)))).toBe('- [ ] a\n  - [ ] b\n- [x] t');
  });

  it('ends at the deepest one', () => {
    let list = read('- [ ] 0\n- [ ] 1\n- [ ] 2\n- [ ] 3\n- [ ] 4\n- [ ] 5');
    for (const [n, k] of Object.entries(list.items.map((i) => i.key))) for (let j = 0; j < n; j++) list = moveIn(list, k, openOrder(list));
    expect(outline(list.items).levels).toEqual([0, 1, 2, 3, 4, 4]);
  });
});

describe('moving', () => {
  const text = md('- [ ] a', '  - [ ] a1', '- [x] t', '- [ ] b', '- [ ] c', '  - [ ] c1', '  - [ ] c2');

  it('past the items next to it, with what is under them', () => {
    const list = read(text);
    const by = (words, d) => rows(moveBy(list, key(list, words), d, openOrder(list)))[0].join(' ');
    expect(by('b', -1)).toBe('b a a1 c c1 c2');
    expect(by('b', 1)).toBe('a a1 c c1 c2 b');
    expect(by('c2', -1)).toBe('a a1 b c c2 c1');
    expect(by('a', 1)).toBe('b a a1 c c1 c2');
    expect(moveBy(list, key(list, 'c1'), -1, openOrder(list))).toBe(list);
    expect(moveBy(list, key(list, 'c'), 1, openOrder(list))).toBe(list);
  });

  it('to a place at a level', () => {
    const list = read(text);
    const to = (words, after, level) => write(place(list, key(list, words), after && key(list, after), level));
    expect(to('b', null, 0)).toBe(md('- [ ] b', '- [ ] a', '  - [ ] a1', '- [x] t', '- [ ] c', '  - [ ] c1', '  - [ ] c2'));
    expect(to('b', 'c', 1)).toBe(md('- [ ] a', '  - [ ] a1', '- [x] t', '- [ ] c', '  - [ ] b', '  - [ ] c1', '  - [ ] c2'));
    expect(to('c', 'a1', 1)).toBe(md('- [ ] a', '  - [ ] a1', '  - [ ] c', '    - [ ] c1', '    - [ ] c2', '- [x] t', '- [ ] b'));
    expect(to('c1', 'b', 0)).toBe(md('- [ ] a', '  - [ ] a1', '- [x] t', '- [ ] b', '- [ ] c1', '- [ ] c', '  - [ ] c2'));
  });
});

describe('dates', () => {
  it('are set, moved and taken off', () => {
    const list = read('- [ ] milk\n- [ ]\n- [ ] eggs due:2026-12-24');
    const [a, b, c] = list.items.map((i) => i.key);
    expect(write(setDate(list, a, '2026-12-31'))).toBe('- [ ] milk 📅 2026-12-31\n- [ ]\n- [ ] eggs due:2026-12-24');
    expect(write(setText(setDate(list, b, '2026-12-31'), b, 'x'))).toBe('- [ ] milk\n- [ ] x 📅 2026-12-31\n- [ ] eggs due:2026-12-24');
    expect(write(setDate(list, c, null))).toBe('- [ ] milk\n- [ ]\n- [ ] eggs');
  });
  it('are the ones the Tasks page shows, also when they stand in the words', () => {
    const list = read('- [ ] pay 📅 2026-01-02 for it\n- [ ] a 📅 2026-01-02 📅 2026-02-02\n- [ ] b 📅 2026-03-03');
    const [a, b, c] = list.items.map((i) => i.key);
    expect(list.items.map(dateOf)).toEqual(['2026-01-02', '2026-01-02', '2026-03-03']);
    expect(list.items.map(dateBeside)).toEqual([null, null, '2026-03-03']);
    expect(write(setDate(list, a, '2026-12-31'))).toContain('- [ ] pay 📅 2026-12-31 for it\n');
    expect(write(setDate(list, a, null))).toContain('- [ ] pay for it\n');
    expect(write(setDate(list, b, '2026-12-31'))).toContain('- [ ] a 📅 2026-12-31 📅 2026-02-02\n');
    // One typed before the date beside the words is the one that counts from now on.
    const typed = settle(setText(list, c, 'b 📅 2026-04-04'), c);
    expect(write(typed)).toMatch(/- \[ ] b 📅 2026-04-04 📅 2026-03-03$/);
    expect([dateOf(typed.items[2]), dateBeside(typed.items[2])]).toEqual(['2026-04-04', null]);
  });
});

describe('pasting', () => {
  const into = (text, words, from, to, clip) => {
    const list = read(text);
    const rowsIn = pasted(clip);
    if (!rowsIn) return null;
    const got = paste(list, key(list, words), from, to, rowsIn);
    return [write(got.list), got.list.items.findIndex((i) => i.key === got.key), got.at];
  };

  it('lines copied on Windows, with their signs', () => {
    const [text] = into('- [ ] ', '', 0, 0, 'one\r\n1. two\r\n• three\r\n2) four\r\n☑ five\r\n- [x] six\r\n* [ ] seven\r\n');
    expect(text).toBe(md('- [ ] one', '- [ ] two', '- [ ] three', '- [ ] four', '- [x] five', '- [x] six', '- [ ] seven'));
    expect(isChecklist(text)).toBe(true);
    expect(isChecklist('- [x](https://example.com)')).toBe(false); // a link
    expect(isChecklist('- [ ]\n- [x]')).toBe(true);
    expect(isChecklist(into('- [ ] ', '', 0, 0, 'a\u2028b\rc')[0])).toBe(true);
  });

  it('keeps levels, below the item the caret is in', () => {
    expect(into('- [ ] a\n    - [ ] a1\n- [ ] z', 'a', 1, 1, '• b\n\t◦ c\n\t\t▪ d\n• e')).toEqual([
      md('- [ ] a', '    - [ ] a1', '- [ ] b', '    - [ ] c', '        - [ ] d', '- [ ] e', '- [ ] z'),
      5,
      1,
    ]);
  });

  it('one line goes in at the caret', () => {
    expect(into('- [ ] buy ', 'buy ', 4, 4, 'milk\n')).toEqual(['- [ ] buy milk', 0, 8]);
    expect(pasted('https://example.com/a')).toBeNull();
    expect(pasted('- 5 degrees')).toBeNull();
    expect(into('- [ ] ', '', 0, 0, '- [x] milk 📅 2026-12-26')).toEqual(['- [x] milk 📅 2026-12-26', 0, 4]);
  });
});

// Whatever is done to a list, in any order, it stays a checklist of the same words, and reads back as what is on screen.
describe('any mix of changes', () => {
  it('loses nothing', () => {
    let seed = 7;
    const random = (n) => ((seed = (seed * 1103515245 + 12345) % 2147483648) >> 8) % n;
    for (let round = 0; round < 60; round++) {
      const one = ['  ', '    ', '\t'][random(3)];
      let depth = 0;
      let list = read(Array.from({ length: 12 }, (_, i) => `${one.repeat((depth = i ? random(Math.min(depth + 2, 4)) : 0))}- [${random(3) ? ' ' : 'x'}] w${i}${random(4) ? '' : ' 📅 2026-12-26'}`).join('\n'));
      const words = (l) => l.items.map((i) => i.text + i.due.trim()).join(' ').split(' ').sort().join(' ');
      const all = words(list);
      for (let n = 0; n < 25; n++) {
        const { items } = list;
        const k = items[random(items.length)].key;
        const toBottom = !!random(2);
        const { open, ticked } = shown(items, outline(items), toBottom);
        expect([...open, ...ticked].sort((a, b) => a - b)).toEqual(items.map((_, i) => i));
        const order = open.some((i) => items[i].key === k) ? open : ticked;
        const { levels } = outline(items);
        const next = [
          () => tick(list, k, !!random(2)),
          () => moveIn(list, k, order),
          () => moveOut(list, k),
          () => moveBy(list, k, random(2) ? 1 : -1, order),
          () => {
            const { gone, list: left } = remove(list, k);
            return gone.items.length < items.length ? putBack(left, gone) : list;
          },
          () => {
            const others = remove(list, k).list.items;
            const p = random(others.length + 1);
            return p ? place(list, k, others[p - 1].key, random(outline(others).levels[p - 1] + 2)) : place(list, k, null, 0);
          },
        ][random(6)]();
        expect(words(next)).toBe(all);
        expect(isChecklist(write(next))).toBe(true);
        const again = read(write(next), next.items);
        expect(again.items.map((i) => i.key)).toEqual(next.items.map((i) => i.key));
        expect(Math.max(...outline(next.items).levels)).toBeLessThanOrEqual(12);
        expect(levels[0]).toBe(0);
        list = next;
      }
    }
  });
});
