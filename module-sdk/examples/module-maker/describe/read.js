// A project out of the files of an answer. Whatever is clear is put right without a word; what has to be left out, or is called differently now, is told: the maker itself (model/tidy.js)
// drops what it doesn't know in silence.
import { t } from '../../../kit/texts.js';
import { usesOf } from '../data/uses.js';
import { LANGUAGES } from '../model/names.js';
import { allParts, newProject, removePlace, removeScreen, setFile, setLogic, tidy } from '../model/project.js';
import { sameHoles, setWord, wordOf } from '../model/words.js';
import { languageName } from '../problems/titles.js';
import { takeBack } from '../words/exchange.js';
import { jsonOf } from '../words/loosely.js';
import { readAnswer } from '../words/readAnswer.js';
import { aboutFrom } from './about.js';
import { atScreens } from './atScreens.js';
import { codeFrom, withImports } from './code.js';
import { dataFrom } from './data.js';
import { filesOf } from './files.js';
import { HEAD, isCode, isScreen, nameOf, SHARED, WORDS } from './format.js';
import { iconFinder } from './icons.js';
import { withGoodNames } from './names.js';
import { placesFrom, placesNamed, withCopies } from './places.js';
import { screenFrom } from './screen.js';
import { shared } from './share.js';
import { withoutStrays } from './strays.js';
import { isAboutWords, isOnlyWords } from './translating.js';

export { filesIn } from './filesIn.js';

/** What a screen has that a file of it says. */
const SCREEN = ['title', 'parts', 'bar', 'search', 'searchHint', 'wide'];
/** Files that every package has itself. */
const isOurs = (file) => /^(?:kit|project|index|page|panel|block|action|maker)\.(?:js|css)$/i.test(file);
const without = (object, key) => Object.fromEntries(Object.entries(object).filter(([one]) => one !== key));

/** The translations of an answer. What they are of is looked up in the texts that are there, so a comma more or less does no harm. base: the project that it changes; stay(language): whether
 *  those stay that are there and right. */
function withWords(project, answer, { base, stay, say }) {
  const came = readAnswer(answer).map(({ language }) => language).filter((one) => LANGUAGES.includes(one) && one !== project.language);
  const { project: now, changes, problems } = takeBack({ ...project, languages: [...new Set([...project.languages, ...came])] }, answer);
  const stays = ({ language, text }) => {
    const word = base && stay(language) && wordOf(base, language, text);
    return !!word && sameHoles(text, word);
  };
  for (const one of problems) if (one.why === 'holes' && !stays(one)) say(one.text, t('{…} differs in a translation ({language})', { language: languageName(one.language) }));
  return changes.filter(stays).reduce((all, { language, text, before }) => setWord(all, language, text, before), now);
}
/** Without a file that is to go. The last screen of a place takes the place with it, and the last one of all stays. */
function withoutFile(project, file) {
  const name = nameOf(file);
  if (isScreen(file) && project.screens[name]) {
    const id = Object.keys(project.places).find((one) => project.places[one].screens.includes(name));
    return project.places[id].screens.length > 1 ? removeScreen(project, name) : removePlace(project, id);
  }
  return isCode(file) && project.logic[name] ? { ...project, logic: without(project.logic, name) } : setFile(project, file, null);
}
/** Data that the answer forgot, and that is used all the same, stays. */
function withUsed(project, before) {
  const lost = Object.keys(before).filter((name) => !project.data[name] && usesOf(project, name).length);
  return lost.length ? { ...project, data: { ...project.data, ...Object.fromEntries(lost.map((name) => [name, before[name]])) } } : project;
}

