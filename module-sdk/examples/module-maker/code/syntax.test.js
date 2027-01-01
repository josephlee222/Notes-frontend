import { describe, expect, it } from 'vitest';
import { applyChanges } from './text.js';
import { syntaxOf } from './syntax.js';

const said = (code) => {
  const wrong = syntaxOf(code);
  return wrong && `${wrong.line}:${wrong.column} ${wrong.text} [${code.slice(wrong.from, wrong.to)}]`;
};

describe('what is wrong with code', () => {
  it('says nothing about code that can be read', () => {
    expect(syntaxOf('')).toBe(null);
    expect(syntaxOf("import { data } from './kit.js';\nawait 1;\nexport const a = async () => { await 2; };")).toBe(null);
  });
  it('finds the bracket that is missing', () => {
    expect(said("when.pressed('a', () => {\n  data.a += 1;\n")).toBe('1:25 This { is never closed. A } is missing. [{]');
    expect(said("when.pressed('a', () => {\n  toast('Hi';\n});")).toBe('2:13 A ) is missing before this. The ( of line 2 is still open. [;]');
    expect(said("when.pressed('a', () => {\n  if (x) {\n    y();\n});")).toBe('4:2 A } is missing before this. The { of line 1 is still open. [)]');
    expect(said('f();\n}')).toBe('2:1 This } is one too many [}]');
    expect(said('const list = [1, 2;')).toContain('A ] is missing before this');
  });
  it('knows texts without an end', () => {
    expect(said("toast('Hello);\nnext();")).toBe("1:7 This text has no end. A ' is missing. ['Hello);]");
    expect(said('const a = `x\n')).toContain('A ` is missing');
    expect(said('/* so')).toContain('This comment has no end');
  });
  it('knows the usual slips', () => {
    expect(said('let a = 1;\nlet a = 2;')).toBe('2:5 “a” is there already. Give this one another name. [a]');
    expect(said('const class = 1;')).toContain('“class” is a word of the language');
    expect(said('const a;')).toContain('“const” needs a value at once');
    expect(said('f(a b)')).toBe('1:5 Something is missing before “b”: a comma, a sign such as +, or a bracket [b]');
    expect(said('if (a) { b(); } } else { c(); }')).toContain('one too many');
    expect(said('b(); else { c(); }')).toContain('There is no “if”');
    expect(said('const a = 1 + ;')).toBe("1:15 “;” isn't expected here [;]");
    expect(said('f(async () => {\n  await notes.\n});')).toBe('2:14 Something is missing after this dot [.]');
    expect(said('return 1;')).toContain('“return” only works in a function');
    expect(said('if (1 = a) b();')).toContain('To compare two things, write ===');
    expect(said('let 2a = 1;')).toBeTruthy();
    expect(said('function f() {\n  import a from "./b.js";\n}')).toContain('“import”');
  });
  it('puts wide signs right, all of the line', () => {
    const code = 'toast（"はい（1）"）；\n';
    const wrong = syntaxOf(code);
    expect(wrong.text).toBe('“（” is a wide sign. Code needs the plain one: (');
    expect(applyChanges(code, wrong.fix.changes)).toBe('toast("はい（1）");\n');
    expect(applyChanges('say（“Hi”）', syntaxOf('say（“Hi”）').fix.changes)).toBe('say("Hi")');
  });
  it('puts async where await needs it', () => {
    const code = "when.pressed('a', () => {\n  if (x) {\n    await notes.list();\n  }\n});";
    const wrong = syntaxOf(code);
    expect(wrong.text).toContain('“async”');
    expect(applyChanges(code, wrong.fix.changes)).toContain("when.pressed('a', async () => {");
    expect(applyChanges('function f() {\n  await g();\n}', syntaxOf('function f() {\n  await g();\n}').fix.changes)).toContain('async function f');
  });
});
