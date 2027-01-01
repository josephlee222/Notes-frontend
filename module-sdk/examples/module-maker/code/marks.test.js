import { parse } from 'acorn';
import { describe, expect, it } from 'vitest';
import { codeOf } from '../model/logic.js';
import { textFiles } from '../model/generate.js';
import { TEMPLATES } from '../templates/index.js';
import { marks } from './marks.js';
import { prepare } from './transform.js';

const AS = { ecmaVersion: 'latest', sourceType: 'module' };
function marked(code, options) {
  const { order, sites } = prepare(new Map([['main.js', code], ['kit.js', '']]), { guard: false, marks: { add: marks, of: (path) => path === 'main.js' }, ...options });
  const text = order.find((one) => one.path === 'main.js').parts.map((part) => (typeof part === 'string' ? part : './kit.js')).join('');
  parse(text, AS);
  expect(text.split('\n')).toHaveLength(code.split('\n').length);
  return { text, sites };
}
/** What runs, in its order: 'do 3', or 'if 2 = false' with what was seen. begin gets what the code exports, and on: what it gave to `when`. */
async function ran(code, begin = ({ go }) => go(), options) {
  const { text, sites } = marked(code, options);
  const said = [];
  const at = (n) => void said.push([n]);
  const on = {};
  const when = new Proxy({}, { get: (_, kind) => (...given) => (on[kind] = given.at(-1)) });
  const body = text.replace(/^import \{([^}]*)\} from .*$/gm, (_, names) => `const {${names.replaceAll(' as ', ': ')}} = kit;`).replace(/^import \* as (\w+) from .*$/gm, 'const $1 = kit;').replace(/^export (?:async )?function\*? (\w+)/gm, (all, name) => `out.${name} = ${name}; ${all.slice(7)}`);
  const saw = (n, value) => (said.push([n, value]), value);
  const wrap = (n, fn) => (...given) => (at(n), fn(...given));
  const out = {};
  new Function('__at', '__saw', '__on', '__loop', 'kit', 'out', `'use strict';${body}`)(at, saw, wrap, () => {}, { when }, out);
  const gave = await begin({ ...out, on });
  const rows = said.map(([n, ...value]) => `${sites[n].kind} ${sites[n].line}${value.length ? ` = ${JSON.stringify(value[0])}` : ''}`);
  return { rows, gave, sites, said };
}
const go = (...lines) => `export function go() {\n${lines.join('\n')}\n}`;

