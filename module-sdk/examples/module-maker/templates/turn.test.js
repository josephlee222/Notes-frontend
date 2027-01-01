import { describe, expect, it } from 'vitest';
import { b, n, savedAs, stack, txt, under, words } from '../blocks/testing.js';
import { addData, addPlace, addScreen, newPart, newProject, putPart, setBar, setFile, setLogic, setPlace, setScreen } from '../model/project.js';
import { codeOf } from '../model/logic.js';
import { inCode, turnTo } from './turn.js';

const JA = { Books: '本棚', 'Your books': '読んだ本', 'Add a book': '本を追加', 'Small': '小', 'Large': '大', 'Well done!': 'よくできました！', '{n} of {goal}': '{goal}冊中{n}冊', '{n} books': '{n}冊', 'Hello {name}': '{name}さん、こんにちは', 'Which one?': 'どれにしますか？', 'Find a book': '本を検索', Beside: '横', Add: '追加', More: '詳細' };
const HANS = { Books: '书架', 'Add a book': '添加图书', '{n} books': '{n}本书', 'Well done!': '做得好！' };
function books() {
  let p = newProject({ name: 'Books', summary: 'Your books' });
  p = addData(p, 'goal', { kind: 'number', start: 8 }).project;
  p = addData(p, 'search', { kind: 'text', keep: 'open' }).project;
  p = putPart(p, newPart(p, 'card'), { screen: 'main' });
  p = putPart(p, newPart(p, 'button', { text: 'Add a book' }), { screen: 'main', inside: 'card' });
  p = putPart(p, newPart(p, 'choice', { options: ['Small', 'Large'] }), { screen: 'main', inside: 'card' });
  p = setScreen(p, 'main', { search: 'search', searchHint: 'Find a book' });
  p = setBar(p, 'main', [{ name: 'more', label: 'More' }]);
  p = addScreen(p, 'page', 'More').project;
  p = setPlace(addPlace(p, 'panel'), 'panel', { title: 'Beside' });
  const blocks = savedAs(under(b('when_pressed', { PART: 'button' }),
    b('say', { TEXT: words('Well done!') }),
    b('remember', { VAR: 'n', VALUE: n(3) }),
    b('say', { TEXT: b('text', { TEXT: '{n} of {goal}' }) }),
    b('say', { TEXT: b('several', { ONE: '{n} book', TEXT: '{n} books', N: n(3) }) }),
    b('note_new', { THEN: '', TITLE: txt('Add a book'), TEXT: words(''), LABEL: txt('Books') }),
    b('code', { CODE: "toast('Well done!')" })));
  p = setLogic(p, 'main', { blocks });
  p = setFile(p, 'more.js', "export const hello = (name) => t('Hello {name}', { name });\n");
  return { ...p, words: { ja: JA, 'zh-Hans': HANS, 'zh-Hant': {} } };
}

