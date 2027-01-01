// Blocks that run: an outline around those that do just now, and beside them what came of it ("= 4", "No"). Only fetched with what tells it, see ../../preview/trace.js.
import { renderManagement, utils } from 'blockly/core';

const AWAY = 11; // px from the block to its pill
const HIGH = 26;
const SIDE = 11;
const LETTERS = 28; // more of a text is in the list beside the preview

/**
 * makeLights(ws) gives { show({ lit, ran }), inSight(ids), dispose() }.
 * lit: a Set of blocks' ids; ran: Map: block's id -> { says }. What is called like no block here is left out. To be called again after the blocks were put in anew.
 */
export function makeLights(ws) {
  let lit = new Set();
  let pills = new Map(); // id -> { root, node, text }
  let gone = false;

  /** At the right of the block itself, and not of what is in it, as high as its first line. */
  function place(id) {
    const block = ws.getBlockById(id);
    const { node, text } = pills.get(id);
    const around = block.pathObject.svgPath.getBBox();
    const first = block.inputList[0]?.fieldRow[0];
    const middle = first ? utils.svgMath.getRelativeXY(first.getSvgRoot()).y + first.getSize().height / 2 : 22;
    node.firstChild.setAttribute('width', text.getComputedTextLength() + 2 * SIDE);
    node.setAttribute('transform', `translate(${around.x + around.width + AWAY}, ${middle - HIGH / 2})`);
  }
  const placeAll = () => renderManagement.finishQueuedRenders().then(() => gone || [...pills.keys()].forEach((id) => (ws.getBlockById(id) ? place(id) : pills.delete(id))));
  function make(root) {
    const node = utils.dom.createSvgElement('g', { class: 'ran', 'aria-hidden': 'true' }, root);
    utils.dom.createSvgElement('rect', { height: HIGH, rx: HIGH / 2 }, node);
    return { root, node, text: utils.dom.createSvgElement('text', { x: SIDE, y: HIGH / 2, dy: '0.35em' }, node) };
  }
  // (One that is given more, or while something is written in it, is another one in size.)
  const onChange = (e) => pills.size && (!e.isUiEvent || e.type === 'block_field_intermediate_change') && placeAll();
  ws.addChangeListener(onChange);

  return {
    show({ lit: now = new Set(), ran = new Map() }) {
      for (const id of lit) if (!now.has(id)) ws.getBlockById(id)?.getSvgRoot().classList.remove('runs');
      for (const id of now) ws.getBlockById(id)?.getSvgRoot().classList.add('runs');
      lit = now;
      const old = pills;
      pills = new Map();
      for (const [id, { says }] of ran) {
        const block = ws.getBlockById(id);
        if (!block || block.outputConnection) continue;
        const root = block.getSvgRoot();
        const same = old.get(id)?.root === root;
        const pill = same ? old.get(id) : make(root);
        if (same) old.delete(id);
        pills.set(id, pill);
        const words = says.length > LETTERS ? `${says.slice(0, LETTERS)}…` : says;
        if (pill.text.textContent === words) continue;
        pill.text.textContent = words;
        place(id);
      }
      for (const { node } of old.values()) node.remove();
    },
    /** Whether one of them can be seen. (Of those that are gone there is nothing to see.) */
    inSight(ids) {
      const { left, top, width, height } = ws.getMetricsManager().getViewMetrics(true);
      const area = new utils.Rect(top, top + height, left, left + width);
      const here = ids.map((id) => ws.getBlockById(id)).filter(Boolean);
      return !here.length || here.some((block) => block.getBoundingRectangleWithoutChildren().intersects(area));
    },
    dispose() {
      gone = true;
      ws.removeChangeListener(onChange);
    },
  };
}
