import { describe as suite, expect, it } from 'vitest';
import { b, project as water, run, savedAs, under, words } from '../blocks/testing.js';
import { describe } from '../blocks/edit.js';
import { withBlocks } from '../blocks/read/index.js';
import { inBlocks, putOwn, takePart, turnsToCode } from './own.js';
import { codePieces, joinCode, renameOwn, takesAllData, withImports } from './ownCode.js';
import * as code from './ownCode.js';
import { codeOf } from './logic.js';
import { newProject, partsOf, setFields, setFile, setLogic } from './project.js';
import { TEMPLATES } from '../templates/index.js';

const CODE = `// What the first screen does.

import { data, toast, when } from './kit.js';
import { week, month as four } from './week.js';
import * as all from './shared.js';

const STEPS = [1, 2]; // how far
/* All that
 
   was said. */
let said = [];
said.push('a');

// Says it, and keeps it.
function say(text) {
  said.push(text);
  toast(text);
}
const unused = four;

/** A glass more. */
when.pressed('add', async () => {
  data.glasses += STEPS[0];
  say(week);
});
when.edited('title', (value) => all.greet(value));
when.changes('glasses', () => toast('!'));
when.opens('main', () => {});
when.opens(() => {});
when.every(5 * 60, () => {});
for (const name of ['a', 'b']) when.pressed(name, () => {});
`;

suite('code in pieces', () => {
  const pieces = codePieces(CODE);
  const of = (part) => pieces.tops.filter((top) => top.part === part).map(({ id }) => id);

  it('cuts out a handler with all it uses', () => {
    expect(pieces.cut(pieces.used(of('add'))).text).toBe(`import { data, toast, when } from './kit.js';
import { week } from './week.js';

const STEPS = [1, 2]; // how far

/* All that
 
   was said. */
let said = [];

said.push('a');

// Says it, and keeps it.
function say(text) {
  said.push(text);
  toast(text);
}

/** A glass more. */
when.pressed('add', async () => {
  data.glasses += STEPS[0];
  say(week);
});
`);
    expect(pieces.cut(pieces.used(of('title'))).text).toBe("import { when } from './kit.js';\nimport * as all from './shared.js';\n\nwhen.edited('title', (value) => all.greet(value));\n");
    expect(pieces.cut(new Set()).text).toBe('');
  });
  it('knows what is done with all data at once', () => {
    const all = (text, from = 'data') => takesAllData(`import { ${from} } from './kit.js';\n${text}`);
    for (const text of ['Object.assign(data, read());', 'data[name] = 1;', 'const now = { ...data };', 'const { a, ...rest } = data;', 'show(data);']) expect(all(text), text).toBe(true);
    for (const text of ['data.a = data?.b;', "data['a'] += 1;", 'const { a, b: c } = data;', 'const one = { data: 1 };', 'const read = (data) => show(data);']) expect(all(text), text).toBe(false);
    expect([all('show(mine);', 'data as mine'), all('show(data);', 'when'), takesAllData('const a = ;')]).toEqual([true, false, false]);
  });
  it('says what each handler is, as blocks do', () => {
    expect(pieces.tops.filter(({ block }) => block).map(({ block }) => describe(block, water()))).toEqual(['when Add a glass is pressed', 'when A new book is changed', 'when variable glasses changes', 'when this screen opens', expect.stringContaining('when'), 'every 5 minutes']);
  });
  it('takes what gives a name to others along', () => {
    const shared = codePieces("const add = (a) => a + 1;\nconst less = (a) => a - 1;\nadd.by = 1;\nexport { add, less as fewer };\nexport { add as plus };\n");
    const text = shared.cut(shared.used([shared.makers.get('add')])).text;
    expect(text).toContain('add.by = 1;');
    expect(text).toContain('export { add, less as fewer };');
    expect(text).toContain('const less'); // (the line above needs it)
  });
  it('gives null for code with a mistake', () => {
    expect(codePieces('when.pressed(')).toBe(null);
    expect(codePieces('').tops).toEqual([]);
  });
});

