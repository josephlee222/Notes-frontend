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
    expect(said("when.pressed('a', () => {\n  data.a += 1;\n")).toBe('1:25 Missing } for { [{]');
    expect(said("when.pressed('a', () => {\n  toast('Hi';\n});")).toBe('2:13 Missing ) for ( on line 2 [;]');
    expect(said("when.pressed('a', () => {\n  if (x) {\n    y();\n});")).toBe('4:2 Missing } for { on line 1 [)]');
    expect(said('f();\n}')).toBe('2:1 Extra } [}]');
    expect(said('const list = [1, 2;')).toContain('Missing ] for [');
  });
  it('knows texts without an end', () => {
    expect(said("toast('Hello);\nnext();")).toBe("1:7 Missing closing ' ['Hello);]");
    expect(said('const a = `x\n')).toContain('Missing closing `');
    expect(said('/* so')).toContain('Missing closing */');
  });
  it('knows the usual slips', () => {
    expect(said('let a = 1;\nlet a = 2;')).toBe('2:5 “a” is already defined [a]');
    expect(said('const class = 1;')).toContain('“class” is a reserved word');
    expect(said('const a;')).toContain('“const” needs a value.');
    expect(said('f(a b)')).toBe('1:5 Missing comma, operator or bracket before “b” [b]');
    expect(said('if (a) { b(); } } else { c(); }')).toContain('Extra }');
    expect(said('b(); else { c(); }')).toContain('“else” without “if”');
    expect(said('const a = 1 + ;')).toBe('1:15 Unexpected token “;” [;]');
    expect(said('f(async () => {\n  await notes.\n});')).toBe('2:14 Missing name after “.” [.]');
    expect(said('return 1;')).toContain('“return” only works in a function');
    expect(said('if (1 = a) b();')).toContain('Use === to compare');
    expect(said('let 2a = 1;')).toBeTruthy();
    expect(said('function f() {\n  import a from "./b.js";\n}')).toContain('“import”');
  });
  it('puts wide signs right, all of the line', () => {
    const code = 'toast（"はい（1）"）；\n';
    const wrong = syntaxOf(code);
    expect(wrong.text).toBe('Unexpected character “（”, use (');
    expect(applyChanges(code, wrong.fix.changes)).toBe('toast("はい（1）");\n');
    expect(applyChanges('say（“Hi”）', syntaxOf('say（“Hi”）').fix.changes)).toBe('say("Hi")');
  });
  it('puts async where await needs it', () => {
    const code = "when.pressed('a', () => {\n  if (x) {\n    await notes.list();\n  }\n});";
    const wrong = syntaxOf(code);
    expect(wrong.text).toContain('async function');
    expect(applyChanges(code, wrong.fix.changes)).toContain("when.pressed('a', async () => {");
    expect(applyChanges('function f() {\n  await g();\n}', syntaxOf('function f() {\n  await g();\n}').fix.changes)).toContain('async function f');
  });
});
