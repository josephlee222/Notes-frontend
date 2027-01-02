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
  if (/^My module\b/.test(project.name)) found.push(details('own name', 'hint', t('Rename module'), 'about', 'name'));
  if (!project.icon) found.push(details('icon', 'hint', t('Choose icon'), 'about', 'icon'));
  if (!project.summary) found.push(details('summary', 'hint', t('Add description'), 'about', 'summary'));
  const size = Object.values(project.pictures).reduce((n, url) => n + url.length, 0);
  if (size > PICTURES_MOST) found.push(details('pictures', 'warning', t('Images may be too large to store'), 'files'));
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
      if (!isFirst && !seen.has(name) && !facts.goes(name)) say(name, 'lost', 'warning', t('Unreachable screen'));
      if (parts.length) continue;
      // (An entry in the menu of a note may do its work without showing anything.)
      if (id === 'action' && isFirst) {
        if (!hasLogic(project, name)) say(name, 'empty', 'warning', t('No components or logic'));
      } else say(name, 'empty', 'warning', t('Empty screen'));
    }
  }
  return found;
}

export function dataProblems(project) {
  const found = [];
  for (const [name, field] of Object.entries(project.data)) {
    const at = { tab: 'details', reveal: { section: 'data', data: name } };
    const say = (id, level, text, fix) => found.push({ id: `${id} ${name}`, level, text, where: t('Variables'), icon: 'data', at, fix });
    if (field.keep === 'block' && !project.places.block) say('block', 'warning', t('“{name}” not stored: no note block', { name }), { label: t('Store per user'), run: (p) => setData(p, name, { keep: 'person' }) });
    if (field.kind === 'records' && !Object.keys(field.fields || {}).length) say('fields', 'warning', t('“{name}” has no fields', { name }));
    if (!usesOf(project, name).length) say('unused', 'hint', t('Unused variable “{name}”', { name }), { label: t('Delete'), run: (p) => withoutData(p, name) });
  }
  return found;
}

/** The names that files of the person's can't have: every package has these already. */
export const isTakenFile = (project, file) => /^(?:kit\.(?:js|css)|module\.json|maker\.json|icon\.svg)$/.test(file) || [...RESERVED, ...Object.keys(project.screens)].some((name) => `${name}.js` === file);

export function fileProblems(project, facts) {
  const found = [];
  for (const file of Object.keys(project.files)) {
    const say = (id, level, text, fix) => found.push({ id: `${id} ${file}`, level, text, where: file, icon: 'code', at: atLogic(project, file), fix });
    if (isTakenFile(project, file)) say('taken', 'error', t('File name {file} is reserved', { file }));
    else if (file.endsWith('.js') && !facts.files.has(file)) say('alone', 'hint', t('{file} is never imported', { file }));
  }
  for (const site of project.network) {
    const used = facts.hosts.has(site.toLowerCase()) || Object.values(project.screens).some(({ parts }) => allParts(parts).some((p) => p.type === 'picture' && (String(p.props.from).toLowerCase().startsWith(site) || /^\{/.test(p.props.from || ''))));
    if (!used) found.push(details(`site ${site}`, 'hint', t('Website {site} may be unused', { site: site.replace('https://', '') }), 'permissions', `network ${site}`, { label: t('Remove'), run: (p) => setFields(p, { network: p.network.filter((n) => n !== site) }) }));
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
    const say = (id, level, text) => ({ id: `${id} ${language}`, level, text, where: t('Translations'), icon: 'words', at: { tab: 'words' }, cell: `.${id === 'holes' ? 'wrong' : 'missing'} [data-language="${language}"]` });
    return [
      wrong.length && say('holes', 'warning', tn(wrong.length, '{n} {language} text with different {…}', '{n} {language} texts with different {…}', { language: languageName(language) })),
      missing.length && say('missing', 'hint', tn(missing.length, '{n} {language} translation missing', '{n} {language} translations missing', { language: languageName(language) })),
    ].filter(Boolean);
  });
}
