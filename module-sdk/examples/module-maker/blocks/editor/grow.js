// Blocks with parts that come and go: 'if' with its 'else', lists with one value more, things with their fields, and blocks of one's own with what they are given.
// Which parts there are is their extraState, as the generator (../write) reads it.
import * as Blockly from 'blockly/core';
import { openMenu, t } from 'notes-kit/react';
import { blockOf } from '../catalogue.js';
import { write } from '../list/make.js';
import { functionsAt, newBlock, roomsFor } from '../toolbox.js';
import { Line, Sign, together } from './fields.js';
import { addLine } from './line.js';
import { placeAt } from './world.js';

const LABEL = (text) => new Blockly.FieldLabel(text);
const plus = (label, press) => new Sign('plus', label, press);
const minus = (label, press) => new Sign('minus', label, press);

/**
 * Give a block other parts: its inputs are made anew by `draw`, and what was in them goes back into those of the same name. called: another name for some of them
 * ('ITEM2' is 'ITEM1' now), or null for one that goes with what is in it.
 */
function reshape(block, state, called = (name) => name) {
  const extra = () => JSON.stringify(block.saveExtraState() ?? null);
  const before = extra();
  const kept = [];
  const fields = {};
  for (const input of block.inputList) {
    for (const field of input.fieldRow) if (field.name) fields[field.name] = field.getValue();
    const inner = input.connection?.targetBlock();
    if (!inner) continue;
    const real = !inner.isShadow() && inner;
    kept.push({ name: called(input.name), real, shadow: input.connection.getShadowState(true) });
    if (real) real.unplug(false);
  }
  for (const input of [...block.inputList]) block.removeInput(input.name, true);
  block.parts = state;
  draw(block);
  for (const [name, value] of Object.entries(fields)) if (called(name) && block.getField(called(name))) block.setFieldValue(value, called(name));
  for (const { name, real, shadow } of kept) {
    const connection = name && block.getInput(name)?.connection;
    if (connection && shadow) connection.setShadowState(shadow);
    if (connection && real) connection.connect(real.outputConnection || real.previousConnection);
    else if (real) real.dispose(false);
  }
  if (before !== extra()) Blockly.Events.fire(new (Blockly.Events.get(Blockly.Events.BLOCK_CHANGE))(block, 'mutation', null, before, extra()));
}
/** What stands at first in gaps that are new. */
function fill(block, names) {
  const at = placeAt(block);
  const fields = Object.fromEntries([...block.getFields()].filter((f) => f.name).map((f) => [f.name, f.getValue()]));
  const rooms = roomsFor(blockOf(block.type), block.saveExtraState() || {}, at, fields);
  for (const name of names) if (rooms[name] && !block.getInputTargetBlock(name)) block.getInput(name)?.connection.setShadowState(newBlock(rooms[name].type, at, rooms[name]));
}
const draw = (block) => GROWS[blockOf(block.type).grows].draw(block, blockOf(block.type));

const first = (empty) => (block, known) => {
  block.parts = empty;
  GROWS[known.grows].draw(block, known);
};
const methods = (save, load) => ({
  saveExtraState() {
    return save(this.parts);
  },
  loadExtraState(state) {
    reshape(this, load(state || {}));
  },
});
const upTo = (n, most) => Math.min(Math.max(Math.round(Number(n)) || 0, 0), most);

const IF = {
  first: first({ elseif: 0, else: false }),
  draw(block, known) {
    const { elseif, else: has } = block.parts;
    addLine(block, t(known.text), known.args, { more: [plus(t('Add “else” or “else if”'), IF.more)] });
    block.appendStatementInput('DO0');
    for (let i = 1; i <= elseif; i++) {
      addLine(block, t('else if %1'), [{ input: `IF${i}`, is: 'yesno' }], { more: [minus(t('Take this part away'), () => reshape(block, { ...block.parts, elseif: elseif - 1 }, without('IF', i, 'DO')))] });
      block.appendStatementInput(`DO${i}`);
    }
    if (!has) return;
    block.appendDummyInput().appendField(LABEL(t('else'))).appendField(minus(t('Take this part away'), () => reshape(block, { ...block.parts, else: false })));
    block.appendStatementInput('ELSE');
  },
  more(block, anchor) {
    const { elseif, else: has } = block.parts;
    const go = (state) => together(() => reshape(block, { ...block.parts, ...state }));
    if (has) return go({ elseif: elseif + 1 });
    return openMenu(anchor, [{ label: t('else'), onPick: () => go({ else: true }) }, { label: t('else if'), onPick: () => go({ elseif: elseif + 1 }) }], { label: t('Add') });
  },
  methods: methods((s) => (s.elseif || s.else ? { ...(s.elseif && { elseif: s.elseif }), ...(s.else && { else: true }) } : null), (s) => ({ elseif: upTo(s.elseif, 30), else: !!s.else })),
};

