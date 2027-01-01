// One line of a block, out of its text with %1, %2 … and what they stand for (../list/make.js).
import * as Blockly from 'blockly/core';
import { Choice, Line } from './fields.js';

/** What may go into a gap. Where nothing is known of a value it may, and a text takes what can be written as one. */
const FITS = {
  number: ['number'],
  text: ['text', 'number', 'day'],
  words: ['text', 'number', 'day'],
  yesno: ['yesno', 'list'],
  day: ['day', 'text'],
  list: ['list'],
  thing: ['thing', 'note'],
  note: ['note', 'thing'],
};
/** Put one line of a block on it. more: fields at its end. breaks: the next line begins on a new row (where blocks are inside, it does by itself). */
export function addLine(block, text, args = [], { more = [], breaks = false } = {}) {
  let fields = [];
  const put = (input) => (fields.forEach(([field, name]) => input.appendField(field, name)), (fields = []), input);
  for (const piece of text.split(/(%\d)/)) {
    const arg = /^%\d$/.test(piece) ? args[piece[1] - 1] : null;
    if (!arg) {
      if (piece.trim()) fields.push([new Blockly.FieldLabel(piece.trim())]);
    } else if (arg.body) put(block.appendStatementInput(arg.body));
    else if (arg.input) {
      const input = put(block.appendValueInput(arg.input).setCheck(FITS[arg.is] || null));
      input.optional = !!arg.optional;
    } else fields.push([arg.write ? new Line(arg) : new Choice(arg), arg.field]);
  }
  fields.push(...more.map((field) => [field]));
  if (breaks) put(block.appendEndRowInput());
  else if (fields.length) put(block.appendDummyInput());
}
