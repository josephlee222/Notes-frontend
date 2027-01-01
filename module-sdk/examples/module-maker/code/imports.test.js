import { describe, expect, it } from 'vitest';
import { addImport, doesImport, importedNames, importsOf, renameImports } from './imports.js';
import { applyChanges } from './text.js';

const added = (code, ...given) => {
  const change = addImport(code, ...given);
  return change && applyChanges(code, [change]);
};

describe('imports', () => {
  it('are found, whatever else is in the file', () => {
    const code = "// import { no } from './no.js';\nimport { data, when as on } from './kit.js';\nimport './side.js'\nimport all, { b } from \"./b.js\";\nimport * as c from './c.js';\n\nwhen.(";
    expect(importsOf(code).map(({ source, names }) => [source, names.map(({ name, as }) => `${name} ${as}`).join()])).toEqual([['./kit.js', 'data data,when on'], ['./side.js', ''], ['./b.js', 'b b,default all'], ['./c.js', '* c']]);
    expect([...importedNames(code).keys()]).toEqual(['data', 'on', 'b', 'all', 'c']);
  });
  it('get another name where it belongs', () => {
    expect(added("import { data, when } from './kit.js';\n", 'toast')).toBe("import { data, toast, when } from './kit.js';\n");
    expect(added("import { data } from './kit.js';\n", 'when')).toBe("import { data, when } from './kit.js';\n");
    expect(added("import { when, data } from './kit.js';\n", 'go')).toBe("import { when, data, go } from './kit.js';\n");
    expect(added("import {} from './kit.js';", 'go')).toBe("import { go } from './kit.js';");
    expect(added("import {\n  data,\n  when,\n} from './kit.js';", 'toast')).toBe("import {\n  data,\n  toast,\n  when,\n} from './kit.js';");
    expect(added("import {\n  data,\n  when,\n} from './kit.js';", 'zoo')).toBe("import {\n  data,\n  when,\n  zoo,\n} from './kit.js';");
    expect(added("import { data } from './kit.js';", 'data')).toBe(null);
    expect(added("import { now as data } from './kit.js';", 'data')).toBe(null);
  });
  it('can be called something else in this file', () => {
    expect(added("import { data, when } from './kit.js';", 'now', './kit.js', 'now2')).toBe("import { data, now as now2, when } from './kit.js';");
    expect(added('', 'add', './shared.js', 'add2')).toBe("import { add as add2 } from './shared.js';\n");
    expect(added("import { add } from './kit.js';", 'add', './shared.js', 'add2')).toBe("import { add } from './kit.js';\nimport { add as add2 } from './shared.js';");
  });
  it('get a line of their own where there is none', () => {
    expect(added('', 'when')).toBe("import { when } from './kit.js';\n");
    expect(added('when.opens(() => {});\n', 'when')).toBe("import { when } from './kit.js';\n\nwhen.opens(() => {});\n");
    expect(added("import { week } from './week.js';\nweek();", 'when')).toBe("import { when } from './kit.js';\nimport { week } from './week.js';\nweek();");
    expect(added("import { when } from './kit.js';\n\nwhen();", 'week', './week.js')).toBe("import { when } from './kit.js';\nimport { week } from './week.js';\n\nwhen();");
  });
  it('follow a file that gets another name', () => {
    expect(renameImports("import { a } from './week.js';\nexport * from \"./week.js\";\nimport('./week.js');\nlet b = './week.js';", 'week.js', 'days.js')).toBe("import { a } from './days.js';\nexport * from \"./days.js\";\nimport('./days.js');\nlet b = './week.js';");
    expect(doesImport("import { a } from './week.js';", 'week.js')).toBe(true);
    expect(doesImport("// import { a } from './week.js';", 'week.js')).toBe(false);
  });
});
