import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { arrange, boardOf, checkBoards, cleanName, columnOf, dateOf, insertAt, isLate, makeBoard, matches, moveLabels, otherLabels, restoreLabels, sorted, splitCard, strayColumns, withLabels } from './board.js';
import { changesTo } from './changes.js';
import { append, itemsIn, tick } from './checklist.js';
import { dayText } from './i18n.js';
import { addCard, cardNow, laneNow, moveCard, namesIn, parse, setDone, setText, setTextOf } from './lanes.js';

const board = { id: 'b', name: 'Work', columns: [{ id: 't', name: 'To do' }, { id: 'd', name: 'Doing' }, { id: 'x', name: 'Done', done: true }] };
const note = (id, tags, more) => ({ id, tags, title: id, excerpt: '', ...more });

describe('boards', () => {
  it('finds a note’s column by its labels, whatever their case and depth', () => {
    expect(columnOf(board, ['work/doing'])).toBe(1);
    expect(columnOf(board, ['Work/Doing/Now', 'Home'])).toBe(1);
    expect(columnOf(board, ['Work/To do', 'Work/Done'])).toBe(2);
    expect(columnOf(board, ['Work', 'Work/Done soon', 'Workshop/Doing'])).toBe(-1);
    expect(columnOf(board, undefined)).toBe(-1);
    const home = { ...board, id: 'h', name: 'Home' };
    expect(boardOf([board, home], ['Home/Doing', 'Work/Doing'], home)).toBe(home);
    expect(boardOf([board, home], ['Home/Doing'], board)).toBe(home);
    expect(boardOf([board, home], ['x'], null)).toBe(null);
  });

  it('moves notes by their column labels only', () => {
    const tags = ['Work/To do', 'work/doing/now', 'Work', 'Work/Clients', 'Home'];
    const move = moveLabels(board, [{ tags }], board.columns[2]);
    expect(move).toEqual({ add_labels: ['Work/Done'], remove_labels: ['Work/To do', 'work/doing/now', 'Work/Doing'] });
    expect(withLabels(tags, move)).toEqual(['Work', 'Work/Clients', 'Home', 'Work/Done']);
    expect(moveLabels(board, [{ tags }], null)).toEqual({ add_labels: [], remove_labels: ['Work/To do', 'work/doing/now', 'Work/Doing', 'Work/Done'] });
    // Already there, in another case: nothing is doubled.
    const there = moveLabels(board, [{ tags: ['WORK/done'] }], board.columns[2]);
    expect(withLabels(['WORK/done'], there)).toEqual(['WORK/done']);
    expect(otherLabels(board, tags)).toEqual(['Home']);
  });

  it('takes a move back, whatever happened since', () => {
    const now = (tags, move) => withLabels(tags, move);
    // Moved on to Done meanwhile.
    expect(now(['Home', 'Work/Done'], restoreLabels([board], [{ tags: ['Home', 'Work/To do'] }], [{ tags: ['Home', 'Work/Done'] }]))).toEqual(['Home', 'Work/To do']);
    // It was on the other board already: it stays there.
    const later = { ...board, id: 'l', name: 'Later' };
    expect(now(['Later/Doing'], restoreLabels([board, later], [{ tags: ['Work/To do', 'Later/Done'] }], [{ tags: ['Later/Doing'] }]))).toEqual(['Work/To do', 'Later/Done']);
    // Labels deeper down come back when all of them had the same, else the column's own.
    expect(restoreLabels([board], [{ tags: ['Work/Doing/Now'] }], [{ tags: [] }]).add_labels).toEqual(['Work/Doing/Now']);
    expect(restoreLabels([board], [{ tags: ['Work/Doing/Now'] }, { tags: ['Work/Doing'] }], [{ tags: [] }]).add_labels).toEqual(['Work/Doing']);
  });

  it('keeps every word typed for a card', () => {
    expect(splitCard(' Buy milk \n\n2 litres\n')).toEqual({ title: 'Buy milk', content: '2 litres' });
    const long = 'word '.repeat(60).trim();
    const { title, content } = splitCard(`${long}\nmore`);
    expect(content).toBe(`${long}\nmore`);
    expect(title.length).toBeLessThanOrEqual(121);
    expect(title.endsWith('word…')).toBe(true);
    expect(splitCard('😀'.repeat(150)).title.isWellFormed()).toBe(true);
  });

  it('writes days, and leaves ones that don’t exist', () => {
    const now = new Date(2026, 5, 10, 12);
    expect(dayText('2026-06-10', now)).toBe('Today');
    for (const odd of ['2026-13-01', '2026-06-31', '0000-00-00']) expect(dayText(odd, now)).toBe(odd);
  });

  it('notices labels under the board without a column', () => {
    const notes = [note('a', ['Work/Blocked']), note('b', ['work/blocked/x', 'Work/Blocked']), note('c', ['Work/Done', 'Work/Old']), note('d', ['Work']), note('e', ['Work/Later'])];
    expect(strayColumns(board, notes)).toEqual([{ name: 'Blocked', count: 2 }, { name: 'Later', count: 1 }]);
  });

  it('keeps the order cards were left in, with new ones on top', () => {
    const notes = [note('a', ['Work/To do']), note('b', ['Work/To do']), note('c', ['Work/To do']), note('d', ['Work/Done']), note('e', ['x'])];
    expect(arrange(board, notes, { t: ['c', 'gone', 'b'], x: [] })).toEqual({ t: ['a', 'c', 'b'], d: [], x: ['d'] });
    expect(arrange(board, notes, null)).toEqual({ t: ['a', 'b', 'c'], d: [], x: ['d'] });
  });

  it('puts a card among the visible ones', () => {
    expect(insertAt(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
    expect(insertAt(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'c', 'a']);
    expect(insertAt([], 'a', 0)).toEqual(['a']);
    const shown = (id) => 'bd'.includes(id);
    expect(insertAt(['a', 'b', 'c', 'd', 'e'], 'n', 1, shown)).toEqual(['a', 'b', 'c', 'n', 'd', 'e']);
    expect(insertAt(['a', 'b', 'c', 'd', 'e'], 'n', 2, shown)).toEqual(['a', 'b', 'c', 'd', 'n', 'e']);
    expect(insertAt(['a', 'b'], 'n', 0, () => false)).toEqual(['a', 'b', 'n']);
  });

  it('cleans names and what is kept', () => {
    expect(cleanName('  In \n progress / now ')).toBe('In progress-now');
    expect(cleanName('x'.repeat(50))).toHaveLength(30);
    const kept = [{ id: 'a', name: 'A', columns: [{ id: 'c', name: 'C', color: 'nope', limit: -1 }, { id: 'c', name: 'twice' }, null, { id: 'e', name: ' ' }, { id: 'f', name: 'F', color: 'red', limit: 3, done: 1 }] }, { id: 'a', name: 'again' }, 'x', { name: 'no id' }];
    expect(checkBoards(kept)).toEqual([{ id: 'a', name: 'A', columns: [{ id: 'c', name: 'C' }, { id: 'f', name: 'F', color: 'red', limit: 3, done: true }] }]);
    expect(checkBoards(null)).toEqual([]);
    expect(checkBoards({ a: 1 })).toEqual([]);
    const made = makeBoard('New', ['One', 'Two']);
    expect(checkBoards([made])).toEqual([made]);
    expect(made.columns.map((c) => !!c.done)).toEqual([false, true]);
    expect(makeBoard('New', ['One']).columns[0].done).toBe(undefined);
  });

  it('knows dates, late cards and sorting', () => {
    const now = new Date(2026, 11, 26, 12);
    const at = (d, h) => new Date(2026, 11, d, h).toISOString();
    expect(dateOf({ reminder_at: at(28, 9), due: '2026-12-27' })).toBe('2026-12-27');
    expect(dateOf({})).toBe(null);
    expect(isLate({ reminder_at: at(26, 9) }, now)).toBe(true);
    expect(isLate({ reminder_at: at(26, 13) }, now)).toBe(false);
    expect(isLate({ due: '2026-12-26' }, now)).toBe(false);
    expect(isLate({ due: '2026-12-25' }, now)).toBe(true);
    const cards = new Map([['a', { title: 'b', created_at: '1' }], ['b', { title: 'a', created_at: '3', due: '2026-12-30' }], ['c', { title: 'c', created_at: '2', due: '2026-12-29' }]]);
    expect(sorted(['a', 'b', 'c'], cards, 'date')).toEqual(['c', 'b', 'a']);
    expect(sorted(['a', 'b', 'c'], cards, 'title')).toEqual(['b', 'a', 'c']);
    expect(sorted(['a', 'b', 'c'], cards, 'new')).toEqual(['b', 'c', 'a']);
  });

  it('filters by words, labels and date', () => {
    const now = new Date(2026, 11, 26, 12);
    const c = note('Plan the trip', ['Work/Doing', 'Family'], { excerpt: 'Trains and hotels', due: '2026-12-28' });
    const ok = (f) => matches(c, board, f, now);
    expect(ok({})).toBe(true);
    expect(ok({ text: 'TRIP hotels' })).toBe(true);
    expect(ok({ text: 'family' })).toBe(true);
    expect(ok({ text: 'doing' })).toBe(false); // the board's own labels don't count
    expect(ok({ text: 'visa' })).toBe(false);
    expect(ok({ text: 'visa', hits: new Set([c.id]) })).toBe(true);
    expect(ok({ labels: new Set(['family']) })).toBe(true);
    expect(ok({ labels: new Set(['x']) })).toBe(false);
    expect([ok({ date: 'week' }), ok({ date: 'late' }), ok({ date: 'none' })]).toEqual([true, false, false]);
    // (In a column of finished cards a date no longer matters.)
    const over = { ...board, columns: board.columns.map((x) => ({ ...x, done: true })) };
    expect(matches(c, over, { date: 'week' }, now)).toBe(false);
  });
});

describe('checklists', () => {
  const text = 'Intro\n- [ ] One 📅 2026-12-30\n  - [x] Two\n> 1. [ ] Three\n```\n- [ ] code\n```\n- [ ] One 📅 2026-12-30\n- [ ] ';
  it('reads items', () => {
    expect(itemsIn(text).map((i) => [i.line, i.depth, i.done, i.text, i.due])).toEqual([[1, 0, false, 'One', '2026-12-30'], [2, 1, true, 'Two', null], [3, 1, false, 'Three', null], [7, 0, false, 'One', '2026-12-30']]);
  });
  it('ticks the right one, also after the note changed', () => {
    const items = itemsIn(text);
    expect(tick(text, items[3], true).split('\n')[7]).toBe('- [x] One 📅 2026-12-30');
    expect(tick(text, items[3], true).split('\n')[1]).toBe('- [ ] One 📅 2026-12-30');
    expect(tick(`New\n${text}`, items[1], false).split('\n')[3]).toBe('  - [ ] Two');
    expect(tick('other', items[0], true)).toBe(null);
  });
  it('adds items like the ones there', () => {
    expect(append('', 'a')).toBe('- [ ] a\n');
    expect(append('Text\n', ' a \n b ')).toBe('Text\n\n- [ ] a b\n');
    expect(append('* [x] a\n\nEnd', 'b')).toBe('* [x] a\n* [ ] b\n\nEnd');
    expect(append('1. [ ] a', 'b')).toBe('1. [ ] a\n2. [ ] b');
  });
  it('adds items after all that belongs to the last one', () => {
    const under = (more, after = '') => expect(append(`- [ ] cake\n${more}${after}`, 'candles')).toBe(`- [ ] cake\n${more}\n- [ ] candles${after}`);
    under('  - chocolate, for 12\n  - pick up at 10');
    under('  - chocolate', '\n\nThe end');
    under('wrapped text', '\n\nThe end');
    under('  wrapped text', '\n# Next');
    under('\n  A second paragraph\n\n      code\n\n      more', '\n\nThe end');
    expect(append('> - [ ] a\n>   - b\n\nc', 'x')).toBe('> - [ ] a\n>   - b\n> - [ ] x\n\nc');
    expect(append('- [ ] a\n- b\n  - c', 'x')).toBe('- [ ] a\n- [ ] x\n- b\n  - c');
  });
  it('reads Windows line ends', () => {
    const windows = '- [ ] one\r\n- [x] two 📅 2026-12-30\r\n';
    const items = itemsIn(windows);
    expect(items.map((i) => [i.text, i.done, i.due])).toEqual([['one', false, null], ['two', true, '2026-12-30']]);
    expect(tick(windows, items[0], true)).toBe('- [x] one\r\n- [x] two 📅 2026-12-30\r\n');
  });
});

describe('boards in a code block', () => {
  const code = 'To do\n- Plan 📅 2026-12-30\n- [ ] Book\n\n# Doing:\nDone\n- [x] Send';
  it('reads lanes and cards', () => {
    const lanes = parse(code);
    expect(lanes.map((l) => l.name)).toEqual(['To do', 'Doing', 'Done']);
    expect(lanes[0].cards).toEqual([{ line: 1, body: 'Plan 📅 2026-12-30', text: 'Plan', due: '2026-12-30', done: null }, { line: 2, body: 'Book', text: 'Book', due: null, done: false }]);
    expect(parse('- a\nX').map((l) => [l.name, l.cards.length])).toEqual([[null, 1], ['X', 0]]);
    expect(parse('')).toEqual([]);
  });
  it('moves cards and leaves the rest alone', () => {
    expect(moveCard(code, 1, 0, 1)).toBe('To do\n- [ ] Book\n- Plan 📅 2026-12-30\n\n# Doing:\nDone\n- [x] Send');
    expect(moveCard(code, 1, 1, 0)).toBe('To do\n- [ ] Book\n\n# Doing:\n- Plan 📅 2026-12-30\nDone\n- [x] Send');
    expect(moveCard(code, 1, 2, 1)).toBe('To do\n- [ ] Book\n\n# Doing:\nDone\n- [x] Send\n- Plan 📅 2026-12-30');
    expect(moveCard(code, 6, 0, 0)).toBe('To do\n- [x] Send\n- Plan 📅 2026-12-30\n- [ ] Book\n\n# Doing:\nDone');
    // The unnamed lane goes with its last card.
    expect(moveCard('- a\nX\nY', 0, 2, 0)).toBe('X\nY\n- a');
    expect(moveCard('- a\n- b\nX', 0, 0, 1)).toBe('- b\n- a\nX');
    expect(moveCard('- a\nX', 0, 0, 0)).toBe('- a\nX');
  });
  it('ticks, rewrites, adds and removes', () => {
    expect(setDone(code, 2, true).split('\n')[2]).toBe('- [x] Book');
    expect(setDone(code, 1, true).split('\n')[1]).toBe('- [x] Plan 📅 2026-12-30');
    expect(setText(code, 2, ' Book\na table ').split('\n')[2]).toBe('- [ ] Book a table');
    expect(setText('- $& x', 0, '$1 $& y')).toBe('- $1 $& y');
    expect(setText(code, 6, ' ')).toBe('To do\n- Plan 📅 2026-12-30\n- [ ] Book\n\n# Doing:\nDone');
    expect(addCard(code, 1, 'New')).toBe('To do\n- Plan 📅 2026-12-30\n- [ ] Book\n\n# Doing:\n- [ ] New\nDone\n- [x] Send');
    expect(addCard('A\nB', 0, 'x')).toBe('A\n- x\nB');
    expect(addCard('A\nB', -1, 'x')).toBe(null);
    expect(addCard('', 0, 'x')).toBe('- x');
  });
  it('finds a card again after someone else changed the block', () => {
    const was = { raw: '- [ ] Book', line: 2, body: 'Book' };
    expect(cardNow('x\n- a\n- b\n- a', { raw: '- a', line: 3, body: 'a' })).toBe(3);
    expect(cardNow('x\n- [x] Book\n- Booking', was)).toBe(1);
    expect(cardNow('x\n- Booking\nBook', was)).toBe(-1);
    expect(['To do', 'Doing', 'Gone', null].map((name) => laneNow(`- loose\nNew\n${code}`, [name], 0))).toEqual([2, 3, -1, 0]);
    expect(laneNow('A\nB\nA', ['A', 'B', 'A'], 2)).toBe(2);
    expect(setTextOf(`- New\n${code}`, was, 0, 'Book a room').split('\n')[3]).toBe('- [ ] Book a room');
    expect(setTextOf(code.replace('- [ ] Book', '- [x] Book'), was, 0, 'Book a room').split('\n')[2]).toBe('- [x] Book a room'); // ticked meanwhile
    expect(setTextOf('To do\nDone', was, 1, 'Book a room')).toBe('To do\nDone\n- Book a room'); // removed meanwhile
    expect(setTextOf('To do\nDone', was, 1, '')).toBe('To do\nDone');
    expect(setTextOf('To do\nDone', was, -1, 'Book a room')).toBe(null); // and its column, too
  });
  it('finds a column again that has another name now, but not one that is gone', () => {
    const names = namesIn('To do\nDoing\nDone');
    expect(['To do\nDoin\nDone', 'To do\nIn progress\n- a\nDone'].map((now) => laneNow(now, names, 1))).toEqual([1, 1]);
    expect(['To do\nDone', 'To do\nDone\nLater', 'To do\nNow\nLater\nDone', ''].map((now) => laneNow(now, names, 1))).toEqual([-1, -1, -1, -1]);
    expect(['', 'To do'].map((now) => laneNow(now, namesIn(''), 0))).toEqual([0, 0]);
  });
  it('reads Windows line ends', () => {
    expect(parse('To do\r\n- a\r\n- [ ] b\r\nDone').map((l) => [l.name, ...l.cards.map((c) => c.text)])).toEqual([['To do', 'a', 'b'], ['Done']]);
    expect(setText('A\r\n- a\r\n- b', 1, 'c')).toBe('A\r\n- c\n- b');
  });
});

describe('changes to a code block', () => {
  // The app's side: it takes a change only when the text is still the one it was made from, and tells the block about other
  // people's typing a little later.
  function app(code) {
    const a = { real: code, told: code, saved: [], lost: [] };
    a.write = vi.fn(async (next) => {
      const was = a.told;
      a.told = next;
      await null;
      const error = a.real !== was ? 'conflict' : a.refuse;
      if (!error) a.real = next;
      else if (a.told === next) a.told = was;
      if (error) throw Object.assign(new Error(error), { code: error });
    });
    a.board = changesTo({ read: () => a.told, write: a.write, saved: (c, was, now) => a.saved.push([was, now]), lost: (c, e) => a.lost.push([c.typed, e.code]), patience: 1000 });
    a.typed = (next) => (a.real = next);
    a.tell = () => {
      a.told = a.real;
      a.board.heard();
    };
    return a;
  }
  const add = (text, names = ['To do'], i = 0) => ({ edit: (code) => addCard(code, laneNow(code, names, i), text), typed: text });
  const settle = () => new Promise((r) => setTimeout(r));

  it('makes a change again on the newest text when someone else typed meanwhile', async () => {
    const a = app('To do\n- a\nDone');
    a.typed('Later\n- x\nTo do\n- a\n- theirs\nDone');
    a.board.make(add('mine'));
    expect(a.board.text()).toBe('To do\n- a\n- mine\nDone');
    await settle();
    expect(a.lost).toEqual([]);
    expect(a.board.text()).toBe('To do\n- a\n- mine\nDone'); // refused by now, and still on screen
    a.tell();
    expect(a.board.text()).toBe('Later\n- x\nTo do\n- a\n- theirs\n- mine\nDone');
    await settle();
    expect(a.real).toBe('Later\n- x\nTo do\n- a\n- theirs\n- mine\nDone');
    expect(a.board.waiting).toEqual([]);
    expect(a.saved).toHaveLength(1);
  });

  it('keeps the order of several changes, and what someone types all the while', async () => {
    const a = app('To do\nDone\n- ');
    for (let i = 0; i < 12; i++) {
      a.typed(`${a.real}${i}`);
      a.board.make(add(`c${i}`));
      expect(a.board.text()).toContain(`- c${i}\n`);
      if (i % 3 === 0) a.tell();
      await null;
      if (i % 4 === 1) a.tell();
      if (i % 5 === 0) await settle();
    }
    for (let i = 0; i < 30 && a.board.waiting.length; i++) {
      a.tell();
      await settle();
    }
    expect(a.real).toBe(`To do\n${Array.from({ length: 12 }, (_, i) => `- c${i}`).join('\n')}\nDone\n- 01234567891011`);
  });

  it('puts a card in its column while someone is typing that column’s name', async () => {
    const a = app('To do\nDoing\nDone\n- old');
    a.typed('To do\nDoing n\nDone\n- old');
    a.board.make(add('mine', ['To do', 'Doing', 'Done'], 1));
    a.tell();
    await settle();
    expect(a.real).toBe('To do\nDoing n\n- mine\nDone\n- old');
  });

  it('gives a card back when its column is gone, and goes on with the next one', async () => {
    const a = app('To do\nDoing\nDone\n- old');
    a.typed('To do\nDone\n- old');
    a.board.make(add('mine', ['To do', 'Doing', 'Done'], 1));
    a.board.make(add('next', ['To do', 'Doing', 'Done'], 0));
    a.tell();
    expect(a.board.text()).toBe('To do\n- next\nDone\n- old');
    await settle();
    expect(a.lost).toEqual([['mine', 'gone']]);
    expect(a.real).toBe('To do\n- next\nDone\n- old');
  });

  it('hears of the newer text before it hears of the refusal', async () => {
    const a = app('To do');
    a.typed('To do\n- theirs');
    a.board.make(add('mine'));
    a.tell();
    expect(a.board.text()).toBe('To do\n- theirs\n- mine');
    await settle();
    expect(a.real).toBe('To do\n- theirs\n- mine');
    expect(a.write).toHaveBeenCalledTimes(2);
  });

  it('says so when a change can’t be saved, and goes on with the next one', async () => {
    const a = app('To do');
    a.refuse = 'read_only';
    a.board.make(add('one'));
    await settle();
    expect(a.lost).toEqual([['one', 'read_only']]);
    expect(a.board.text()).toBe('To do');
    a.refuse = null;
    a.board.make(add('two'));
    await settle();
    expect(a.real).toBe('To do\n- two');
  });

  it('gives up when the newer text never comes', async () => {
    vi.useFakeTimers();
    const a = app('To do');
    a.typed('something else');
    a.board.make(add('one'));
    await vi.advanceTimersByTimeAsync(900);
    expect(a.lost).toEqual([]);
    await vi.advanceTimersByTimeAsync(200);
    expect(a.lost).toEqual([['one', 'conflict']]);
    vi.useRealTimers();
  });

  it('sends nothing for a change with nothing to do any more', async () => {
    const a = app('To do\n- a');
    a.board.make({ edit: (code) => code });
    a.board.make(add('b'));
    await settle();
    expect(a.write).toHaveBeenCalledTimes(1);
    expect(a.saved).toEqual([['To do\n- a', 'To do\n- a\n- b']]);
  });
});

describe('texts', () => {
  const here = new URL('./', import.meta.url);
  const code = readdirSync(here).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js') && !f.startsWith('texts-')).map((f) => readFileSync(new URL(f, here), 'utf8')).join('\n');
  const str = String.raw`'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"`;
  const texts = new Set();
  for (const m of code.matchAll(new RegExp(String.raw`\bt\((?:${str})`, 'g'))) texts.add(JSON.parse(`"${(m[1] ?? m[2]).replace(/\\'/g, "'").replace(/"/g, '\\"')}"`));
  for (const m of code.matchAll(new RegExp(String.raw`\btn\([^,]+,\s*(?:${str}),\s*(?:${str})`, 'g'))) texts.add((m[3] ?? m[4]).replace(/\\'/g, "'"));
  for (const id of ['ja', 'zh-Hans', 'zh-Hant']) {
    it(`are all in ${id}, with the same {names}`, async () => {
      const { default: words } = await import(`./texts-${id}.js`);
      expect(Object.keys(words).filter((k) => !texts.has(k))).toEqual([]);
      expect([...texts].filter((k) => !words[k])).toEqual([]);
      const names = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
      expect([...texts].filter((k) => names(k) !== names(words[k]))).toEqual([]);
    });
  }
});
