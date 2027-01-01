// Two pieces of code are only the same when they do the same: whatever is changed in one has to be seen.
import { describe, expect, it } from 'vitest';
import { parse, walk } from '../../code/parse.js';
import { project } from '../testing.js';
import { withBlockNames } from './names.js';
import { sameTop } from './same.js';
import { treeOf } from './tree.js';

const at = { project: project(), name: 'main', functions: new Map() };
const KIT = "import { ask, choose, clamp, confirm, contains, count, daysBetween, data, empty, find, join, lastOf, max, notes, now, part, pick, reset, round, sorted, sum, t, tn, toast, today, trim, ui, upper, when, where } from './kit.js';\n";
const treesOf = (code) => {
  const { why, code: named } = withBlockNames(KIT + code, 'main');
  return why ? null : treeOf(named, at).tops;
};
/** Whether `a` may stand in the place of `b`. */
const isSame = (a, b) => {
  const [x, y] = [a, b].map(treesOf);
  return !!x && !!y && x.length === y.length && x.every((top, i) => sameTop(top, y[i]).same);
};

const CODE = `when.pressed('add', async () => {
  const title = trim(data.draft);
  if (empty(title)) return;
  data.books.push({ title, pages: round(data.glasses * 1.5), done: false });
  const many = count(data.books, 'done', false);
  toast('{n} of {m} books', { n: many, m: data.books.length });
  reset('draft');
});
when.pressed('remove', async (book, place) => {
  const before = data.books;
  if (await confirm('Delete {title}?', { title: book.title, ok: 'Delete' })) {
    data.books = before.filter((one) => one.id !== book.id);
    toast('Gone', { undo: () => { data.books = before; } });
  } else if (place > 2 && !book.done) {
    book.pages -= 1;
  } else {
    part('title').set({ label: upper(book.title) });
  }
});
when.newDay((day, before) => {
  for (let i = 1; i < daysBetween(before, day); i++) data.week.push(0);
  data.week = lastOf(data.week, 7);
});
when.every(60, () => {
  for (const one of sorted(data.books, 'title')) {
    if (one.pages >= 100 || one.title === 'Momo') continue;
    one.pages = max(one.pages + data.goal, 10) / 2;
  }
});
async function make(what, much) {
  try {
    const note = await notes.create({ title: what, content: join(data.tags, ', ') });
    await ui.openNote(note.id);
    return much ? 'yes' : data.loud;
  } catch (e) {
    data.draft = String(e.message);
  }
}
`;

describe('what is changed in code', () => {
  const whole = KIT + CODE;
  const say = (node) => whole.slice(node.start, node.end);
  const ways = {
    'a number, a text, yes or no': (n) => n.type === 'Literal' && [n.start, n.end, typeof n.value === 'number' ? n.value + 1 : typeof n.value === 'string' ? `'${n.value}x'` : !n.value],
    'a name': (n) => n.type === 'Identifier' && [n.start, n.end, 'zz'],
    'what is done with a value': (n) => n.type === 'AssignmentExpression' && [n.left.end, n.right.start, n.operator === '=' ? ' += ' : ' = '],
    'two sides': (n) => n.type === 'BinaryExpression' && !/^[!=]==$/.test(n.operator) && n.operator !== '*' && [n.start, n.end, `${say(n.right)} ${n.operator} ${say(n.left)}`],
    'a sign': (n) => n.type === 'BinaryExpression' && [n.left.end, n.right.start, { '===': ' !== ', '!==': ' === ', '>': ' >= ', '>=': ' > ', '<': ' <= ', '+': ' - ', '*': ' / ', '/': ' * ' }[n.operator]],
    'a condition': (n) => n.type === 'IfStatement' && [n.test.start, n.test.end, `!(${say(n.test)})`],
    'a line that is missing': (n) => /Statement$/.test(n.type) && n.type !== 'BlockStatement' && n.type !== 'ExpressionStatement' && [n.start, n.end, '{}'],
    'two lines': (n) => n.type === 'BlockStatement' && n.body.length > 1 && [n.body[0].start, n.body[1].end, `${say(n.body[1])} ${say(n.body[0])}`],
    'two things that are given': (n) => n.type === 'CallExpression' && n.arguments.length > 1 && [n.arguments[0].start, n.arguments[1].end, `${say(n.arguments[1])}, ${say(n.arguments[0])}`],
    'something that is waited for': (n) => n.type === 'AwaitExpression' && [n.start, n.argument.start, ''],
  };
  it.each(Object.entries(ways))('%s', (_, way) => {
    const missed = [];
    let many = 0;
    walk(parse(whole).tree, (node) => {
      if (node.type === 'ImportDeclaration') return false;
      const edit = way(node);
      const other = edit && whole.slice(0, edit[0]) + edit[2] + whole.slice(edit[1]);
      if (!edit || parse(other).error) return true;
      many++;
      const code = other.slice(KIT.length);
      // (To wait where nobody did is only more careful.)
      if (isSame(code, CODE) || (node.type !== 'AwaitExpression' && isSame(CODE, code))) missed.push(`${whole.slice(edit[0] - 20, edit[1] + 20)} -> ${edit[2]}`);
      return true;
    });
    expect(many).toBeGreaterThan(1);
    expect(missed).toEqual([]);
  });
  it('and nothing at all is the same', () => expect(isSame(CODE, CODE)).toBe(true));
});

describe('two ways to write the same', () => {
  const pressed = (lines) => `when.pressed('remove', async (item) => { ${lines} });`;
  it.each([
    ['data.glasses += 1;', 'data.glasses = data.glasses + 1;'],
    ['data.week.push(1);', 'data.week = [...data.week, 1];'],
    ["toast('{title}!', { item });", "toast('{name}!', { name: item.title });"],
    ["const one = find(data.books, 'id', 'a'); if (one) one.done = true;", "const book = data.books.find((x) => x.id === 'a'); if (book) { book.done = true; }"],
    ['if (!data.loud) { data.glasses = 1; }', 'if (data.loud === false) data.glasses = 1;'],
    ["data.draft = `${item.title}!`;", "data.draft = item.title + '!';"],
  ])('%s', (a, b) => {
    expect(isSame(pressed(a), pressed(b))).toBe(true);
    expect(isSame(pressed(b), pressed(a))).toBe(true);
  });
  // (What blocks write may be more careful than what was there, and not the other way round.)
  it.each([
    ["const one = find(data.books, 'id', 'a'); if (one) one.done = true;", "find(data.books, 'id', 'a').done = true;"],
    ['data.glasses = number(data.draft);', 'data.glasses = data.draft;'],
    ['await ui.openNote(item.id);', 'ui.openNote(item.id);'],
  ])('only in one direction: %s', (careful, plain) => {
    const kit = "import { number } from './kit.js';\n";
    expect(isSame(kit + pressed(careful), kit + pressed(plain))).toBe(true);
    expect(isSame(kit + pressed(plain), kit + pressed(careful))).toBe(false);
  });
});
