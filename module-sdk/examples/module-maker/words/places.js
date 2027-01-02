// Where a text is used, in a word, and how to get there.
import { t } from '../../../kit/texts.js';
import { kindOf } from '../model/catalogue.js';
import { mapBlocks, screenOfPart } from '../model/project.js';
import { quote } from '../model/print.js';

const NAMES = { name: () => t('Name'), summary: () => t('Description'), place: () => t('Placement'), screen: () => t('Screen'), bar: () => t('App bar'), blocks: () => t('Blocks'), code: () => t('Code') };
/** What it is, in a word. */
export const nameOfUse = ({ kind, type }) => (kind === 'part' ? t(kindOf(type)?.name ?? 'Text') : NAMES[kind]());

/** The block that has these words in one of its fields: its id. */
function blockWith(saved, text) {
  let found = null;
  mapBlocks(saved, (block) => {
    if (!found && Object.values(block.fields || {}).includes(text)) found = block.id;
    return block;
  });
  return found;
}
/** The line of the code that has these words, from 1. */
export function lineWith(code, text) {
  const ways = [quote(text), JSON.stringify(text), `\`${text}\``, `"${text}"`];
  const line = code.split('\n').findIndex((l) => ways.some((way) => l.includes(way)));
  return line < 0 ? null : line + 1;
}

/** What setView() needs to show where a text is used. */
export function placeOfUse(project, { kind, name, screen }, text) {
  if (kind === 'name' || kind === 'summary') return { tab: 'details', reveal: { section: 'about', field: kind } };
  if (kind === 'place') return { tab: 'details', reveal: { section: 'places' } };
  if (kind === 'screen') return { tab: 'layout', screen: name, part: null };
  if (kind === 'bar' || kind === 'part') return { tab: 'layout', screen: screen ?? screenOfPart(project, name), part: name };
  const isFile = name.includes('.');
  const at = name === 'shared' || isFile ? { logic: name } : { logic: null, screen: name };
  if (kind === 'blocks') {
    const block = blockWith(project.logic[name]?.blocks, text);
    return { tab: 'logic', ...at, asCode: false, reveal: block ? { block } : null };
  }
  const line = lineWith(isFile ? project.files[name] : project.logic[name]?.text || '', text);
  return { tab: 'logic', ...at, asCode: false, reveal: line ? { line } : null };
}
/** The screen that shows a text, if it is on one. */
export const screenOfUse = ({ where }) => where.map(({ kind, name, screen }) => (kind === 'screen' ? name : screen)).find(Boolean) ?? null;