describe('marks', () => {
  it('say each step, and what came of it', async () => {
    const { rows } = await ran(go('let n = 1;', 'n += 4;', 'n++;', '--n;', 'const [a] = [n];', 'if (n > 2) { n = a; }', 'if (n > 9) n = 0; else n = 7;', 'return n;'));
    expect(rows).toEqual(['start 1', 'do 2', 'do 2 = 1', 'do 3', 'do 3 = 5', 'do 4', 'do 4 = 6', 'do 5', 'do 5 = 5', 'do 6', 'if 7', 'if 7 = true', 'do 7', 'do 7 = 5', 'if 8', 'if 8 = false', 'do 8', 'do 8 = 7', 'do 9', 'do 9 = 7']);
  });
  it('change nothing of what it does', async () => {
    const code = `export function go() {
      const said = [];
      const twice = (n) => n * 2
      const named = function () {}
      class Box { constructor(n) { this.n = n } get twice() { return twice(this.n) } }
      const other = class {}
      let n = 0
      n++
      ;(n)++
      said.push(n, twice(n), twice.name, named.name, other.name, new Box(4).twice)
      a: for (const x of [1, 2, 3]) for (const y of [1, 2, 3]) { if (y === 2) continue a; if (x === 3) break a; said.push([x, y]) }
      b: { if (n) break b; said.push('never') }
      do n--; while (n > 0)
      while (n++ < 3);
      for (let i = 0; i < 2; i++) said.push(i), n++
      if (n === 1) said.push('one'); else if (n === 6) said.push('six'); else said.push('more')
      switch (n) { case 6: said.push('a'); case 7: { said.push('b'); break } default: said.push('c') }
      try { null.x } catch { said.push('caught') } finally { said.push('done') }
      const list = { at: [5] }; list.at[0]++
      said.push(list.at[0], (() => ({ x: 1 }))().x)
      return n, said
    }`;
    const plain = new Function(`${code.replace('export ', '')}; return go()`)();
    const { gave, rows } = await ran(code);
    expect(gave).toEqual(plain);
    expect(gave.slice(0, 6)).toEqual([2, 4, 'twice', 'named', 'other', 8]);
    const line = code.split('\n').findIndex((one) => one.includes('list.at[0]++')) + 1;
    expect(rows).toContain(`do ${line} = 6`); // (after x++ it is what it is then)
  });
  it('count the turns of a loop, also of one without brackets', async () => {
    const turns = async (...lines) => (await ran(go(...lines))).rows.filter((row) => /^(?:loop|turn)/.test(row));
    expect(await turns('let n = 0;', 'for (const x of [1, 2]) { n += x; }')).toEqual(['loop 3', 'turn 3', 'turn 3']);
    expect(await turns('let n = 0;', 'a: while (n < 2) n++;')).toEqual(['loop 3', 'turn 3', 'turn 3']);
    expect(await turns('for (const x of []);')).toEqual(['loop 2']);
    const { sites } = marked(go('for (;;) break;'));
    expect(sites.find((one) => one.kind === 'turn').of).toBe(sites.findIndex((one) => one.kind === 'loop'));
  });
  it('ask again at each else if', async () => {
    const { rows } = await ran(go('const n = 3;', 'if (n === 1) n;', 'else if (n === 2) n;', 'else if (n === 3) return n;'));
    expect(rows.slice(3)).toEqual(['if 3', 'if 3 = false', 'if 4', 'if 4 = false', 'if 5', 'if 5 = true', 'do 5', 'do 5 = 3']);
  });
  it('know what each function was given to', async () => {
    const code = `import { when as when_, toast } from './kit.js';
import * as kit from './kit.js';
function begin() {}
when_.pressed('add', () => toast('Hi'));
when_.every(5 * 60, async () => { await 1; });
when_.opens('main', begin);
when_.newDay(begin);
kit.when.changes(\`glasses\`, () => { when_.edited('name', () => {}); });
when.pressed('not ours', () => {});
const late = () => {};
class Box { open() {} }
addEventListener('click', () => {});`;
    const { sites } = marked(code);
    expect(sites.filter((one) => one.kind === 'start').map(({ line, when, of, name }) => [line, when ?? name ?? '', of].filter((v) => v !== undefined).join(' '))).toEqual(['3 begin', '4 pressed add', '5 every 300', '6 opens main', '7 newDay', '8 changes glasses', '8 edited name', '9 ', '10 late', '11 open', '12 ']);
    const roots = sites.filter((one) => one.kind === 'start');
    for (const one of roots) expect(one.root).toBe(sites.indexOf(one));
  });
  it('run a function that is given by its name as what it was given to', async () => {
    const { rows } = await ran("import { when } from './kit.js';\nfunction begin() {\n  return 1;\n}\nwhen.opens('main', begin);", ({ on }) => on.opens());
    expect(rows).toEqual(['start 5', 'start 2', 'do 3', 'do 3 = 1']);
  });
  it('give a short function its step', async () => {
    const code = "import { when } from './kit.js';\nlet n = 0;\nwhen.pressed('add', () => n += 2);\nwhen.edited('x', () => (1, 2));\nwhen.opens('a', () => ({ n }));";
    const { rows } = await ran(code, ({ on }) => [on.pressed(), on.edited(), on.opens()]);
    expect(rows).toEqual(['start 3', 'do 3', 'do 3 = 2', 'start 4', 'do 4', 'do 4 = 2', 'start 5', 'do 5', 'do 5 = {"n":2}']);
  });
  it('wait as the code does', async () => {
    const { rows, gave } = await ran("export async function go() {\n  const a = await Promise.resolve(4);\n  for await (const x of [a]) return x;\n}");
    expect(gave).toBe(4);
    expect(rows).toEqual(['start 1', 'do 2', 'do 2 = 4', 'loop 3', 'turn 3', 'do 3', 'do 3 = 4']);
  });
  it('leave out what runs while the file is read', () => {
    expect(marked("import { when } from './kit.js';\nlet n = 0;\nif (n) n++;\nfor (const x of []) n += x;").sites).toEqual([]);
  });
  it('get along with the guards of loops', async () => {
    const { rows } = await ran(go('let n = 0;', 'for (;;) if (n++ > 1) break;', 'do n--; while (n > 0)'), undefined, { guard: true });
    expect(rows.filter((row) => row === 'turn 3')).toHaveLength(3);
    expect(rows.filter((row) => row === 'do 4')).toHaveLength(3);
  });
});

describe('the templates with marks', () => {
  for (const { id, load } of TEMPLATES) {
    it(`${id}: each step of blocks has a block`, async () => {
      const project = await load();
      const files = textFiles(project);
      files.set('kit.js', '');
      const mine = Object.keys(project.screens).map((name) => `${name}.js`);
      const { order, sites, errors } = prepare(files, { marks: { add: marks, of: (path) => mine.includes(path) } });
      expect(errors).toEqual([]);
      for (const { parts } of order) parse(parts.map((part) => (typeof part === 'string' ? part : 'x')).join(''), AS);
      for (const { path, line, kind } of sites) {
        const made = codeOf(project, path.slice(0, -3));
        if (made.use === 'blocks') expect(made.lines[line - 1], `${path}:${line} ${kind}`).toBeTruthy();
      }
    });
  }
});
