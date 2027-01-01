// What is done to parts in the planner, as plain functions: each gives the project after it, and the name of what is selected then.
import { kindOf } from '../model/catalogue.js';
import { allParts, canRemove, copyPart, fieldsOf, findPart, fitPlace, freeName, movePart, newPart, partNames, placeOut, putPart, removePart, setData, setProps, stepPart, thingsIn } from '../model/project.js';

/**
 * Where something new of this kind goes when it is only pressed: into the selected part when that holds others, else after it, else at the end. A card goes beside a card, not into
 * it. panes: see fitPlace.
 */
export const placeFor = (project, screen, name, type, panes) => {
  const to = nextTo(project, screen, name, type);
  return fitPlace(project, to, type, panes) || to;
};
function nextTo(project, screen, name, type) {
  const at = name ? findPart(project, name) : null;
  if (!at || at.screen !== screen) return { screen };
  const own = inItsOwn(at, type);
  if (own) return own;
  const after = (part) => {
    const there = findPart(project, part.name);
    return { screen, inside: there.path.at(-1)?.name, at: there.index + 1 };
  };
  const holds = kindOf(at.part.type).holds;
  if (holds && !(type === 'card' && at.part.type === 'card')) return { screen, inside: name };
  const card = type === 'card' && [...at.path, at.part].findLast((part) => part.type === 'card');
  if (card) return after(card);
  const around = at.path.at(-1);
  return after(around?.type === 'row' && kindOf(type)?.wide ? around : at.part);
}
/** What can only be in parts of one kind (a tab) goes into the nearest of those around what is selected: after the one that this is in. */
function inItsOwn({ screen, part, path }, type) {
  const { inside } = kindOf(type) || {};
  const all = [...path, part];
  const i = inside ? all.findLastIndex((one) => one.type === inside) : -1;
  if (i < 0) return null;
  return { screen, inside: all[i].name, ...(all[i + 1] && { at: all[i].parts.indexOf(all[i + 1]) + 1 }) };
}
/** Where something goes that was copied: beside what is selected, and not into it, as pasting twice would put the second into the first. Only what is empty takes it. */
export function pasteAt(project, screen, name, type, panes) {
  const at = name ? findPart(project, name) : null;
  if (at?.screen !== screen) return { screen };
  const isEmpty = at.part.parts && !at.part.parts.length;
  const to = inItsOwn(at, type) || (isEmpty ? { screen, inside: name } : { screen, inside: at.path.at(-1)?.name, at: at.index + 1 });
  return fitPlace(project, to, type, panes) || to;
}

