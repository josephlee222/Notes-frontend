// What can be chosen in a field of a block that is there, and what it is called. (../choices.js has the lists; here it is known which block it is, and so which part of it.)
import { t } from 'notes-kit/react';
import { screenTitle } from '../../ui/screenTitle.js';
import { blockOf } from '../catalogue.js';
import { dataChoices, fieldChoices, lookChoices, partChoices, propChoices, screenChoices } from '../choices.js';
import { partTitle } from '../edit.js';
import { functionsAt } from '../toolbox.js';
import { ANY, NOTE, typeOfData } from '../types.js';
import { placeAt, worldAt } from './world.js';

/** What a thing is whose field is chosen: of the list in the field DATA, of the thing in the room THING, or of one of the list in LIST. */
function thingIn(block, where) {
  const world = worldAt(block);
  if (where === 'DATA') return typeOfData(world.project.data[block.getFieldValue('DATA')]).of || ANY;
  const inner = block.getInputTargetBlock(where);
  const type = (inner && world.known().types.get(inner.id)) || ANY;
  return where === 'LIST' ? type.of || ANY : type;
}
/** When nothing is known of it: the fields of all things there are, and of a note. */
const allFields = ({ data }, kinds) => [
  ...Object.entries(data).filter(([, d]) => d.kind === 'records').flatMap(([name, d]) => [{ heading: name }, ...fieldChoices(typeOfData(d).of, kinds)]),
  { heading: t('A note') },
  ...fieldChoices(NOTE, kinds),
];
/** The names that there are where a block is: [{ name, type }]. */
export function namesAt(block) {
  const { reach } = worldAt(block).known();
  for (let at = block; at; at = at.getParent()) {
    const parent = at.getParent();
    const input = parent?.getInputWithBlock(at)?.name;
    const found = reach.get(at.id) || (input && reach.get(`${parent.id} ${input}`));
    if (found) return found;
  }
  return [];
}

/** [{ value, label, hint?, kind? } | { heading }] */
export function choicesFor(block, arg) {
  const at = placeAt(block);
  const { project, name } = at;
  switch (arg.pick) {
    case 'part':
      return partChoices(project, name, arg.of);
    case 'screen':
      return screenChoices(project);
    case 'data':
      return dataChoices(project, arg.of);
    case 'prop':
      return propChoices(project, block.getFieldValue('PART'));
    case 'look':
      return lookChoices(project, block.getFieldValue('PART'));
    case 'field': {
      const type = thingIn(block, arg.in);
      const some = fieldChoices(type, arg.of);
      return some.length || type.kind !== 'any' ? some : allFields(project, arg.of);
    }
    case 'name': {
      const names = namesAt(block).map(({ name: value, type }) => ({ value, label: value, kind: type?.kind }));
      return names.some((n) => n.value === 'item') || names.length ? names : [{ value: 'item', label: 'item' }];
    }
    case 'function':
      return functionsAt(at).filter((fn) => !arg.of || fn.gives).map((fn) => ({ value: fn.name, label: fn.name, ...(fn.shared && { hint: t('Shared functions') }) }));
    default:
      return (arg.options || []).map(([value, label, hint]) => ({ value, label: t(label), ...(hint && { hint: t(hint) }) }));
  }
}

/** What a value is called, without looking for all others where that is not needed. */
export function labelFor(block, arg, value) {
  const { project } = worldAt(block);
  if (arg.options) return t((arg.options.find(([v]) => v === value) || arg.options[0])[1]);
  if (!value) return t('choose');
  if (arg.pick === 'part') return partTitle(project, value, arg.of);
  if (arg.pick === 'screen') return screenTitle(project, value);
  if (arg.pick === 'prop' || arg.pick === 'look') return choicesFor(block, arg).find((c) => c.value === value)?.label || value;
  return value;
}
/** What the arg of a field of a block is, by the name of the field. */
export const argOf = (block, field) => [...(blockOf(block.type)?.args || []), ...(blockOf(block.type)?.more || []).flatMap(([, args]) => args)].find((a) => a.field === field);
