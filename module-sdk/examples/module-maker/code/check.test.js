import { afterEach, describe, expect, it, vi } from 'vitest';
import * as guide from '../guide/data/index.js';
import { setFile } from '../model/project.js';
import { putMadeUp, withMadeUp } from '../model/testing.js';
import { checkCode } from './check.js';
import { GUIDE, sample } from './sample.js';
import { applyChanges } from './text.js';

const project = sample();
const KIT = "import { ask, confirm, data, go, part, reset, toast, when } from './kit.js';\n";
const EARLY = /yet when this runs/; // (most of the code here is short, and not in a when: that is only looked at where it is about that)
const everything = (code, p = project, name = 'main') => checkCode(code, { project: p, name, guide: GUIDE });
const check = (...about) => everything(...about).filter(({ message }) => !EARLY.test(message));
/** What is said about code that has all imports: 'error [the code it is about] message'. */
const said = (code, head = KIT) => check(head + code).map(({ severity, from, to, message }) => `${severity} [${(head + code).slice(from, to)}] ${message}`);
const fixed = (code, head = KIT) => {
  const [{ fix }] = check(head + code);
  return applyChanges(head + code, fix.changes).slice(head && applyChanges(head + code, fix.changes).startsWith(head) ? head.length : 0);
};

afterEach(() => vi.unstubAllGlobals());

