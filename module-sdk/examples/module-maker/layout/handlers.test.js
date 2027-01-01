import { expect, test } from 'vitest';
import { lineOf, withHandler } from './handlers.js';

test('what happens when a part is pressed, in code', () => {
  const code = "import { data, when } from './kit.js';\n\nwhen.pressed('add', () => {\n  data.n += 1;\n});\n";
  expect([lineOf(code, 'pressed', 'add'), lineOf(code, 'edited', 'add'), lineOf(code, 'pressed', 'ad')]).toEqual([3, 0, 0]);
  expect(withHandler(code, 'pressed', 'add')).toEqual({ code, line: 3 });
  const more = withHandler(code, 'edited', 'name');
  expect(more.code).toBe(`${code}\nwhen.edited('name', () => {\n  \n});\n`);
  expect(more.code.split('\n')[more.line - 1]).toBe('  ');
  const fresh = withHandler('', 'pressed', 'go$');
  expect(fresh.code).toBe("import { when } from './kit.js';\n\nwhen.pressed('go$', () => {\n  \n});\n");
  expect(lineOf(fresh.code, 'pressed', 'go$')).toBe(3);
});
