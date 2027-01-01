// Blocks as pictures, for the guide: each is made once in a place that nobody sees, and what was drawn of it is taken along.
import * as Blockly from 'blockly/core';
import { blockOf } from '../catalogue.js';
import { describe } from '../edit.js';
import { readBlocks } from '../generate.js';
import { newBlock } from '../toolbox.js';
import { exampleProject } from './example.js';
import { themeFor } from './look.js';
import './setup.js';
import { setWorld } from './world.js';

const AROUND = 2; // px, so that no line is cut off
let place = null; // the workspace, with the look and the language that it was made for
const pictures = new Map();

function placeFor(look) {
  const key = JSON.stringify(look);
  if (place?.key === key) return place;
  place?.ws.dispose();
  place?.host.remove();
  pictures.clear();
  const host = Object.assign(document.createElement('div'), { className: 'maker', inert: true });
  Object.assign(host.style, { position: 'fixed', left: '-2000px', top: '0', width: '600px', height: '400px', visibility: 'hidden' });
  document.body.append(host);
  // (What is pressed on the keyboard belongs to the blocks that people work on, also while there are pictures.)
  const main = Blockly.getMainWorkspace();
  const ws = Blockly.inject(host, { readOnly: true, renderer: 'maker', theme: themeFor(look), media: 'data:,', sounds: false });
  if (main) Blockly.common.setMainWorkspace(main);
  const world = { project: exampleProject(), name: 'main', known: () => readBlocks(Blockly.serialization.workspaces.save(ws), { project: world.project, name: world.name }) };
  setWorld(ws, world);
  place = { key, ws, host, world };
  return place;
}

/** { html, width, height, label } of a block with something sensible in it, or null. look: { dark, font, language }; fields: what else is chosen in it */
export function pictureOf(type, look, fields = {}) {
  const { ws, world } = placeFor(look);
  const key = JSON.stringify([type, fields]);
  if (!pictures.has(key)) pictures.set(key, blockOf(type) ? draw(type, ws, world, fields) : null);
  return pictures.get(key);
}
function draw(type, ws, world, fields) {
  const saved = newBlock(type, { project: world.project, name: world.name });
  saved.fields = { ...saved.fields, ...fields };
  const block = Blockly.serialization.blocks.append(saved, ws);
  Blockly.renderManagement.triggerQueuedRenders(ws);
  const { width, height } = block.getHeightWidth();
  const notch = block.nextConnection ? 6 : 0;
  const drawn = block.getSvgRoot().cloneNode(true);
  drawn.removeAttribute('transform');
  for (const node of [drawn, ...drawn.querySelectorAll('*')]) for (const { name } of [...node.attributes]) if (/^(id|data-id|tabindex|role|aria-.*)$/.test(name)) node.removeAttribute(name);
  block.dispose(false);
  return { html: drawn.outerHTML, width: Math.ceil(width) + 2 * AROUND, height: Math.ceil(height + notch) + 2 * AROUND, label: describe(saved, world.project) };
}
export const shownFrom = `${-AROUND} ${-AROUND}`;
