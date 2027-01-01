import { describe, expect, it } from 'vitest';
import { addScreen, newPart, newProject, putPart, setLogic } from '../model/project.js';
import { asked, askFor, takeBack } from './exchange.js';
import { lineWith, placeOfUse } from './places.js';
import { languageIn, readAnswer } from './readAnswer.js';

function water() {
  let p = newProject({ name: 'Water tracker', summary: 'Count glasses' });
  p = putPart(p, newPart(p, 'text', { text: '{count} of {goal} glasses' }), { screen: 'main' });
  p = putPart(p, newPart(p, 'button', { text: 'Add a glass' }), { screen: 'main' });
  p = putPart(p, newPart(p, 'text', { text: "Don't stop" }), { screen: 'main' });
  return { ...p, words: { ja: { 'Add a glass': '1杯追加', 'Water tracker': '水分' } } };
}
const words = (p, answer) => takeBack(p, answer).project.words;

describe('asking for translations', () => {
  it('asks for what is missing', () => {
    expect(asked(water()).ja).toEqual(['Count glasses', '{count} of {goal} glasses', "Don't stop"]);
    const text = askFor(water(), ['ja']);
    expect(text).toContain('from English into Japanese');
    expect(text).toContain('"Water tracker": Count glasses');
    expect(text).toContain('"Add a glass" is "1杯追加"');
    expect(text).toContain('- "{count} of {goal} glasses": text');
    expect(text).toContain('- "Count glasses": what the app does');
    expect(text).not.toContain('Chinese');
    expect(JSON.parse(/```json\n([\s\S]*)```/.exec(text)[1])).toEqual({ ja: { 'Count glasses': '', '{count} of {goal} glasses': '', "Don't stop": '' } });
  });
  it('has nothing to ask when all is there', () => {
    const p = water();
    const done = { ...p, words: { ja: Object.fromEntries(['Water tracker', 'Count glasses', '{count} of {goal} glasses', 'Add a glass', "Don't stop"].map((text) => [text, text])) } };
    expect(askFor(done, ['ja'])).toBe('');
    expect(JSON.parse(/```json\n([\s\S]*)```/.exec(askFor(done, ['ja'], { all: true }))[1]).ja['Add a glass']).toBe('Add a glass');
  });
  it('tells how plurals go', () => {
    const p = setLogic(water(), 'main', { use: 'code', text: "toast(tn(n, '{n} cup', '{n} cups'))" });
    expect(askFor(p, ['ja'])).toContain('"{n} cups": message, for every number (for 1 it is "{n} cup")');
  });
});

