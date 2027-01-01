import { describe, expect, it } from 'vitest';
import { newProject, setFile, setLogic } from '../model/project.js';
import { textFiles } from '../model/generate.js';
import { makeLoopGuard } from './loops.js';
import { pathOf, prepare } from './transform.js';

const files = (all) => new Map(Object.entries(all));
const text = (parts) => parts.map((p) => (typeof p === 'string' ? p : `<${p.importOf}>`)).join('');
const made = (all, options) => {
  const { order, ...rest } = prepare(files(all), options);
  return { ...rest, order: order.map(({ path }) => path), text: Object.fromEntries(order.map(({ path, parts }) => [path, text(parts)])) };
};

describe('scripts for the preview', () => {
  it('come after what they import, named by it', () => {
    const { order, text, errors } = made({
      'page.js': "import { start } from './kit.js';\nimport './main.js';\nimport('./late.js').then(go);\nstart();",
      'main.js': 'import { a } from "./lib/a.js"; export { b } from \'./kit.js\';',
      'lib/a.js': "import '../kit.js';\nexport const a = 1;",
      'late.js': 'export default 1;',
      'kit.js': 'export const b = 1;',
      'kit.css': 'body {}',
    });
    expect(errors).toEqual([]);
    expect(order).toEqual(['kit.js', 'lib/a.js', 'main.js', 'late.js', 'page.js']);
    expect(text['page.js']).toBe("import { start } from '<kit.js>';\nimport '<main.js>';\nimport('<late.js>').then(go);\nstart();");
    expect(text['main.js']).toBe('import { a } from "<lib/a.js>"; export { b } from \'<kit.js>\';');
  });
  it('say what is wrong, at its place', () => {
    const { order, errors } = made({ 'page.js': "import './main.js';\nimport './other.js';", 'main.js': "\nimport x from './week.js';", 'other.js': 'let a = ;', 'fine.js': 'let a = 1;', 'web.js': "import 'https://x.example/a.js';\nimport 'react';" });
    expect(order).toEqual(['fine.js']);
    expect(errors.map(({ path, line, text }) => `${path}:${line} ${text}`)).toEqual([
      'main.js:2 There is no file “week.js” in this module',
      "other.js:1 “;” isn't expected here",
      'web.js:1 Code from another website can\'t be used in a module: “https://x.example/a.js”',
      "web.js:2 “react” can't be imported. Only files of this module can, such as ./kit.js",
    ]);
  });
  it('find circles', () => {
    const { cycles, errors, order } = made({ 'a.js': "import './b.js';", 'b.js': "\nimport './c.js';", 'c.js': "import './b.js';", 'd.js': '' });
    expect(cycles).toEqual([['b.js', 'c.js']]);
    expect(errors).toEqual([{ path: 'c.js', line: 1, column: 9, text: expect.stringContaining('b.js → c.js → b.js') }]);
    expect(order).toEqual(['d.js']);
  });
  it('guard each loop without moving a line', () => {
    const code = 'let n = 0;\nwhile (n < 3) n++;\nfor (const a of [1, 2]) {\n  n += a;\n}\ndo n--; while (n > 2)\nfor (;;) for (const k in { a: 1 }) if (k) { n = 9; break; } else n;\n';
    expect(made({ 'a.js': code }, { guard: false }).text['a.js']).toBe(code);
    const out = made({ 'a.js': code }).text['a.js'];
    expect(out.split('\n')).toEqual([
      'let n = 0;',
      'while (n < 3) {__loop("a.js:2");n++;}',
      'for (const a of [1, 2]) {__loop("a.js:3");',
      '  n += a;',
      '}',
      'do {__loop("a.js:6");n--;} while (n > 2)',
      'for (;;) {__loop("a.js:7");for (const k in { a: 1 }) {__loop("a.js:7");if (k) { n = 9; break; } else n;}}',
      '',
    ]);
  });
  it('have more in them only where they are asked for', () => {
    const all = { 'a.js': "import './b.js';\nfor (const x of []) x;", 'b.js': 'export const b = 1;', 'kit.js': 'x' };
    const add = (tree, code, path, sites) => (sites.push({ path }), [{ at: code.length, text: `/* ${sites.length - 1} */` }]);
    const plain = prepare(files(all));
    expect(plain).not.toHaveProperty('sites');
    const out = prepare(files(all), { marks: { add, of: (path) => path === 'b.js' } });
    expect(out.sites).toEqual([{ path: 'b.js' }]);
    const other = (order) => order.filter((one) => one.path !== 'b.js');
    expect(other(out.order)).toEqual(other(plain.order));
    expect(text(out.order.find((one) => one.path === 'b.js').parts)).toBe('export const b = 1;/* 0 */');
  });
  it('leave the kit as it is, and take the files of a project', () => {
    let p = newProject({ name: 'Water' });
    p = setLogic(p, 'main', { use: 'code', text: "import { when } from './kit.js';\nimport { week } from './week.js';\nwhen.opens(() => week());\n" });
    p = setFile(p, 'week.js', 'export const week = () => 7;\n');
    const all = textFiles(p).set('kit.js', 'for (;;) this is not read');
    const { order, errors } = prepare(all);
    expect(errors).toEqual([]);
    expect(order.map(({ path }) => path)).toEqual(['kit.js', 'words.js', 'project.js', 'week.js', 'main.js', 'page.js']);
    expect(order[0].parts).toEqual(['for (;;) this is not read']);
  });
  it('know where a path leads', () => {
    expect(pathOf('a/b.js', './c.js')).toBe('a/c.js');
    expect(pathOf('a/b.js', '../c.js?x')).toBe('c.js');
    expect(pathOf('b.js', 'react')).toBe(null);
    expect([pathOf('b.js', '../c.js'), pathOf('a/b.js', '../../c.js')]).toEqual([null, null]);
    expect(made({ 'a.js': "import '../b.js';", 'b.js': '' }).errors).toMatchObject([{ path: 'a.js', text: 'There is no file “../b.js” in this module' }]);
  });
});

describe('the guard of loops', () => {
  it('ends one that goes on and on, not one that pauses', () => {
    let time = 0;
    let rest = null;
    const loop = makeLoopGuard({ now: () => time, pause: (fn) => (rest = fn) });
    expect(() => {
      for (let i = 0; i < 1e6; i++) {
        loop('main.js:3');
        time += 0.01;
      }
    }).toThrow("This loop doesn't end (main.js:3)");
    for (let i = 0; i < 1e6; i++) {
      loop('main.js:3');
      time += 0.01;
      if (i % 1000 === 0) rest();
    }
  });
});
