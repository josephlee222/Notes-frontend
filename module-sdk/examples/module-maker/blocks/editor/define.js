// Makes the blocks of Blockly out of their descriptions (../catalogue.js): what they say with its gaps, what fits into what, and what happens when something in them changes.
import * as Blockly from 'blockly/core';
import { t } from 'notes-kit/react';
import { argsOf, blockOf, BLOCKS } from '../catalogue.js';
import { firstOf } from '../choices.js';
import { newBlock } from '../toolbox.js';
import { choicesFor } from './choices.js';
import { GROWS } from './grow.js';
import { addLine } from './line.js';
import { placeAt, worldAt } from './world.js';

const ENDS = new Set(['stop', 'leave_loop', 'give_back']); // (nothing runs after them)
const ROUND = 2;

function build(block, known) {
  block.setStyle(known.category);
  block.setInputsInline(true);
  const lines = [[known.text, known.args], ...(known.more || [])];
  const grows = GROWS[known.grows];
  if (grows) grows.first(block, known);
  else lines.forEach(([text, args = []], i) => addLine(block, t(text), args, { breaks: i < lines.length - 1 && !args.some((a) => a.body) && !lines[i + 1][1]?.[0]?.body }));
  if (known.is === 'value') {
    block.setOutput(true, !known.gives || known.gives === 'any' ? null : known.gives);
    block.setOutputShape(ROUND);
  } else {
    if (known.is === 'do') block.setPreviousStatement(true);
    if (!ENDS.has(known.type)) block.setNextStatement(true);
  }
  block.setTooltip(() => t(known.about));
}

/** What depends on a field that was changed by hand: 'set glasses to 0' becomes 'set loud to yes'. */
function follow(field) {
  const block = this;
  const known = blockOf(block.type);
  const at = placeAt(block);
  const valid = (arg) => {
    const choices = choicesFor(block, arg);
    if (!choices.some((c) => c.value === block.getFieldValue(arg.field))) block.setFieldValue(firstOf(choices), arg.field);
  };
  if (field === 'PART') argsOf(known).filter((a) => a.pick === 'prop' || a.pick === 'look').forEach(valid);
  if (field === 'DATA') argsOf(known).filter((a) => a.pick === 'field' && a.in === 'DATA').forEach(valid);
  if (field === 'DATA' && known.grows === 'fields') GROWS.fields.start(block);
  if (field === 'NAME' && known.grows === 'given') GROWS.given.match(block);
  const fields = Object.fromEntries(argsOf(known).filter((a) => a.field).map((a) => [a.field, block.getFieldValue(a.field)]));
  const fresh = newBlock(block.type, at, { fields }).inputs || {};
  for (const arg of argsOf(known).filter((a) => a.input && typeof a.start === 'string' && /^#(kind|of|field|prop)$/.test(a.start))) {
    // (What a field of a thing in a gap is can't be told from the description alone.)
    const now = block.getInputTargetBlock(arg.input);
    const wanted = fresh[arg.input]?.shadow;
    if (!wanted || (arg.start === '#field' && !argsOf(known).some((a) => a.in === 'DATA'))) continue;
    if (!now || (now.isShadow() && now.type !== wanted.type)) block.getInput(arg.input).connection.setShadowState(wanted);
  }
}

/** A name that blocks give is another one: what uses it under or in this block is renamed with it. */
function renamed(field, from, to) {
  const block = this;
  if (block.type === 'function' && field === 'NAME') return worldAt(block).functionRenamed(from, to);
  const mine = block.type === 'function' || block.type === 'remember' ? [block.getNextBlock()] : block.type === 'filter' ? [block.getInputTargetBlock('TEST')] : [block.getInputTargetBlock('DO')];
  for (const one of mine.filter(Boolean).flatMap((inner) => inner.getDescendants(true))) {
    if (one.type === 'name' && one.getFieldValue('USE') === from) one.setFieldValue(to, 'USE');
  }
}

export function defineBlocks() {
  for (const known of BLOCKS) {
    Blockly.Blocks[known.type] = {
      init() {
        build(this, known);
      },
      follow,
      renamed,
      ...GROWS[known.grows]?.methods,
    };
  }
}
const strangers = new Map(); // what blocks that nobody knows have in them, by type: { fields, rooms }
/** A block that nobody knows any more, out of an older or a newer maker. It says what it is, and keeps all that it has. saved: it, as it is saved. */
export function defineUnknown(saved, like) {
  const { type } = saved;
  if (Blockly.Blocks[type] && !strangers.has(type)) return;
  const has = strangers.get(type) || { fields: new Set(), rooms: new Map() };
  strangers.set(type, has);
  for (const name of Object.keys(saved.fields || {})) has.fields.add(name);
  for (const [name, { block, shadow }] of Object.entries(saved.inputs || {})) has.rooms.set(name, (blockOf((block || shadow)?.type)?.is || (/^(DO|ELSE)/.test(name) ? 'do' : 'value')) === 'do' ? 'do' : 'value');
  Blockly.Blocks[type] = {
    init() {
      this.setStyle('unknown');
      const line = this.appendDummyInput().appendField(type);
      for (const name of has.fields) {
        line.appendField(new Blockly.FieldLabelSerializable(''), name);
        this.getField(name).setVisible(false);
      }
      for (const [name, is] of has.rooms) if (is === 'do') this.appendStatementInput(name);
      else this.appendValueInput(name);
      this.setInputsInline(true);
      if (like === 'value') {
        this.setOutput(true);
        this.setOutputShape(ROUND);
      } else {
        this.setPreviousStatement(true);
        this.setNextStatement(true);
      }
      this.setTooltip(() => t('This version of the maker does not know this block.'));
    },
    saveExtraState() {
      return this.kept ?? null;
    },
    loadExtraState(state) {
      this.kept = state;
    },
  };
}
