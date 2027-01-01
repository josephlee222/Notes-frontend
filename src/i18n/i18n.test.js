// Every text in the app is wrapped for translation and has one in each language. When this fails, run
// `npm run i18n` for the whole list and `npm run i18n -- --write` to add new texts to the language files.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkLanguage, collect, languageFiles, rawTexts } from '../../scripts/i18n.mjs';
import { LANGUAGES, matchLanguage, pickLanguage, tagFor } from './languages';

const { keys, problems } = collect();

describe('texts in the code', () => {
  it('are written so they can be found and translated', () => expect(problems).toEqual([]));
  it('are all wrapped in t(), tn(), tx() or msg()', () => expect(rawTexts().map((r) => `${r.file}:${r.line} ${r.text}`)).toEqual([]));
});

describe('language files', () => {
  it('one for every language but English', () => {
    expect(languageFiles().sort()).toEqual(LANGUAGES.filter((l) => l.load).map((l) => l.id).sort());
  });
  for (const id of languageFiles()) {
    it(`${id} has every text, no old ones, and the same {names} and <tags>`, () => {
      expect(checkLanguage(id, keys)).toEqual({ missing: [], unused: [], marks: [] });
    });
    it(`${id} has no text twice`, () => {
      const said = readFileSync(new URL(`./locales/${id}.json`, import.meta.url), 'utf8').match(/^ {2}".*?":/gm);
      expect(said.filter((k, i) => said.indexOf(k) < i)).toEqual([]);
    });
  }
});

describe('choosing a language', () => {
  it('matches browser languages by language and script', () => {
    expect(['ja', 'ja-JP', 'zh', 'zh-CN', 'zh-SG', 'zh-Hans-HK', 'zh-TW', 'zh-HK', 'zh-Hant', 'en-GB', 'fr', '', 'x y'].map(matchLanguage)).toEqual([
      'ja', 'ja', 'zh-Hans', 'zh-Hans', 'zh-Hans', 'zh-Hans', 'zh-Hant', 'zh-Hant', 'zh-Hant', 'en', null, null, null,
    ]);
  });
  it('takes the first one the app speaks, else English', () => {
    expect(pickLanguage(['fr-FR', 'zh-TW', 'en'])).toBe('zh-Hant');
    expect(pickLanguage(['en-SG', 'zh-CN'])).toBe('en');
    expect(pickLanguage(['fr'])).toBe('en');
    expect(pickLanguage(undefined)).toBe('en');
  });
  it('finds the translation that serves a language best', () => {
    expect(tagFor(['zh', 'zh-TW', 'zh-Hant'], 'zh-Hant')).toBe('zh-Hant');
    expect(tagFor(['zh', 'zh-HK'], 'zh-Hant')).toBe('zh-HK');
    expect(tagFor(['zh-Hans', 'zh'], 'zh-Hant')).toBe('zh');
    expect(tagFor(['zh-Hans', 'de', 'x y'], 'zh-Hant')).toBe(undefined);
    expect(tagFor(['ja-JP', 'en-GB'], 'en')).toBe('en-GB');
  });
});