suite('code of two', () => {
  it('renames in { a }, imports and exports', () => {
    const text = "import { add, sum as total } from './a.js';\nexport const size = add(1);\nconst { size: b, c = size } = { size, d: { size: 1 }, [size]: size };\nexport { size as large, b };\nthis.size = (size) => ({ size });\nconst { total: e } = x;\ntotal();\n";
    expect(renameOwn(text, 'size', 'size2')).toBe("import { add, sum as total } from './a.js';\nexport const size2 = add(1);\nconst { size: b, c = size2 } = { size: size2, d: { size: 1 }, [size2]: size2 };\nexport { size2 as large, b };\nthis.size = (size2) => ({ size: size2 });\nconst { total: e } = x;\ntotal();\n");
    expect(renameOwn(text, 'add', 'add2')).toContain("import { add as add2, sum as total } from './a.js';\nexport const size = add2(1);");
    expect(renameOwn(text, 'total', 'all')).toMatch(/^import \{ add, sum as all \}[^]*\{ total: e \} = x;\nall\(\);/);
    expect(renameOwn(text, 'b', 'b2')).toContain('{ size: b2, c = size }');
    expect(renameOwn('const { a, b = 1 } = x;\nexport { a };', 'b', 'c')).toBe('const { a, b: c = 1 } = x;\nexport { a };');
    expect(renameOwn('const { a } = x;\nexport { a };', 'a', 'c')).toBe('const { a: c } = x;\nexport { c };');
    expect(renameOwn("import * as a from './b.js';\nimport d from './d.js';\na.a(d);", 'a', 'c')).toBe("import * as c from './b.js';\nimport d from './d.js';\nc.a(d);");
  });
  it('calls what is shared by its new name', () => {
    const names = new Map([['add', 'add2']]);
    expect(withImports("import { add, less } from './shared.js';\nimport { add as plus } from './week.js';\nadd();", names)).toBe("import { add2 as add, less } from './shared.js';\nimport { add as plus } from './week.js';\nadd();");
    expect(withImports("import * as all from './shared.js';\nexport { add } from './shared.js';\nall.add(all.less, x.add);", names)).toBe("import * as all from './shared.js';\nexport { add2 as add } from './shared.js';\nall.add2(all.less, x.add);");
  });
  it('joins two files with the same names', () => {
    const mine = "import { data, when } from './kit.js';\nimport { week } from './a.js';\n\nconst STEP = 1;\nlet last = 0;\nconst round = (n) => Math.round(n);\n\nwhen.pressed('a', () => round(week + STEP + last));\n";
    const theirs = "import { toast, when } from './kit.js';\nimport { week } from './b.js';\nimport * as all from './c.js';\n\nconst STEP = 2;\nlet last = 0;\nconst round = (n) => Math.round(n);\n\n// Here, too.\nwhen.pressed('b', () => toast(round(week + STEP + last), all));\n";
    const { text, names } = joinCode(mine, theirs);
    expect(text).toBe(`import { data, toast, when } from './kit.js';
import { week } from './a.js';
import { week as week2 } from './b.js';
import * as all from './c.js';

const STEP = 1;
let last = 0;
const round = (n) => Math.round(n);

when.pressed('a', () => round(week + STEP + last));

const STEP2 = 2;
let last2 = 0;

// Here, too.
when.pressed('b', () => toast(round(week2 + STEP2 + last2), all));
`);
    expect([...names]).toEqual([['STEP', 'STEP2'], ['last', 'last2']]);
    expect(joinCode('', theirs).text).toBe(theirs);
    // The same again adds nothing but what may change.
    expect(joinCode("export const add = (a) => a + 1;\n", "export const add = (a) => a + 1;\n").text).toBe("export const add = (a) => a + 1;\n");
    expect(joinCode('const seen = {};\n', 'const seen = {};\n').text).toBe('const seen = {};\n\nconst seen2 = {};\n');
    expect(joinCode('', 'export const add = 1;\n', { avoid: new Set(['add']) })).toMatchObject({ text: 'export const add2 = 1;\n' });
  });
  it('puts it to code that has a mistake in it', () => {
    const { text } = joinCode("import { when } from './kit.js';\nwhen.pressed('a', () => { const say = 1;\n", "import { toast, when } from './kit.js';\nfunction say() { toast('x'); }\nwhen.pressed('b', say);\n");
    expect(text).toBe("import { toast, when } from './kit.js';\nwhen.pressed('a', () => { const say = 1;\n\nfunction say2() { toast('x'); }\nwhen.pressed('b', say2);\n");
  });
});

