// What is known about the values in blocks: that `books` is a list of things with a title, and so the `item` in it has one. The generator writes better code with it, and
// the editor offers the right names.
//   { kind: 'number' | 'text' | 'yesno' | 'day' | 'list' | 'thing' | 'note' | 'nothing' | 'any', of?: what is in a list, fields?: { title: type } of a thing }
import { kindOf } from '../model/catalogue.js';
import { findPart, listAround } from '../model/project.js';
import { topBlocks, allBlocks } from './edit.js';

export const ANY = { kind: 'any' };
export const NUMBER = { kind: 'number' };
export const TEXT = { kind: 'text' };
export const YESNO = { kind: 'yesno' };
export const DAY = { kind: 'day' };
export const listOf = (of = ANY) => ({ kind: 'list', of });
export const thing = (fields) => ({ kind: 'thing', fields: { id: TEXT, ...fields } });
export const NOTE = {
  kind: 'note',
  fields: { id: TEXT, title: TEXT, content: TEXT, excerpt: TEXT, tags: listOf(TEXT), color: TEXT, edited_at: TEXT, created_at: TEXT, updated_at: TEXT, reminder_at: TEXT, due: DAY, pinned: YESNO, archived: YESNO, shared: YESNO },
};
const KINDS = { number: NUMBER, text: TEXT, yesno: YESNO, date: DAY, list: listOf() };
const ofValue = (value) => (typeof value === 'number' ? NUMBER : typeof value === 'boolean' ? YESNO : typeof value === 'string' ? TEXT : ANY);

/** The type of a piece of data, as the project has it. */
export function typeOfData(field) {
  if (!field) return ANY;
  if (field.kind === 'records') return listOf(thing(Object.fromEntries(Object.entries(field.fields || {}).map(([name, f]) => [name, typeOfData(typeof f === 'string' ? { kind: f } : f)]))));
  if (field.kind === 'list') return listOf(Array.isArray(field.start) && field.start.length ? ofValue(field.start[0]) : ANY);
  return KINDS[field.kind] || ANY;
}
/** A field of a value: what `title` of a thing is, or undefined when it has none. Of a value that nothing is known of it may be anything. */
export const fieldOfType = (type, name) => (type?.fields ? type.fields[name] : type?.kind === 'any' ? ANY : undefined);

const NAMES = /[\p{L}_$][\p{L}\p{N}_$]*(?!\s*\()/gu;
/** What a sum for a list gives one of: its first piece of data counts ("sorted(books, 'title')"). */
function itemOfSum(project, sum) {
  const name = (String(sum || '').match(NAMES) || []).find((one) => project.data[one]);
  return name ? typeOfData(project.data[name]).of || ANY : ANY;
}
/** What `item` is when this part is pressed or changed, or null where it isn't in a list. */
export function itemOf(project, part) {
  const at = findPart(project, part)?.part;
  if (at?.type === 'notes') return NOTE;
  const list = kindOf(at?.type)?.repeats ? at : listAround(project, part);
  return list ? itemOfSum(project, list.props.items) : null;
}
/** What is filled in or chosen in a part. */
export function valueOf(project, part) {
  const at = findPart(project, part)?.part;
  const { valued, props } = kindOf(at?.type) || {};
  if (!valued) return ANY;
  // (A choice out of a list of the data is one of that.)
  return at.props.from && props.some((prop) => prop.key === 'from' && prop.kind === 'list') ? itemOfSum(project, at.props.from) : KINDS[valued];
}

/** What a screen is given when it opens: the thing of a list that opens it, or what a block brings along. */
export function givenOf(project, screen) {
  for (const { parts } of Object.values(project.screens)) {
    const found = (function look(list) {
      for (const part of list) {
        const type = part.props?.opens === screen ? itemOf(project, part.name) : part.parts && look(part.parts);
        if (type) return type;
      }
      return null;
    })(parts);
    if (found) return found;
  }
  for (const { blocks } of Object.values(project.logic)) {
    for (const top of topBlocks(blocks)) {
      const brings = allBlocks(top).find((block) => block.type === 'go_with' && block.fields?.SCREEN === screen)?.inputs?.THING;
      const what = brings?.block || brings?.shadow;
      const type = what?.type === 'name' && what.fields?.USE === 'item' ? itemOf(project, top.fields?.PART) : what?.type === 'data' ? typeOfData(project.data[what.fields?.DATA]) : what?.type === 'note_beside' ? NOTE : null;
      if (type) return type;
    }
  }
  return ANY;
}
