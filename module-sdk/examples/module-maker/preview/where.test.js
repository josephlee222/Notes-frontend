import { describe, expect, it } from 'vitest';
import { named, whereIn, wrongImportIn } from './where.js';

const FILES = { 'blob:null/1-2': 'main.js', 'blob:null/3-4': 'kit.js', 'blob:null/5-6': 'größe.js' };
const OWN = ['kit.js'];

describe('where something happened', () => {
  it.each([
    ['Chromium', 'TypeError: x\n    at save (kit.js:7:20)\n    at add (main.js:12:5)\n    at Object.press (kit.js:7:3)', { file: 'main.js', line: 12, column: 5 }],
    ['Chromium, without a name', 'Error: x\n    at main.js:3:1', { file: 'main.js', line: 3, column: 1 }],
    ['Firefox', 'save@blob:null/3-4:7:20\nadd@blob:null/1-2:12:5\n', { file: 'main.js', line: 12, column: 5 }],
    ['Firefox with the names', 'add@main.js:12:5', { file: 'main.js', line: 12, column: 5 }],
    ['WebKit', 'save@kit.js:7:20\nmodule code@main.js:2:9', { file: 'main.js', line: 2, column: 9 }],
    ['a name with other letters', '    at add (größe.js:4:2)', { file: 'größe.js', line: 4, column: 2 }],
  ])('%s', (_, stack, at) => expect(whereIn(stack, FILES, OWN)).toEqual(at));

  it('is nowhere when none of it is theirs', () => {
    expect(whereIn('    at kit.js:1:2\n    at https://elsewhere.example/a.js:1:2', FILES, OWN)).toBe(null);
    expect(whereIn(undefined, FILES)).toBe(null);
  });
});

it('names files instead of blobs', () => expect(named("Failed in 'blob:null/1-2' (blob:null/5-6:3) blob:null/9", FILES)).toBe("Failed in 'main.js' (größe.js:3) blob:null/9"));

describe('an import of something that is not there', () => {
  const scripts = [
    { path: 'kit.js', parts: ['export const app = 1;'] },
    { path: 'shared.js', parts: ["import { app } from '", { importOf: 'mine.js' }, "';\n"] },
    { path: 'main.js', parts: ["// import { app }\nimport { when } from '", { importOf: 'shared.js' }, "';\nimport {\n  data,\n  happy, app as other,\n} from '", { importOf: 'kit.js' }, "';\napp();"] },
  ];
  it.each([
    "SyntaxError: The requested module 'kit.js' does not provide an export named 'app'",
    "SyntaxError: The requested module 'kit.js' doesn't provide an export named: 'app'",
    "SyntaxError: Importing binding name 'app' is not found. kit.js",
  ])('%s', (message) => expect(wrongImportIn(message, scripts, OWN)).toEqual({ name: 'app', from: 'kit.js', at: { file: 'main.js', line: 5 } }));
  it('is somewhere else', () => {
    expect(wrongImportIn("SyntaxError: Importing binding name 'app' is not found.", scripts, OWN).at).toEqual({ file: 'shared.js', line: 1 });
    expect(wrongImportIn("… does not provide an export named 'nothing'", scripts)).toBe(null);
    expect(wrongImportIn('TypeError: x', scripts)).toBe(null);
  });
});