/** What a part and those in it begin with, in other words. */
function inWords(part, words) {
  const props = { ...part.props };
  for (const { key, kind } of kindOf(part.type).props) {
    const value = props[key];
    if (kind === 'text' && value) props[key] = words(value);
    if (kind === 'options' && Array.isArray(value)) props[key] = value.map(words);
  }
  return { ...part, props, ...(part.parts && { parts: part.parts.map((one) => inWords(one, words)) }) };
}
/** A new part at a place, out of a tile of the list of parts. words(text): what it starts with in the project's language. */
export function addNew(project, { type, props }, to, words = (text) => text) {
  const part = inWords(newPart(project, type, props), words);
  return { project: putPart(project, part, to), name: part.name };
}
/** The field that says in which column of a board a thing stands: a text of this name, if there is one. */
export const columnField = (fields = {}) => Object.keys(fields).find((name) => fields[name].kind === 'text' && /^(?:state|status|column)$/i.test(name));
/** A board knows where its cards keep their column: in a field of that name, or in a new one. */
export function giveColumns(project, name) {
  const { part } = findPart(project, name);
  const list = thingsIn(project, part.props.items);
  if (!list) return project;
  const { fields = {} } = project.data[list];
  const field = columnField(fields) || freeName('state', Object.keys(fields));
  return setProps(fields[field] ? project : setData(project, list, { fields: { ...fields, [field]: { kind: 'text' } } }), name, { field });
}
/** A list, or a board, gets what it shows. While no parts are in it, it begins with the words of each thing: one would see nothing of it otherwise. */
export function giveList(project, name, items) {
  const { type } = findPart(project, name).part;
  let next = setProps(project, name, { items: items || undefined });
  const field = Object.hasOwn(project.data, items.trim()) && project.data[items.trim()];
  if (!field || !['list', 'records'].includes(field.kind)) return next;
  const { parts, props } = findPart(next, name).part;
  if (type === 'board' && !fieldsOf(next, items)?.[props.field]) next = giveColumns(next, name);
  if (parts.length) return next;
  const column = type === 'board' && findPart(next, name).part.props.field;
  const fields = Object.entries(fieldsOf(next, items) || {}).filter(([key]) => key !== column);
  const [shown] = fields.find(([, { kind }]) => kind === 'text') || fields[0] || ['item'];
  return putPart(next, newPart(next, 'text', { text: `{${shown}}` }), { screen: findPart(next, name).screen, inside: name });
}
const freshNames = (part, taken) => {
  const name = freeName(part.name, taken);
  taken.push(name);
  return { ...part, name, ...(part.parts && { parts: part.parts.map((p) => freshNames(p, taken)) }) };
};
/** A part that was copied or cut before goes to a place, under names that are free. */
export function paste(project, part, to) {
  const fresh = freshNames(part, partNames(project));
  return { project: putPart(project, fresh, to), name: fresh.name };
}
export const copy = (project, name) => copyPart(project, name);
/** It goes; what is beside it is selected, or what it was in. Nothing comes back when it has to stay. */
export function remove(project, name) {
  if (!canRemove(project, name)) return null;
  const { list, index, path } = findPart(project, name);
  return { project: removePart(project, name), name: (list[index + 1] || list[index - 1] || path.at(-1))?.name ?? null };
}
/** One further up or down; at the end of what it is in, out of that. */
export const step = (project, name, way) => ({ project: stepPart(project, name, way), name });
/** Out of what it is in, right after that. */
export function moveOut(project, name) {
  const to = findPart(project, name) && placeOut(project, name);
  return { project: to ? movePart(project, name, to) : project, name };
}
/** Into the part before it, or else the one after it, if that can hold it. panes: see fitPlace. */
export function moveIn(project, name, panes) {
  const { screen, part, list, index } = findPart(project, name);
  const into = (beside, at) => beside && kindOf(beside.type).holds && fitPlace(project, { screen, inside: beside.name, at }, part.type, panes);
  const to = into(list[index - 1]) || into(list[index + 1], 0);
  return { project: to ? movePart(project, name, to) : project, name };
}
/** Whether it can be moved up or down at all. */
export function canStep(project, name, way) {
  const at = findPart(project, name);
  return !!at && ((way < 0 ? at.index > 0 : at.index < at.list.length - 1) || !!placeOut(project, name, way));
}

/** The part that an arrow goes to from this one: 'up' and 'down' beside it, 'out' and 'in'. Without one the first. panes: see fitPlace. */
export function neighbour(project, screen, name, way, panes) {
  const { parts } = project.screens[screen];
  const at = name ? findPart(project, name) : null;
  if (!at || at.screen !== screen) return (way === 'up' ? allParts(parts).at(-1) : parts[0])?.name ?? null;
  const { part, path, list, index } = at;
  if (way === 'in') return panes?.[name] ?? part.parts?.[0]?.name ?? name;
  if (way === 'out') return path.at(-1)?.name ?? null;
  const next = list[index + (way === 'up' ? -1 : 1)];
  if (next) return next.name;
  // (At the end of what it is in it goes on beside that.)
  if (way === 'up') return path.at(-1)?.name ?? name;
  for (let i = path.length - 1; i >= 0; i--) {
    const around = i ? path[i - 1].parts : parts;
    const beside = around[around.indexOf(path[i]) + 1];
    if (beside) return beside.name;
  }
  return name;
}
