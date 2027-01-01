// What is done to parts in the planner, as plain functions: each gives the project after it, and the name of what is selected then.
import { kindOf } from '../model/catalogue.js';
import { allParts, copyPart, fieldsOf, findPart, freeName, movePart, newPart, partNames, putPart, removePart, setProps, stepPart } from '../model/project.js';

const AS_WIDE = ['row', 'grid', 'list', 'notes', 'chart', 'divider', 'card']; // (between the buttons of a row nobody wants these)
/** Where something new of this kind goes when it is only pressed: into the selected part when that holds others, else after it, else at the end. A card goes beside a card, not into it. */
export function placeFor(project, screen, name, type) {
  const at = name ? findPart(project, name) : null;
  if (!at || at.screen !== screen) return { screen };
  const after = (part) => {
    const there = findPart(project, part.name);
    return { screen, inside: there.path.at(-1)?.name, at: there.index + 1 };
  };
  const holds = kindOf(at.part.type).holds;
  if (holds && !(type === 'card' && at.part.type === 'card')) return { screen, inside: name };
  const card = type === 'card' && [...at.path, at.part].findLast((part) => part.type === 'card');
  if (card) return after(card);
  const around = at.path.at(-1);
  return after(around?.type === 'row' && AS_WIDE.includes(type) ? around : at.part);
}
/** A new part of this kind at a place. words(text): what it starts with in the project's language. */
export function addNew(project, type, to, words = (text) => text) {
  const part = newPart(project, type);
  for (const { key, kind } of kindOf(type).props) {
    const value = part.props[key];
    if (kind === 'text' && value) part.props[key] = words(value);
    if (kind === 'options' && Array.isArray(value)) part.props[key] = value.map(words);
  }
  return { project: putPart(project, part, to), name: part.name };
}
/** A list gets what it shows. While no parts are in it, it begins with the words of each thing: one would see nothing of it otherwise. */
export function giveList(project, name, items) {
  const next = setProps(project, name, { items: items || undefined });
  const field = Object.hasOwn(project.data, items.trim()) && project.data[items.trim()];
  if (!field || !['list', 'records'].includes(field.kind) || findPart(next, name).part.parts.length) return next;
  const fields = Object.entries(fieldsOf(next, items) || {});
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
/** It goes; what is beside it is selected, or what it was in. */
export function remove(project, name) {
  const { list, index, path } = findPart(project, name);
  return { project: removePart(project, name), name: (list[index + 1] || list[index - 1] || path.at(-1))?.name ?? null };
}
/** One further up or down; at the end of what it is in, out of that. */
export const step = (project, name, way) => ({ project: stepPart(project, name, way), name });
/** Out of what it is in, right after that. */
export function moveOut(project, name) {
  const around = findPart(project, name)?.path.at(-1);
  if (!around) return { project, name };
  const outer = findPart(project, around.name);
  return { project: movePart(project, name, { screen: outer.screen, inside: outer.path.at(-1)?.name, at: outer.index + 1 }), name };
}
/** Into the part before it, or else the one after it, if that holds others. */
export function moveIn(project, name) {
  const { screen, list, index } = findPart(project, name);
  const [before, after] = [list[index - 1], list[index + 1]];
  if (before && kindOf(before.type).holds) return { project: movePart(project, name, { screen, inside: before.name }), name };
  if (after && kindOf(after.type).holds) return { project: movePart(project, name, { screen, inside: after.name, at: 0 }), name };
  return { project, name };
}
/** Whether it can be moved up or down at all. */
export function canStep(project, name, way) {
  const at = findPart(project, name);
  return !!at && (!!at.path.length || (way < 0 ? at.index > 0 : at.index < at.list.length - 1));
}

/** The part that an arrow goes to from this one: 'up' and 'down' beside it, 'out' and 'in'. Without one the first. */
export function neighbour(project, screen, name, way) {
  const { parts } = project.screens[screen];
  const at = name ? findPart(project, name) : null;
  if (!at || at.screen !== screen) return (way === 'up' ? allParts(parts).at(-1) : parts[0])?.name ?? null;
  const { part, path, list, index } = at;
  if (way === 'in') return part.parts?.[0]?.name ?? name;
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
