// What the page works with: the texts, how far each language is, what the dictionary knows, and which texts show.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { progressOf, setWord, textsOf, wordOf } from '../model/words.js';

/** The texts of a project. They are looked for again only when something else than a translation changes: a key in the table must cost nothing. */
export function useTexts(project) {
  const { name, summary, places, screens, logic, files, data } = project;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => textsOf(project), [name, summary, places, screens, logic, files, data]);
}

/** { ja: { done, total, missing, wrong } }, where only the language that changed is counted anew; the same object while none did. */
export function useProgress(project, texts) {
  const [kept] = useState(() => new Map());
  const all = {};
  for (const language of project.languages) {
    const words = project.words[language];
    const before = kept.get(language);
    if (before?.texts === texts && before.words === words && before.from === project.language) all[language] = before.result;
    else kept.set(language, { texts, words, from: project.language, result: (all[language] = progressOf(project, language, texts)) });
  }
  const last = kept.get('all');
  const names = Object.keys(all);
  if (last && names.join() === Object.keys(last).join() && names.every((l) => all[l] === last[l])) return last;
  kept.set('all', all);
  return all;
}

let dictionary = null;
/** What the dictionary says to each text: { ja: Map }. It is fetched when the page is there. */
export function useSuggestions(texts, languages) {
  const [lookUp, setLookUp] = useState(() => dictionary);
  useEffect(() => {
    if (!dictionary) import('./dictionary.js').then((found) => setLookUp(() => (dictionary = found.lookUp))).catch(() => {});
  }, []);
  return useMemo(() => {
    const found = (language) => new Map(lookUp ? texts.map(({ text }) => [text, lookUp(text, language)]).filter(([, word]) => word) : []);
    return Object.fromEntries(languages.map((language) => [language, found(language)]));
  }, [lookUp, texts, languages]);
}
/** The ones that are missing and that the dictionary knows: [{ language, text, word }]. */
export const fillable = (suggestions, progress) => Object.entries(progress).flatMap(([language, { missing }]) => missing.filter((text) => suggestions[language]?.has(text)).map((text) => ({ language, text, word: suggestions[language].get(text) })));
/** All of them put in, as one step. */
export const fill = (project, all) => all.reduce((p, { language, text, word }) => setWord(p, language, text, word), project);

const plain = (text) => String(text ?? '').toLowerCase().normalize('NFKC');
/**
 * Which texts show, and in which order. filter: 'all', 'missing' or 'check' (what is in {…} isn't the same); languages: those that count for it. first: the missing ones come
 * first. What is missing is as it was when the filter was chosen: a text must not go away under the hands of who translates it. look() looks again.
 */
export function useShown({ project, texts, languages, filter, query, first = false }) {
  const [words, setWords] = useState(project.words);
  const look = useCallback((now) => setWords(now), []);
  const shown = useMemo(() => {
    const then = { language: project.language, words };
    const lacks = ({ text }) => languages.some((l) => !wordOf(then, l, text));
    const wrong = filter === 'check' ? new Set(languages.flatMap((l) => progressOf(then, l, texts).wrong)) : null;
    const wanted = plain(query).trim();
    const has = ({ text }) => plain(text).includes(wanted) || languages.some((l) => plain(wordOf(then, l, text)).includes(wanted));
    const found = texts.filter((one) => (filter === 'all' || (filter === 'missing' ? lacks(one) : wrong.has(one.text))) && (!wanted || has(one)));
    return first ? [...found.filter(lacks), ...found.filter((one) => !lacks(one))] : found;
  }, [words, texts, languages, filter, query, first, project.language]);
  return { shown, look };
}
