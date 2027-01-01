// Translations by way of the clipboard: askFor() writes down what is missing, for an AI chat or for a person who knows the language, and takeBack() reads
// what comes of it. The request is in English whatever the app speaks: it is for everybody, and understood best.
import { kindOf, propsOf } from '../model/catalogue.js';
import { builtIn, holesOff, sameHoles, setWord, textsOf, wordOf } from '../model/words.js';
import { fixHoles, plainHoles } from './holes.js';
import { readAnswer } from './readAnswer.js';

/** What a language is called in a request. */
export const NAMES = { en: 'English', ja: 'Japanese', 'zh-Hans': 'Simplified Chinese', 'zh-Hant': 'Traditional Chinese' };
/** How texts are in each. */
export const STYLE = {
  en: 'English: plain and friendly, sentence case ("Add a glass"), no full stop after labels and buttons.',
  ja: 'Japanese: sentences in です・ます, buttons and titles as short nouns or verbs (保存, 追加). Never あなた. No space between Japanese and Latin letters or digits.',
  'zh-Hans': 'Simplified Chinese: mainland wording, 你 and not 您, a space between Chinese and Latin letters or digits, full-width punctuation.',
  'zh-Hant': 'Traditional Chinese: wording of Taiwan (儲存, 檔案, 設定), not converted from Simplified, 你 and not 您, a space between Chinese and Latin letters or digits, full-width punctuation.',
};
const PLACES = { name: 'the name of the app', summary: 'what the app does, in a few words', place: 'its name in the menus of Notes', screen: 'title of a screen', bar: 'button at the top', blocks: 'message', code: 'message' };
/** Where a text stands, for who has to translate it without seeing it: 'button', 'text field, hint'. */
function placeOf({ kind, type, key }) {
  if (kind !== 'part') return PLACES[kind];
  const prop = propsOf(type).find((p) => p.key === key)?.name;
  return [kindOf(type).name, prop !== 'Text' && prop].filter(Boolean).join(', ').toLowerCase();
}
const REFERENCE = 24; // translations that are there already, so that a thing keeps its name

/** What is asked for: { ja: ['Add a glass', …] }. all: also what is translated already. */
export function asked(project, languages = project.languages, { all = false, texts = textsOf(project) } = {}) {
  const wanted = languages.map((language) => [language, texts.filter(({ text }) => all || !wordOf(project, language, text)).map(({ text }) => text)]);
  return Object.fromEntries(wanted.filter(([, list]) => list.length));
}

