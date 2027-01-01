// Where a block goes that was pressed in the drawer, and not carried to its place: into the block that was touched last.
import { ConnectionType } from 'blockly/core';
import { newBlock } from '../toolbox.js';

const gapsOf = (block) => block.inputList.filter(({ connection }) => connection?.type === ConnectionType.INPUT_VALUE);
const EMPTY = { text: ({ TEXT }) => !TEXT, words: ({ TEXT }) => !TEXT, number: ({ NUM }) => Number(NUM) === 0 || Number(NUM) === 1 };

/** Whether a block is still as it came out of the drawer. state: how it was in the gap that it is in, as far as that is known. */
function isNew(block, at, state) {
  if (!block.isShadow() && !state && gapsOf(block).length) state = newBlock(block.type, at);
  const fields = Object.fromEntries([...block.getFields()].filter((field) => field.name).map((field) => [field.name, field.getValue()]));
  if (block.isShadow() && EMPTY[block.type]?.(fields)) return true;
  if (!state || state.type !== block.type || !Object.entries(state.fields || {}).every(([name, value]) => String(fields[name]) === String(value))) return false;
  return gapsOf(block).every(({ name, connection }) => {
    const there = connection.targetBlock();
    const { block: real, shadow } = state.inputs?.[name] || {};
    return there ? isNew(there, at, real || shadow) : !real;
  });
}

/** The first gap in this block, from the nth on, in which there is nothing of the person's. What is already in there is looked through, too: the 0 of "0 = 0" in an if. */
function search(block, at, value, fits, from = 0) {
  const first = newBlock(block.type, at);
  for (const { name, connection } of gapsOf(block).slice(from)) {
    const there = connection.targetBlock();
    const isFree = (!there || isNew(there, at, first.inputs?.[name]?.block || first.inputs?.[name]?.shadow)) && fits(connection);
    const isMeant = connection.getCheck()?.some((kind) => value.outputConnection.getCheck()?.includes(kind));
    if (isFree && (isMeant || !there || !gapsOf(there).length)) return connection;
    const inner = there && search(there, at, value, fits);
    if (inner) return inner;
    if (isFree) return connection;
  }
  return null;
}

/** The connection for `value`, or null: in the block that was touched, or after it in the one around it. at: { project, name }; fits(connection): whether it may go there. */
export function gapFor(touched, at, value, fits) {
  const inside = touched.isShadow() ? null : search(touched, at, value, fits);
  if (inside) return inside;
  let from = touched.isShadow() ? 0 : 1;
  for (let block = touched; block.outputConnection?.targetBlock(); block = block.getParent(), from = 1) {
    const around = block.getParent();
    const found = search(around, at, value, fits, gapsOf(around).findIndex(({ connection }) => connection.targetBlock() === block) + from);
    if (found) return found;
  }
  return null;
}

/** The first place for blocks in this one (what an if does, say) in which there are none yet: its connection. */
export const emptyBody = (block) => block.inputList.find(({ connection }) => connection?.type === ConnectionType.NEXT_STATEMENT && !connection.targetBlock())?.connection;