describe('taking an answer', () => {
  it('reads what was asked for', () => {
    const { taken, problems, project, changes } = takeBack(water(), '{ "ja": { "Count glasses": "杯を数える", "{count} of {goal} glasses": "{goal}杯中{count}杯" } }');
    expect({ taken, problems }).toEqual({ taken: 2, problems: [] });
    expect(project.words.ja).toEqual({ 'Add a glass': '1杯追加', 'Water tracker': '水分', 'Count glasses': '杯を数える', '{count} of {goal} glasses': '{goal}杯中{count}杯' });
    expect(changes[0]).toEqual({ language: 'ja', text: 'Count glasses', word: '杯を数える', before: '' });
  });
  it('comes back from the whole round', () => {
    const answer = askFor(water(), ['ja']).replace('"Count glasses": ""', '"Count glasses": "杯"');
    const { taken, problems } = takeBack(water(), answer);
    expect(taken).toBe(1);
    expect(problems.map((p) => p.why)).toEqual(['empty', 'empty']);
  });
  it('finds it in words and fences, in several pieces', () => {
    const answer = 'Sure! Here {count} stays:\n```json\n{ "ja": { "Count glasses": "杯", }, }\n```\nand\n```\n{ "zh-TW": { "Count glasses": "杯數" } }\n```\nAnything else?';
    expect(words(water(), answer)).toMatchObject({ ja: { 'Count glasses': '杯' }, 'zh-Hant': { 'Count glasses': '杯數' } });
  });
  it('reads curly quotes, and quotes inside a text', () => {
    expect(words(water(), '{ “ja”: { “Count glasses”: “杯を「数える」”, “Don’t stop”: “止まらない” } }').ja).toMatchObject({ 'Count glasses': '杯を「数える」', "Don't stop": '止まらない' });
    expect(words(water(), '{ "zh-Hans": { "Count glasses": "数"杯子"，好", "Don\'t stop": "别停" } }')['zh-Hans']).toEqual({ 'Count glasses': '数"杯子"，好', "Don't stop": '别停' });
    expect(words(water(), '{ "zh-Hans": { "Count glasses": "数“杯子”", } }')['zh-Hans']).toEqual({ 'Count glasses': '数“杯子”' });
  });
  it('reads what is cut off, and commas that are missing', () => {
    expect(words(water(), '```json\n{\n "ja": {\n "Count glasses": "杯"\n "Don\'t stop": "止まらない",\n "{count} of {goal} gla')).toMatchObject({ ja: { 'Count glasses': '杯', "Don't stop": '止まらない' } });
    expect(words(water(), '{ "ja": { "Count glasses": "杯", "Don\'t stop": "止ま').ja).not.toHaveProperty(["Don't stop"]);
  });
  it('tells what is wrong', () => {
    const { taken, problems } = takeBack(water(), JSON.stringify({ ja: { 'Count glasses': '', Nope: 'x', '{count} of {goal} glasses': '{goal}杯' }, fr: { 'Count glasses': 'x' } }));
    expect(taken).toBe(1);
    expect(problems).toEqual([
      { language: 'ja', text: 'Count glasses', why: 'empty' },
      { language: 'ja', text: 'Nope', why: 'unknown' },
      { language: 'ja', text: '{count} of {goal} glasses', word: '{goal}杯', why: 'holes', taken: true },
      { language: 'fr', text: '', why: 'language' },
    ]);
    expect(takeBack(water(), 'hello').problems).toEqual([{ language: null, text: '', why: 'nothing' }]);
    expect(takeBack(water(), ' ')).toMatchObject({ taken: 0, problems: [] });
  });
  it('puts right what it can, and takes what is new only', () => {
    expect(words(water(), { toString: () => '{"ja":{"{count} of {goal} glasses":"｛goal｝杯中{数}杯"}}' }).ja['{count} of {goal} glasses']).toBe('{goal}杯中{count}杯');
    const same = takeBack(water(), '{"ja":{"Add a glass":"1杯追加"}}');
    expect(same.taken).toBe(0);
    expect(same.project.words.ja).toEqual(water().words.ja);
  });
  it('knows the languages by other names', () => {
    expect(['zh-CN', 'zh_TW', 'zh', 'Japanese', '日本語', 'ja-JP', 'Traditional Chinese', 'Chinese (Simplified)', 'en-GB', 'translations', 'Add a glass'].map(languageIn)).toEqual(['zh-Hans', 'zh-Hant', 'zh-Hans', 'ja', 'ja', 'ja', 'zh-Hant', 'zh-Hans', 'en', null, null]);
    expect(readAnswer('{"translations":{"ja":{"A":"b"}}}')).toEqual([{ language: 'ja', text: 'A', word: 'b' }]);
    expect(readAnswer('{"A":{"ja":"b","zh-Hans":"c"}}')).toEqual([{ language: 'ja', text: 'A', word: 'b' }, { language: 'zh-Hans', text: 'A', word: 'c' }]);
    expect(readAnswer('{"A":"b"}', 'ja')).toEqual([{ language: 'ja', text: 'A', word: 'b' }]);
  });
});

describe('where a text is', () => {
  it('can be shown', () => {
    let p = setLogic(water(), 'main', { use: 'code', text: "import x;\n\ntoast('It\\'s done');\n" });
    expect(lineWith(p.logic.main.text, "It's done")).toBe(3);
    expect(placeOfUse(p, { kind: 'code', name: 'main' }, "It's done")).toMatchObject({ tab: 'logic', screen: 'main', logic: null, reveal: { line: 3 } });
    expect(placeOfUse(p, { kind: 'part', name: 'button', screen: 'main' })).toEqual({ tab: 'layout', screen: 'main', part: 'button' });
    ({ project: p } = addScreen(p, 'page', 'More'));
    p = setLogic(p, 'more', { use: 'blocks', blocks: { blocks: { blocks: [{ type: 'a', id: 'x', inputs: { DO: { block: { type: 'say', id: 'y', fields: { TEXT: 'Hi' } } } } }] } } });
    expect(placeOfUse(p, { kind: 'blocks', name: 'more' }, 'Hi').reveal).toEqual({ block: 'y' });
  });
});
