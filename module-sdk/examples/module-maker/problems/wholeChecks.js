// What to look at in the module as a whole: its name and icon, the screens and how people get there, its data, files and translations.
import { t, tn } from 'notes-kit';
import { withoutData } from '../data/saveData.js';
import { usesOf } from '../data/uses.js';
import { PLACES } from '../model/catalogue.js';
import { codeOf, hasLogic } from '../model/logic.js';
import { allParts, RESERVED, setData, setFields } from '../model/project.js';
import { progressOf, textsOf } from '../model/words.js';
import { PICTURES_MOST } from '../state/store.js';
import { atDetails, atLogic, atPart, languageName, screenName } from './titles.js';

const details = (id, level, text, section, field, fix) => ({ id, level, text, where: t('Details'), icon: section, at: atDetails(section, field), ...(fix && { fix }) });

export function aboutProblems(project) {
  const found = [];
  if (/^My module\b/.test(project.name)) found.push(details('own name', 'hint', t('Give the module a name of its own'), 'about', 'name'));
  if (!project.icon) found.push(details('icon', 'hint', t('Choose an icon, so that people find it in the menu'), 'about', 'icon'));
  if (!project.summary) found.push(details('summary', 'hint', t('Say in a few words what the module does'), 'about', 'summary'));
  const size = Object.values(project.pictures).reduce((n, url) => n + url.length, 0);
  if (size > PICTURES_MOST) found.push(details('pictures', 'warning', t('The pictures are too big together. This may be too much to keep.'), 'files'));
  return found;
}

export function screenProblems(project, facts) {
  const found = [];
  const say = (screen, id, level, text, at = atPart(screen, null)) => found.push({ id: `${id} ${screen}`, level, text, where: screenName(project, screen), icon: 'screen', at });
  for (const { id } of PLACES) {
    const place = project.places[id];
    if (!place) continue;
    // Those that one can get to, one from the other.
    const seen = new Set([place.screens[0]]);
    for (const name of seen) for (const part of [...allParts(project.screens[name].parts), ...project.screens[name].bar]) if (place.screens.includes(part.props?.opens ?? part.opens)) seen.add(part.props?.opens ?? part.opens);
    for (const name of place.screens) {
      const { parts } = project.screens[name];
      const isFirst = name === place.screens[0];
      if (!isFirst && !seen.has(name) && !facts.goes(name)) say(name, 'lost', 'warning', t('Nobody can get to this screen: nothing opens it'));
      if (parts.length) continue;
      // (An entry in the menu of a note may do its work without showing anything.)
      if (id === 'action' && isFirst) {
        if (!hasLogic(project, name)) say(name, 'empty', 'warning', t('This does nothing yet: it shows nothing, and there are no blocks or code for it'));
      } else say(name, 'empty', 'warning', t('This screen is empty'));
    }
  }
  return found;
}

export function dataProblems(project) {
  const found = [];
  for (const [name, field] of Object.entries(project.data)) {
    const at = { tab: 'details', reveal: { section: 'data', data: name } };
    const say = (id, level, text, fix) => found.push({ id: `${id} ${name}`, level, text, where: t('Data'), icon: 'data', at, fix });
    if (field.keep === 'block' && !project.places.block) say('block', 'warning', t("“{name}” is kept in the note, but the module has no block for notes. So it isn't kept at all.", { name }), { label: t('Keep it for each person'), run: (p) => setData(p, name, { keep: 'person' }) });
    if (field.kind === 'records' && !Object.keys(field.fields || {}).length) say('fields', 'warning', t('The things in “{name}” have no fields yet', { name }));
    if (!usesOf(project, name).length) say('unused', 'hint', t("“{name}” isn't used anywhere", { name }), { label: t('Delete'), run: (p) => withoutData(p, name) });
  }
  return found;
}

/** The names that files of the person's can't have: every package has these already. */
export const isTakenFile = (project, file) => /^(?:kit\.(?:js|css)|module\.json|maker\.json|icon\.svg)$/.test(file) || [...RESERVED, ...Object.keys(project.screens)].some((name) => `${name}.js` === file);

export function fileProblems(project, facts) {
  const found = [];
  for (const file of Object.keys(project.files)) {
    const say = (id, level, text, fix) => found.push({ id: `${id} ${file}`, level, text, where: file, icon: 'code', at: atLogic(project, file), fix });
    if (isTakenFile(project, file)) say('taken', 'error', t('The module makes a file called {file} itself. Give this one another name.', { file }));
    else if (file.endsWith('.js') && !facts.files.has(file)) say('alone', 'hint', t("No other code imports {file}, so it never runs", { file }));
  }
  for (const site of project.network) {
    const used = facts.hosts.has(site.toLowerCase()) || Object.values(project.screens).some(({ parts }) => allParts(parts).some((p) => p.type === 'picture' && (String(p.props.from).toLowerCase().startsWith(site) || /^\{/.test(p.props.from || ''))));
    if (!used) found.push(details(`site ${site}`, 'hint', t('The module may use {site}, but nothing seems to', { site: site.replace('https://', '') }), 'permissions', `network ${site}`, { label: t('Take it away'), run: (p) => setFields(p, { network: p.network.filter((n) => n !== site) }) }));
  }
  return found;
}

/** What isn't right in the blocks: blocks/generate.js finds it while it makes the code. */
export function blockProblems(project) {
  return [...PLACES.flatMap(({ id }) => project.places[id]?.screens || []), 'shared'].flatMap((name) =>
    (codeOf(project, name).problems || []).map(({ block, text, level = 'warning' }, i) => ({ id: `block ${name} ${block ?? ''} ${i}`, level, text, where: t('{screen}: blocks', { screen: screenName(project, name) }), icon: 'blocks', at: atLogic(project, name, block ? { block } : null) })),
  );
}

/** One line for each language. */
export function wordProblems(project) {
  if (!project.languages.length) return [];
  const texts = textsOf(project);
  return project.languages.flatMap((language) => {
    const { missing, wrong } = progressOf(project, language, texts);
    const say = (id, level, text) => ({ id: `${id} ${language}`, level, text, where: t('Words'), icon: 'words', at: { tab: 'words' }, cell: `.${id === 'holes' ? 'wrong' : 'missing'} [data-language="${language}"]` });
    return [
      wrong.length && say('holes', 'warning', tn(wrong.length, 'In {language} {n} text has other data in {…} than the original', 'In {language} {n} texts have other data in {…} than the original', { language: languageName(language) })),
      missing.length && say('missing', 'hint', tn(missing.length, '{n} text is missing in {language}', '{n} texts are missing in {language}', { language: languageName(language) })),
    ].filter(Boolean);
  });
}
