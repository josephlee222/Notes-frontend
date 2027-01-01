// What can be chosen in a block, out of the project as it is now: its parts, its data, its screens. { value, label, hint?, kind? }, and { heading } between them.
import { t } from '../../../kit/texts.js';
import { kindOf, propsOf } from '../model/catalogue.js';
import { allParts } from '../model/project.js';
import { screenTitle } from '../ui/screenTitle.js';
import { partTitle } from './edit.js';

const BAR = { pressed: true }; // (the buttons in the app bar)
const FITS = {
  pressed: (kind) => kind.pressed,
  edited: (kind) => kind.edited,
  used: (kind) => kind.pressed || kind.edited,
  props: (kind) => kind.props?.some((p) => SETTABLE.has(p.kind)) || kind === BAR,
  looks: (kind) => kind.props?.some((p) => p.key === 'look'),
  value: (kind) => kind.valued,
  done: (kind) => kind.done,
  moved: (kind) => kind.moved,
  timer: (kind) => kind.does?.includes('start'),
  tab: (kind) => kind.does?.includes('open'),
};
/** What blocks can set of a part: what names data or the list it is drawn for is decided in the layout. */
const SETTABLE = new Set(['text', 'number', 'yesno', 'choice', 'picture', 'label', 'options']);

function partsIn(project, screen, of) {
  const { parts, bar } = project.screens[screen];
  const fits = FITS[of] || (() => true);
  const found = [...allParts(parts).filter((part) => kindOf(part.type) && fits(kindOf(part.type))), ...(fits(BAR) ? bar : [])];
  return found.map((part) => {
    const label = partTitle(project, part.name, of);
    return { value: part.name, label, kind: part.type || 'bar', ...(label !== part.name && { hint: part.name }) };
  });
}
/** The parts that fit: those of this screen, and then those of the others. */
export function partChoices(project, file, of) {
  const here = project.screens[file] ? partsIn(project, file, of) : [];
  const others = Object.keys(project.screens).filter((name) => name !== file).flatMap((name) => {
    const parts = partsIn(project, name, of);
    return parts.length ? [{ heading: screenTitle(project, name) }, ...parts] : [];
  });
  return [...here, ...others];
}
/** Data of these kinds, or all. */
export const dataChoices = (project, kinds) => Object.entries(project.data).filter(([, field]) => !kinds || kinds.includes(field.kind)).map(([value, { kind }]) => ({ value, label: value, kind }));
export const screenChoices = (project) => Object.keys(project.screens).map((value) => [value, screenTitle(project, value)]).map(([value, label]) => ({ value, label, ...(label !== value && { hint: value }) }));
const kindOfPart = (project, part) => Object.values(project.screens).flatMap((s) => allParts(s.parts)).find((p) => p.name === part)?.type;
/** What can be changed of a part: { value: 'text', label: 'Text' } */
export function propChoices(project, part) {
  const type = kindOfPart(project, part);
  const props = type ? propsOf(type) : [{ key: 'label', kind: 'text', name: 'What it does' }];
  return props.filter((p) => SETTABLE.has(p.kind) && p.key !== 'look').map((p) => ({ value: p.key, label: t(p.name), kind: p.kind, options: p.options }));
}
export const lookChoices = (project, part) => (propsOf(kindOfPart(project, part)).find((p) => p.key === 'look')?.options || []).map(({ value, name }) => ({ value, label: t(name) }));
/** The fields of a thing. */
export const fieldChoices = (type, kinds) => Object.entries(type?.fields || {}).filter(([name, { kind }]) => name !== 'id' && (!kinds || kinds.includes(kind) || kind === 'any')).map(([value, { kind }]) => ({ value, label: value, kind }));
/** The first one that there is, or nothing. */
export const firstOf = (choices, not) => (choices.find((c) => c.value !== undefined && c.value !== not) || choices.find((c) => c.value !== undefined))?.value ?? '';