describe('the checks of code', () => {
  it('say nothing about code that is fine', () => {
    expect(
      said(`when.pressed('add', async (item, index, event) => {
  const { title, ...rest } = await ask('What?') ? { title: data.draft } : {};
  data.books.push({ title, pages: 3, rest });
  for (const [i, book] of data.books.entries()) if (book.done) console.log(i, Math.round(book.pages));
  if (await confirm('Sure?')) go('book', data.books[0]);
  outer: while (true) break outer;
  data['glasses'] = 0;
  part('about').hide();
  reset('week');
  typeof nothing === 'undefined';
  setTimeout(() => toast(screen.width + 'x'), 10);
  await fetch('./pictures/a.png');
});
when.edited('title', (value) => {});
when.pressed('about', () => {});
when.opens(() => {});
when.opens('book', (given) => {});
export class Thing { a = 1; b() { return this.a; } }
`),
    ).toEqual([]);
  });
  it('only say what is wrong first while the code cannot be read', () => {
    expect(said('toast(;\nnope();')).toEqual(["error [;] A ) is missing before this. The ( of line 2 is still open."]);
  });
  it('know what has to be imported, also where a new browser has one of the same name', () => {
    vi.stubGlobal('document', {});
    vi.stubGlobal('when', () => {});
    vi.stubGlobal('brandNew', 1);
    expect(said("when.opens(() => brandNew);", '')).toEqual(['error [when] “when” has to be imported from kit.js']);
  });
  it('know what has to be imported', () => {
    expect(said("toast('Hi');\ntoast('Ho');", '')).toEqual(['error [toast] “toast” has to be imported from kit.js']);
    expect(fixed("when.opens(() => toast('Hi'));", "import { when } from './kit.js';\n")).toBe("import { toast, when } from './kit.js';\nwhen.opens(() => toast('Hi'));");
    expect(fixed('clear();', '')).toBe("import { clear } from './shared.js';\n\nclear();");
    expect(said("find([], 'a');", '')[0]).toContain('has to be imported');
    expect(said("confirm('Sure?');", '')[0]).toContain('has to be imported');
  });
  it('know what kit.js and the other files have', () => {
    expect(said('', "import { data, tost } from './kit.js';")).toEqual(['error [tost] kit.js has no “tost”']);
    expect(fixed('', "import { tost } from './kit.js';")).toBe("import { toast } from './kit.js';");
    expect(said('', "import { week } from './shared.js';")).toEqual(['error [week] shared.js has no “week”']);
    expect(said('', "import { week } from './wek.js';")).toEqual(["error ['./wek.js'] There is no file “wek.js” in this module"]);
    const p = setFile(project, 'week.js', 'export function week() {}\n');
    expect(check("import { week } from './week.js';\nweek();", p)).toEqual([]);
    expect(applyChanges("import { week } from './wek.js';", check("import { week } from './wek.js';", p)[0].fix.changes)).toBe("import { week } from './week.js';");
    expect(check('week();', p)[0].message).toBe('“week” has to be imported from week.js');
  });
  it('find names that are not there', () => {
    expect(said('tost(1);')).toEqual(['error [tost] There is no “tost” here']);
    expect(fixed('tost(1);')).toBe('toast(1);');
    expect(said('glasses += 1;')).toEqual(['error [glasses] “glasses” is in the data. In code that is data.glasses']);
    expect(fixed('glasses += 1;')).toBe('data.glasses += 1;');
    expect(fixed('toast({ glasses });')).toBe('toast({ glasses: data.glasses });');
    expect(fixed('glasses += 1;', '')).toBe("import { data } from './kit.js';\n\ndata.glasses += 1;");
    expect(fixed('add.hide();')).toBe("part('add').hide();");
    expect(checkCode('nope();', { project, name: 'main' })).toEqual([]);
  });
  it('know the parts, the screens and the data', () => {
    expect(said("when.pressed('ad', () => {});")).toEqual(["error ['ad'] There is no part called “ad”"]);
    expect(fixed("when.pressed('ad', () => {});")).toBe("when.pressed('add', () => {});");
    expect(said("part('zzzz').hide();")).toEqual(["error ['zzzz'] There is no part called “zzzz”"]);
    expect(said("go('boook');")).toEqual(["error ['boook'] There is no screen called “boook”"]);
    expect(said("when.changes('glases', () => {}); reset('goal2');")).toHaveLength(2);
    expect(said("when.pressed('heading', () => {});")).toEqual(["warning ['heading'] “heading” can't be pressed, so this never runs"]);
    expect(fixed("when.pressed('done', () => {});")).toBe("when.edited('done', () => {});");
    expect(said("when.edited('about', () => {});")[0]).toContain('Nothing can be filled in');
    expect(said('data.glases += 1;')).toEqual(['error [glases] There is no data called “glases”']);
    expect(fixed('data.glases += 1;')).toBe('data.glasses += 1;');
  });
  it('know what there is under a name of the kit', () => {
    expect(said("when.presed('add', () => {}); part('add').hid(); part('add').hide();")).toEqual(['error [presed] when has no “presed”', 'error [hid] part(…) has no “hid”']);
    expect(fixed("when.presed('add', () => {});")).toBe("when.pressed('add', () => {});");
    expect(said('const when = {}; when.nothing;', '')).toEqual([]);
  });
  it('can make the data that is missing, of the right kind', () => {
    const kind = (code) => {
      const [{ fix, more = [] }] = check(KIT + code);
      const { run } = [fix, ...more].find((f) => f.run);
      return Object.values(run(project).data).at(-1).kind;
    };
    expect(kind('data.steps += 1;')).toBe('number');
    expect(kind('data.steps++;')).toBe('number');
    expect(kind("data.steps.push('a');")).toBe('list');
    expect(kind("data.steps.push({ a: 'a' });")).toBe('records');
    expect(kind("data.nickname = 'a';")).toBe('text');
    expect(kind('data.ready = true;')).toBe('yesno');
  });
  it('leave names alone that the file makes itself', () => {
    expect(said('const f = (data) => data.nothing;', "import { when } from './kit.js';\n")).toEqual([]);
    expect(said("const part = (a) => a; part('nothing');", '')).toEqual([]);
    expect(said('const localStorage = {}; localStorage.a = 1;', '')).toEqual([]);
  });
  it('say what does not work in a module', () => {
    expect(said("localStorage.setItem('a', 1);")[0]).toMatch(/^warning \[localStorage\] A module can't keep/);
    expect(said("window.localStorage.setItem('a', 1);")).toHaveLength(1);
    expect(fixed("alert('Hi');")).toBe("toast('Hi');");
    expect(fixed("when.pressed('add', () => {\n  const a = prompt('What?');\n});")).toBe("when.pressed('add', async () => {\n  const a = await ask('What?');\n});");
    expect(said("window.open('https://a.example');")).toHaveLength(1);
    expect(said("location.href = 'https://a.example';")).toHaveLength(1);
    expect(said("const a = { localStorage: 1 }; a.localStorage; a.alert();")).toEqual([]);
  });
  it('know which sites may be reached', () => {
    const code = `${KIT}await fetch(\`https://api.example.com/a?b=\${data.goal}\`);`;
    const [{ message, fix }] = check(code);
    expect(message).toContain('may not reach api.example.com');
    const allowed = fix.run(project);
    expect(allowed.network).toEqual(['https://api.example.com']);
    expect(check(code, allowed)).toEqual([]);
    expect(said("fetch('http://api.example.com/');")[0]).toContain('begin with https');
  });
  it('say when something is used before it is there', () => {
    const early = (code, head = KIT) => everything(head + code).filter(({ message }) => EARLY.test(message)).map(({ from, to, message, fix }) => ({ at: (head + code).slice(from, to), message, then: fix && applyChanges(head + code, fix.changes).slice(head === KIT ? KIT.length : 0) }));
    expect(early('data.glasses += 1;\nif (data.goal) {\n  await 1;\n}\nwhen.opens(() => data.goal);')).toEqual([
      { at: 'data.glasses', message: expect.stringContaining("The data isn't there yet"), then: 'when.opens(async () => {\n  data.glasses += 1;\n  if (data.goal) {\n    await 1;\n  }\n});\nwhen.opens(() => data.goal);' },
    ]);
    expect(early("go('book');", "import { go } from './kit.js';\n")[0].then).toBe("import { go, when } from './kit.js';\nwhen.opens(() => {\n  go('book');\n});");
    expect(early('const { glasses } = data;')).toHaveLength(1);
    expect(early('const many = data.glasses;')[0].then).toBe(undefined);
    expect(early('const many = () => data.glasses;\nclass A { b = data.goal; }\nfunction c() { go("book"); }')).toEqual([]);
  });
  it('find slips', () => {
    expect(said('const a = 1;\na = 2;')).toEqual(["error [a] “a” is made with const, so it can't change"]);
    expect(fixed('const a = 1;\na = 2;')).toBe('let a = 1;\na = 2;');
    expect(said("toast = 1;")[0]).toContain('comes from another file');
    expect(fixed('if (data.goal = 1) go("book");')).toBe('if (data.goal === 1) go("book");');
    expect(said('let m; while ((m = data.week.pop())) toast(m);')).toEqual([]);
  });
});

describe('what only some parts can do', () => {
  withMadeUp();
  const all = (code) => checkCode(KIT + code, { project: putMadeUp(project), name: 'main', guide }).filter(({ message }) => !EARLY.test(message)).map(({ severity, message }) => `${severity} ${message}`);
  it('is fine with those', () => {
    expect(all("when.done('rest', () => {}); when.moved('board', () => {}); when.pressed('board', () => {}); part('rest').start(); part('rest').pause(); part('rest').reset(); part('second').open();")).toEqual([]);
  });
  it('is said about the others', () => {
    expect(all("when.done('add', () => {}); when.moved('rest', () => {}); when.done('about', () => {});")).toEqual(['warning “add” isn\'t a timer, so this never runs', 'warning “rest” has no cards to move, so this never runs', 'warning “about” isn\'t a timer, so this never runs']);
    expect(all("part('add').start(); part('about').reset(); part('rest').open(); part('boxes').open();")).toEqual(['error “add” isn\'t a timer, so this does nothing', 'error “about” isn\'t a timer, so this does nothing', 'error “rest” isn\'t a tab, so it can\'t be opened', 'error “boxes” isn\'t a tab, so it can\'t be opened']);
    const code = `${KIT}when.moved('add', () => {});`;
    expect(applyChanges(code, checkCode(code, { project, name: 'main', guide })[0].fix.changes)).toBe(`${KIT}when.pressed('add', () => {});`);
    expect(all("when.done('ret', () => {});")).toEqual(['error There is no part called “ret”']);
  });
});