describe('a project in another of its languages', () => {
  const ja = turnTo(books(), 'ja');
  it('has its texts in it, and the others to translate into', () => {
    expect(ja).toMatchObject({ language: 'ja', languages: ['en', 'zh-Hans', 'zh-Hant'], name: '本棚', summary: '読んだ本', id: 'books' });
    expect(ja.screens.main).toMatchObject({ searchHint: '本を検索', search: 'search', bar: [{ name: 'more', label: '詳細' }] });
    expect(ja.screens.main.parts[0].parts.map((p) => p.props.text || p.props.options)).toEqual(['本を追加', ['小', '大']]);
    expect(ja.places.panel.title).toBe('横');
    expect(ja.screens.more.title).toBe('詳細');
    expect(ja.words.en).toMatchObject({ '本棚': 'Books', '本を追加': 'Add a book', '{goal}冊中{n}冊': '{n} of {goal}' });
    expect(ja.words['zh-Hans']).toMatchObject({ '本を追加': '添加图书', '{n}冊': '{n}本书' });
  });
  it('says the same in blocks and code', () => {
    const { code } = codeOf(ja, 'main');
    expect(code).toContain("toast('よくできました！');");
    expect(code).toContain("toast('{goal}冊中{n}冊', { n });");
    expect(code).toContain("tn(3, '{n}冊', '{n}冊')");
    expect(ja.files['more.js']).toBe("export const hello = (name) => t('{name}さん、こんにちは', { name });\n");
  });
  it('leaves names and texts that are the same everywhere', () => {
    expect(codeOf(ja, 'main').code).toContain("notes.create({ title: 'Add a book', tags: ['Books'] })");
    expect(ja.data).toEqual(books().data);
  });
  it('keeps what can be picked the same in the parts, the blocks and the data', () => {
    let p = books();
    const sizes = [{ id: 'a', size: 'Large', title: 'Books' }, { id: 'b', size: '' }];
    p = addData(p, 'shelves', { kind: 'records', start: sizes, fields: { size: { kind: 'text' }, title: { kind: 'text' } } }).project;
    p = addData(p, 'size', { kind: 'text', start: 'Small' }).project;
    p = setLogic(p, 'main', { blocks: savedAs(under(b('when_starts'), b('set_data', { DATA: 'size', VALUE: txt('Large') }))) });
    const turned = turnTo(p, 'ja');
    expect([turned.data.shelves.start, turned.data.size.start, turned.data.goal]).toEqual([[{ id: 'a', size: '大', title: 'Books' }, { id: 'b', size: '' }], '小', p.data.goal]);
    expect(codeOf(turned, 'main').code).toContain("data.size = '大';");
  });
  it('can still say one and several in English', () => {
    expect(ja.words.en['{n}冊']).toBe('{n} {plural(n, "book", "books")}');
  });
  it('is the same again when it is turned back', () => {
    const plain = books();
    plain.logic.main.blocks = savedAs(stack([b('when_starts'), b('say', { TEXT: words('Well done!') })]));
    const full = { ...plain, words: { ...plain.words, ja: JA, 'zh-Hans': HANS, 'zh-Hant': {} } };
    const back = turnTo(turnTo(full, 'ja'), 'en');
    expect(back).toMatchObject({ language: 'en', languages: full.languages, screens: full.screens, places: full.places, files: full.files, logic: full.logic, name: 'Books' });
    expect(back.words.ja).toMatchObject(Object.fromEntries(Object.entries(JA).filter(([text]) => !text.includes('{n} of'))));
  });
  it('stays as it is without that language', () => {
    const p = { ...books(), languages: ['zh-Hans'] };
    expect(turnTo(p, 'ja')).toBe(p);
    expect(turnTo(p, 'en')).toBe(p);
  });
  it('two texts that become one have the words of the first everywhere', () => {
    let p = newProject({ name: 'Seal', summary: 'Shut' });
    p = { ...p, words: { ja: { Seal: '閉じる', Shut: '閉じる' }, 'zh-Hans': { Seal: '关闭', Shut: '关上' }, 'zh-Hant': { Shut: '關上' } } };
    expect(turnTo(p, 'ja').words).toEqual({ en: { 閉じる: 'Seal' }, 'zh-Hans': { 閉じる: '关闭' }, 'zh-Hant': { 閉じる: '關上' } });
  });
});

describe('texts in code', () => {
  const turn = (code) => inCode(code, (text) => ({ Yes: 'はい', 'Sure?': "It's", '{n} cups': '{n}杯', S: '小' })[text] ?? text);
  it('are only those that people see', () => {
    expect(turn("const x = 'Yes'; // t('Yes')\nif (x === 'Yes') toast('Yes');")).toBe("const x = 'Yes'; // t('Yes')\nif (x === 'Yes') toast('はい');");
    expect(turn("await confirm('Sure?', { ok: 'Yes', value: 'Yes' })")).toBe("await confirm('It\\'s', { ok: 'はい', value: 'Yes' })");
    expect(turn("tn(f('Yes', [1, 2]), '{n} cup', '{n} cups')")).toBe("tn(f('Yes', [1, 2]), '{n}杯', '{n}杯')");
    expect(turn("choose('Sure?', ['S', \"Yes\"]); tell('Sure?', 'Yes'); list(['S'])")).toBe("choose('It\\'s', ['小', 'はい']); tell('It\\'s', 'はい'); list(['S'])");
    expect(turn("`${t('Yes')} 'Yes'`")).toBe("`${t('はい')} 'Yes'`");
  });
  it('are left alone where nothing is to be turned', () => {
    const code = "/* it's */ const a = /['\"]/.test(x) ? `a${{ b: '}' }.b}` : \"q\";\n";
    expect(inCode(code, (text) => text)).toBe(code);
  });
});