/**
 * { project, notes: [{ file, where, text, level }], called }. level: 'warning', or 'hint' for what only differs a little from what was meant; called: what the answer calls things that
 * have another name now: { screens: { panelScreen: 'panel' }, parts: { goPart: 'go' } }.
 *   given       the files, as filesIn gives them
 *   base        the project that they change: what they don't say anything about stays as it is, and the same object
 *   gone        files that are to be deleted
 *   icons       makeIcons() of ui/icons/find.js
 *   languages   those that were asked for, the one that it is written in first
 *   places      where it was to show, for an answer that doesn't say
 *   wish        what was asked for
 * What the screens do is code then, where it isn't the same as before. (blocks.js makes blocks of it.)
 */
export function projectFrom(given, { base = null, gone = [], icons = [], languages = null, places: asked = ['page'], wish = '' } = {}) {
  const notes = [];
  const say = (file, where, text, level = 'warning') => notes.push({ file, where, text, level });
  const sayIn = (file) => (...what) => say(file, ...what);
  const json = (file, text) => {
    const { value, whole } = jsonOf(text);
    if (!whole) say(file, '', t('This file is cut off'));
    return value;
  };
  // (Those that came back as they were sent say nothing.)
  const before = base ? filesOf(base) : {};
  const changed = Object.fromEntries(Object.entries(given).filter(([file, text]) => before[file] !== text.trim()));
  const head = changed[HEAD] ? json(HEAD, changed[HEAD]) : {};
  const { files, places } = withCopies(changed, placesNamed(head.places, sayIn(HEAD)));
  const icon = iconFinder(icons);

  let now = { ...(base || { ...newProject(), id: '' }), ...aboutFrom(head, { base, languages, icon, say: sayIn(HEAD) }) };
  if (head.data) now.data = dataFrom(head.data, { was: base?.data, say: sayIn(HEAD) });

  const own = new Map(base ? Object.values(base.screens).flatMap(({ parts, bar }) => [...allParts(parts), ...bar]).map((part) => [part.name, part]) : []);
  const fresh = Object.keys(files).filter(isScreen).map(nameOf).sort((a, b) => !!base?.screens[b] - !!base?.screens[a]);
  const screens = Object.fromEntries(
    fresh.map((name) => {
      const rest = Object.entries(base?.screens[name] || {}).filter(([key]) => !SCREEN.includes(key)); // (of a newer maker)
      return [name, { ...Object.fromEntries(rest), ...screenFrom(json(`${name}.json`, files[`${name}.json`]), { icon, before: own, say: sayIn(`${name}.json`) }) }];
    }),
  );
  now.screens = { ...(base && base.screens), ...screens };
  now.places = placesFrom(places, { screens: Object.keys(now.screens), was: base?.places, asked });

  const all = atScreens(withoutStrays(files, { project: now, before, say }), { screens: Object.keys(now.screens), before });
  for (const [file, text] of Object.entries(all)) {
    const name = nameOf(file);
    if (/\.json$/i.test(file)) continue;
    if (file === SHARED || now.screens[name]) now = setLogic(now, name, { use: 'code', text: codeFrom(text) });
    else if (isOurs(file)) say(file, '', t('Left out: the module makes this file itself'));
    else {
      if (/\bwhen\.\w+\(/.test(text)) say(file, '', t('There is no screen called “{name}”', { name }));
      now = setFile(now, file, isCode(file) ? codeFrom(text) : `${text.trim()}\n`);
    }
  }
  if (files[WORDS]) now = withWords(now, files[WORDS], { base, stay: (language) => !isAboutWords(wish, language) && !isOnlyWords(Object.keys(given)), say: sayIn(WORDS) });

  const { project: named, names, parts } = withGoodNames(now, { fresh, say });
  now = withImports(named, Object.keys(all).filter(isCode).map((file) => (named.files[file] == null ? (names.get(nameOf(file)) ?? nameOf(file)) : file)));
  now = gone.reduce(withoutFile, now);
  const project = tidy(base ? withUsed(now, base.data) : now);
  return { project: base ? shared(project, base) : project, notes, called: { screens: Object.fromEntries([...names].filter(([from, to]) => from !== to).map(([from, to]) => [to, from])), parts } };
}