suite('blocks and code', () => {
  const blocks = setLogic(
    setLogic(water(), 'main', { use: 'blocks', blocks: savedAs(under(b('when_pressed', { PART: 'add' }), b('run', { NAME: 'more' }), b('say', { TEXT: words('{glasses} glasses') }))) }),
    'shared', { use: 'blocks', blocks: savedAs(under(b('function', { NAME: 'more' }), b('change_data', { DATA: 'glasses', BY: b('number', { NUM: 1 }) }))) },
  );
  const inCode = (project) => ['main', 'shared'].reduce((p, name) => setLogic(p, name, { use: 'code', blocks: null, text: codeOf(project, name).code }), project);
  // There, something else is called the same.
  const there = setLogic(
    setLogic(setFields(water(), { data: { glasses: water().data.glasses } }), 'main', { use: 'blocks', blocks: savedAs(under(b('when_pressed', { PART: 'add' }), b('run', { NAME: 'more' }))) }),
    'shared', { use: 'blocks', blocks: savedAs(under(b('function', { NAME: 'more' }), b('say', { TEXT: words('Other') }))) },
  );
  const does = async (project, name) => {
    const shared = await run(codeOf(project, 'shared').code);
    const made = await run(codeOf(project, 'main').code, { shared: shared.exports });
    const before = made.data.glasses;
    await made.press(name);
    return [...shared.did, ...made.did].map(([what, text]) => [what, text, made.data.glasses - before]);
  };
  it('do the same after it, whichever of the two is where', async () => {
    for (const from of [blocks, inCode(blocks)]) {
      for (const to of [there, inCode(there), newProject()]) {
        const { own } = takePart(from, 'add', { code });
        for (const one of [own, inBlocks(to, own, { screen: 'main' }, withBlocks)]) {
          const { project, name } = putOwn(to, one, { screen: 'main' }, { code, join: true });
          expect(await does(project, name)).toEqual([['toast', '{glasses} glasses', 1]]);
          if (to.data.glasses) expect(await does(project, 'add')).toEqual([['toast', 'Other', 0]]);
        }
      }
    }
  });
  it('turns blocks into code only where nothing makes blocks of it', () => {
    const { own } = takePart(inCode(blocks), 'add', { code });
    expect(turnsToCode(there, own, { screen: 'main' })).toEqual(['main', 'shared']);
    expect(turnsToCode(inCode(there), own, { screen: 'main' })).toEqual([]);
    expect(turnsToCode(newProject(), own, { screen: 'main' })).toEqual([]);
    const back = inBlocks(there, own, { screen: 'main' }, withBlocks);
    expect(turnsToCode(there, back, { screen: 'main' })).toEqual([]);
    const { project } = putOwn(there, back, { screen: 'main' }, { code });
    expect([project.logic.main.use, project.logic.shared.use]).toEqual(['blocks', 'blocks']);
    // What nothing makes blocks of stays code, and where there is code already it is left alone.
    const hard = setLogic(own, 'main', { text: `const seen = new Set();\n${own.logic.main.text}` });
    expect(turnsToCode(there, inBlocks(there, hard, { screen: 'main' }, withBlocks), { screen: 'main' })).toEqual(['main']);
    expect(inBlocks(inCode(there), own, { screen: 'main' }, withBlocks)).toBe(own);
    // The old ones stay behind, as when somebody goes on in code.
    expect(putOwn(there, own, { screen: 'main' }, { code }).project.logic.main).toMatchObject({ use: 'code', blocks: there.logic.main.blocks });
  });
  it('every part of the templates comes to blocks as blocks, also when it was written in code', async () => {
    const templates = await Promise.all(TEMPLATES.map(({ load }) => load()));
    const to = templates.find(({ name }) => name === 'Counter');
    let many = 0;
    for (const template of templates) {
      const from = Object.keys(template.logic).reduce((p, name) => setLogic(p, name, { use: 'code', blocks: null, text: codeOf(p, name).code }), template);
      for (const { name } of partsOf(from)) {
        const { own } = takePart(from, name, { code });
        if (!turnsToCode(to, own, { screen: 'main' }).length) continue;
        many++;
        expect(turnsToCode(to, inBlocks(to, own, { screen: 'main' }, withBlocks), { screen: 'main' }), `${template.name}: ${name}`).toEqual([]);
      }
    }
    expect(many).toBeGreaterThan(40);
  });
  it('leaves out what has a mistake in it', () => {
    const { own } = takePart(inCode(blocks), 'add', { code });
    const { project, left } = putOwn(there, setLogic(own, 'main', { text: 'when.pressed(' }), { screen: 'main' }, { code });
    expect([left.unread, project.logic.main]).toEqual([true, there.logic.main]);
  });
  it('files that come along use what is shared, too', () => {
    const p = setFile(setLogic(inCode(blocks), 'main', { text: "import { when } from './kit.js';\nimport { go } from './go.js';\nwhen.pressed('add', go);\n" }), 'go.js', "import { more } from './shared.js';\nexport const go = () => more();\n");
    const { own } = takePart(p, 'add', { code });
    expect([Object.keys(own.files), Object.keys(own.logic)]).toEqual([['go.js'], ['main', 'shared']]);
    const { project } = putOwn(there, own, { screen: 'main' }, { code });
    expect(project.files['go.js']).toBe("import { more2 as more } from './shared.js';\nexport const go = () => more();\n");
  });
});