describe('t() and friends', () => {
  // A fresh copy of the module with these texts as Japanese (null: English).
  async function load(texts) {
    vi.resetModules();
    const store = { 'notes.lang': texts ? 'ja' : 'en' };
    vi.stubGlobal('localStorage', { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v), removeItem: (k) => delete store[k] });
    vi.stubGlobal('document', { documentElement: {} });
    vi.doMock('./locales/ja.json', () => ({ default: texts }));
    const i18n = await import('./index');
    await i18n.startLanguage();
    return i18n;
  }
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.doUnmock('./locales/ja.json');
  });

  it('gives the English text in English, with values and counts', async () => {
    const { t, tn, serverText } = await load(null);
    expect(t('Dim symbols like ## and |')).toBe('Dim symbols like ## and |');
    expect(t('Open', { ctx: 'status' })).toBe('Open');
    expect(t('Shared by {name}', { name: 'Ana $&' })).toBe('Shared by Ana $&');
    expect([0, 1, 2].map((n) => tn(n, '{n} note', '{n} notes'))).toEqual(['0 notes', '1 note', '2 notes']);
    expect(serverText('Note not found')).toBe('Note not found');
  });

  it('takes a text from the translations it brings, else as it is', async () => {
    const from = { name: 'Board', name_localized: { ja: 'ボード', zh: '' }, title: 'Chart' };
    const own = ({ localized }) => [localized(from, 'name'), localized(from, 'title'), localized(from, 'title', 'Other'), localized(from, 'none')];
    expect(own(await load({}))).toEqual(['ボード', 'Chart', 'Other', undefined]);
    expect(own(await load(null))).toEqual(['Board', 'Chart', 'Other', undefined]);
  });

  it('joins lists, brackets and sentences the way the language does', async () => {
    const all = ({ listOf, commas, aside, sentences }) => [listOf(['A', 'B', 'C']), commas(['A', 'B']), commas([]), aside('A', 2), sentences('A.', false, 'B.')];
    expect(all(await load(null))).toEqual(['A, B and C', 'A, B', '', 'A (2)', 'A. B.']);
    const ja = await load({ '{a}, {b}': '{a}、{b}', '{text} ({more})': '{text}（{more}）' });
    expect(all(ja)).toEqual(['A、B、C', 'A、B', '', 'A（2）', 'A. B.']);
    expect(ja.sentences('はい。', 'いいえ。')).toBe('はい。いいえ。');
    expect(ja.sentences(false, null)).toBe('');
  });

  it('writes dates and numbers for the app\'s language, the way the person\'s own locale does where it can', async () => {
    const own = new Intl.DateTimeFormat().resolvedOptions().locale; // of the machine running the tests: en-*
    const at = async (texts, languages) => {
      const i18n = await load(texts);
      vi.stubGlobal('navigator', { languages, language: languages[0] });
      return i18n.locale();
    };
    expect(await at(null, ['ja'])).toBe(own);
    // A browser in English that asks for Japanese pages: Japanese dates in the Japanese app.
    expect(await at({}, ['ja-JP', 'en'])).toBe('ja-JP');
    expect(await at({}, ['en-US'])).toBe('ja');
  });

  it('translates, by context, count and server message, and falls back to English', async () => {
    const { t, tn, serverText, language } = await load({
      Open: '開く', 'Open||status': '未完了', '{n} notes': '{n} 件のノート', '{n} days': { one: '1日', other: '{n}日間' },
      'Too long: at most {n} characters||server': '長すぎます（{n}文字まで）', '{name} needs {other}||server': '「{name}」には「{other}」が必要です', Templates: 'テンプレート', 'Not found||server': '見つかりません', Empty: '',
    });
    expect(language()).toBe('ja');
    expect([t('Open'), t('Open', { ctx: 'status' })]).toEqual(['開く', '未完了']);
    expect(t('New||button')).toBe('New');
    expect(t('Empty')).toBe('Empty');
    expect([1, 5].map((n) => tn(n, '{n} note', '{n} notes'))).toEqual(['1 件のノート', '5 件のノート']);
    expect(tn(1, '{n} day', '{n} days')).toBe('{n}日間'.replace('{n}', '1')); // Japanese has one form
    expect(serverText('Not found')).toBe('見つかりません');
    expect(serverText('Too long: at most 2,000 characters')).toBe('長すぎます（2,000文字まで）');
    expect(serverText('Something new')).toBe('Something new');
    // A feature's name in it is a text of the app too; the name of a module somebody made isn't.
    expect(serverText('Kanban needs Templates')).toBe('「Kanban」には「テンプレート」が必要です');
  });

  it('puts elements into text', async () => {
    const { tx, txn } = await load({ '<b>{name}</b> shared {what}': '{what}を<b>{name}</b>が共有しました' });
    const flat = (n) => (n == null ? '' : typeof n === 'string' ? n : Array.isArray(n) ? n.map(flat).join('') : n.type === 'b' ? `[${flat(n.children)}]` : flat(n.props.children));
    const b = (children) => ({ type: 'b', children });
    expect(flat(tx('<b>{name}</b> shared {what}', { b, name: 'Ana', what: 'A' }))).toBe('Aを[Ana]が共有しました');
    expect(flat(txn(2, '<b>{n}</b> note', '<b>{n}</b> notes', { b }))).toBe('[2] notes');
  });
});