/** The text for the clipboard, or '' when nothing is missing. */
export function askFor(project, languages = project.languages, { all = false } = {}) {
  const texts = textsOf(project);
  const wanted = asked(project, languages, { all, texts });
  const used = Object.keys(wanted);
  if (!used.length) return '';
  const inAny = new Set(Object.values(wanted).flat());
  const told = texts.filter(({ text }) => inAny.has(text));
  const line = (text) => text.replace(/\s+/g, ' ').trim();
  const known = used.flatMap((language) => {
    const have = texts.filter(({ text }) => !wanted[language].includes(text) && text.length <= 40 && project.words[language]?.[text] && sameHoles(text, project.words[language][text])).slice(0, REFERENCE);
    return have.length ? [`- ${NAMES[language]}: ${have.map(({ text }) => `${JSON.stringify(text)} is ${JSON.stringify(project.words[language][text])}`).join(', ')}`] : [];
  });
  const answer = Object.fromEntries(used.map((language) => [language, Object.fromEntries(wanted[language].map((text) => [text, (all && wordOf(project, language, text)) || '']))]));
  return [
    `Translate the texts of a small app from ${NAMES[project.language]} into ${used.map((l) => NAMES[l]).join(', ')}.`,
    '',
    `The app is called "${line(project.name)}"${project.summary ? `: ${line(project.summary)}` : ''}. It is a module of Notes, an app for notes. Its texts are on buttons, in headings and in messages, so keep them as short as they are.`,
    '',
    'Rules:',
    '- Fill in the JSON at the end, and answer with nothing but that JSON. Leave the keys as they are.',
    '- What stands in {…} is filled in by the app. Keep it exactly as it is, and put it where it belongs in the sentence.',
    ...(told.some(({ text }) => /\{[^{}]*["'][^{}]*\}/.test(text)) ? ['- {plural(n, "glass", "glasses")} picks a word by a number. Leave it out where the language has one word for both, or translate the words in it.'] : []),
    '- Translate what is meant, not word by word. The same thing has the same name everywhere.',
    ...(all ? ['- Where there is a translation already, keep it if it is good and make it better if not.'] : []),
    ...used.filter((l) => STYLE[l]).map((l) => `- ${STYLE[l]}`),
    ...(known.length ? ['', 'Names that are translated already:', ...known] : []),
    '',
    'Where each text is:',
    ...told.map(({ text, one, where }) => `- ${JSON.stringify(text)}: ${[...new Set(where.map(placeOf))].slice(0, 3).join('; ')}${one ? `, for every number (for 1 it is ${JSON.stringify(one)})` : ''}`),
    '',
    '```json',
    JSON.stringify(answer, null, 2),
    '```',
    '',
  ].join('\n');
}

// What a text is found by when it comes back a little different: other quotes, other spaces, other capitals.
const loose = (text) => plainHoles('', text).normalize('NFKC').replace(/[‘’`´]/g, "'").replace(/[“”„«»]/g, '"').replace(/…/g, '...').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * What comes of an answer: { project, taken, changes, problems }. project: with the new words in it; taken: how many there are; changes: [{ language, text, word, before }];
 * problems: [{ language, text, word?, why, taken? }] with why: 'nothing' (no translations found at all), 'language' (not one of the module), 'unknown' (not a text
 * of the module), 'empty', 'holes' (it is taken, but what is in {…} isn't the same; see holesOff).
 */
export function takeBack(project, answer) {
  const texts = textsOf(project).map(({ text }) => text);
  const exact = new Set(texts);
  const byLoose = new Map(texts.map((text) => [loose(text), text]));
  const problems = [];
  const changes = [];
  const entries = readAnswer(answer, project.languages.length === 1 ? project.languages[0] : null);
  if (!entries.length && String(answer ?? '').trim()) problems.push({ language: null, text: '', why: 'nothing' });
  const lost = new Set();
  let now = project;
  for (const { language, text: key, word: given } of entries) {
    if (!project.languages.includes(language)) {
      if (!lost.has(language)) problems.push({ language, text: '', why: 'language' });
      lost.add(language);
      continue;
    }
    const text = exact.has(key) ? key : byLoose.get(loose(key));
    const word = typeof given === 'string' ? given.trim() : '';
    if (!text) problems.push({ language, text: key, why: 'unknown' });
    else if (!word) {
      if (!wordOf(project, language, text)) problems.push({ language, text, why: 'empty' });
    } else {
      // (Brackets of another keyboard and a name that was misspelt or translated are put right; what is missing is for people to see.)
      const plain = plainHoles(text, word);
      const { missing, more } = holesOff(text, plain);
      const right = more.length === 1 && missing.length === 1 ? fixHoles(text, plain) : plain;
      const before = project.words[language]?.[text] || '';
      if (right === before || (!before && right === (project.language === 'en' ? builtIn(language, text) : undefined))) continue;
      now = setWord(now, language, text, right);
      const at = changes.findIndex((c) => c.language === language && c.text === text);
      if (at >= 0) changes.splice(at, 1);
      changes.push({ language, text, word: right, before });
      if (!sameHoles(text, right)) problems.push({ language, text, word: right, why: 'holes', taken: true });
    }
  }
  return { project: now, taken: changes.length, changes, problems };
}