const ITEMS = {
  first: first({ items: 2 }),
  draw(block, known) {
    const { items } = block.parts;
    const fewest = block.type === 'join' ? 2 : 0;
    const label = LABEL(items ? t(known.text) : t('empty list'));
    for (let i = 0; i < items; i++) {
      const input = block.appendValueInput(`ITEM${i}`);
      if (!i) input.appendField(label);
    }
    const last = block.appendDummyInput();
    if (!items) last.appendField(label);
    if (items > fewest) last.appendField(minus(t('One less'), () => reshape(block, { items: items - 1 })));
    last.appendField(plus(t('One more'), () => (reshape(block, { items: items + 1 }), fill(block, [`ITEM${items}`]))));
  },
  methods: methods((s) => ({ items: s.items }), (s) => ({ items: upTo(s.items ?? 2, 50) })),
};

const FIELDS = {
  first: first({ fields: [] }),
  draw(block, known) {
    const { fields } = block.parts;
    addLine(block, t(known.text), known.args, { more: [plus(t('Add a field'), FIELDS.more)], breaks: true });
    for (const name of fields) {
      block.appendValueInput(`FIELD_${name}`).appendField(LABEL(name));
      block.appendEndRowInput().appendField(minus(t('Leave this field out'), () => reshape(block, { fields: fields.filter((f) => f !== name) })));
    }
  },
  all: (block) => Object.keys(placeAt(block).project.data[block.getFieldValue('DATA')]?.fields || {}),
  more(block, anchor) {
    const left = FIELDS.all(block).filter((name) => !block.parts.fields.includes(name));
    const add = (name) => together(() => (reshape(block, { fields: [...block.parts.fields, name] }), fill(block, [`FIELD_${name}`])));
    openMenu(anchor, left.length ? left.map((name) => ({ label: name, onPick: () => add(name) })) : [{ label: t('All its fields are here'), disabled: true }], { label: t('Add a field') });
  },
  /** Another list was chosen: its fields, and what is in those of the same name. */
  start(block) {
    const fields = FIELDS.all(block);
    reshape(block, { fields });
    fill(block, fields.map((name) => `FIELD_${name}`));
  },
  methods: methods((s) => ({ fields: s.fields }), (s) => ({ fields: Array.isArray(s.fields) ? s.fields.map(String) : [] })),
};

const INPUTS = {
  first: first({ inputs: 0 }),
  draw(block, known) {
    const { inputs } = block.parts;
    addLine(block, t(known.text), known.args);
    for (let i = 0; i < inputs; i++) {
      const gone = () => reshape(block, { inputs: inputs - 1 }, without('IN', i));
      block.appendDummyInput().appendField(LABEL(i ? t('and with') : t('with'))).appendField(new Line(write(`IN${i}`, 'name', `value${i + 1}`)), `IN${i}`).appendField(minus(t('Take this away'), gone));
    }
    if (inputs < 9) block.appendDummyInput().appendField(plus(t('Give it something to work with'), () => reshape(block, { inputs: inputs + 1 })));
  },
  methods: methods((s) => (s.inputs ? { inputs: s.inputs } : null), (s) => ({ inputs: upTo(s.inputs, 9) })),
};

const GIVEN = {
  first: first({ inputs: [] }),
  draw(block, known) {
    addLine(block, t(known.text), known.args);
    block.parts.inputs.forEach((name, i) => block.appendValueInput(`ARG${i}`).appendField(LABEL(name)));
  },
  /** As many gaps as the block that it runs has names. */
  match(block) {
    const made = functionsAt(placeAt(block)).find((fn) => fn.name === block.getFieldValue('NAME'));
    if (!made || JSON.stringify(made.inputs) === JSON.stringify(block.parts.inputs)) return;
    const was = block.parts.inputs;
    // (What was given under a name stays with it, wherever it stands now.)
    const same = was.length === made.inputs.length;
    reshape(block, { inputs: made.inputs }, (name) => {
      const i = /^ARG(\d)$/.exec(name)?.[1];
      if (i === undefined || same) return name;
      const now = made.inputs.indexOf(was[i]);
      return now < 0 ? null : `ARG${now}`;
    });
    fill(block, made.inputs.map((_, i) => `ARG${i}`));
  },
  methods: methods((s) => (s.inputs.length ? { inputs: s.inputs } : null), (s) => ({ inputs: Array.isArray(s.inputs) ? s.inputs.map(String).slice(0, 9) : [] })),
};
export const GROWS = { if: IF, items: ITEMS, fields: FIELDS, inputs: INPUTS, given: GIVEN };

/** What the parts behind the one that goes are called then. */
const without = (kind, gone, second) => (name) => {
  const [, which, n] = /^([A-Z]+)(\d+)$/.exec(name) || [];
  if (which !== kind && which !== second) return name;
  return +n === gone ? null : +n > gone ? `${which}${n - 1}` : name;
};
