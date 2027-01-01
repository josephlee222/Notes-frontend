// @vitest-environment jsdom
// What is put at the blocks when they run. The blocks here are only as much of one as that needs: nothing is drawn without a browser.
import { renderManagement, utils } from 'blockly/core';
import { beforeEach, expect, it, vi } from 'vitest';
import { makeLights } from './lights.js';

const SVG = 'http://www.w3.org/2000/svg';
let ws;
let blocks;
const block = (id, { width = 100, value = false, top = 0, field = 0 } = {}) => {
  const root = document.createElementNS(SVG, 'g');
  const label = document.createElementNS(SVG, 'g');
  label.setAttribute('transform', `translate(8, ${10 + field})`);
  return (blocks[id] = {
    width,
    outputConnection: value ? {} : null,
    getSvgRoot: () => root,
    pathObject: { svgPath: { getBBox: () => ({ x: 0, y: 0, width: blocks[id].width, height: 48 }) } },
    inputList: [{ fieldRow: [{ getSvgRoot: () => label, getSize: () => ({ height: 20 }) }] }],
    getBoundingRectangleWithoutChildren: () => new utils.Rect(top, top + 48, 0, width),
  });
};
const pill = (id) => blocks[id].getSvgRoot().querySelector('.ran');
const runs = (id) => blocks[id].getSvgRoot().classList.contains('runs');
const ran = (said) => new Map(Object.entries(said).map(([id, says]) => [id, { says }]));
const drawn = () => new Promise((done) => setTimeout(done));

beforeEach(() => {
  blocks = {};
  window.SVGElement.prototype.getComputedTextLength = () => 30;
  vi.spyOn(renderManagement, 'finishQueuedRenders').mockResolvedValue();
  ws = { getBlockById: (id) => blocks[id] || null, addChangeListener: (fn) => (ws.tell = fn), removeChangeListener: vi.fn(), getMetricsManager: () => ({ getViewMetrics: () => ({ left: 0, top: 0, width: 300, height: 200 }) }) };
});

it('goes around those that run, and only while they do', () => {
  block('a');
  block('b');
  const lights = makeLights(ws);
  lights.show({ lit: new Set(['a', 'gone']) });
  expect([runs('a'), runs('b')]).toEqual([true, false]);
  lights.show({ lit: new Set(['b']) });
  expect([runs('a'), runs('b')]).toEqual([false, true]);
  lights.show({});
  expect([runs('a'), runs('b')]).toEqual([false, false]);
});
it('says beside a block what came of it, as high as its first line, and not in the gap of another', async () => {
  block('a', { field: 4 });
  block('sum', { value: true });
  const lights = makeLights(ws);
  lights.show({ ran: ran({ a: '= 4', sum: '= 2' }) });
  await drawn();
  expect(pill('a').textContent).toBe('= 4');
  expect(pill('a').getAttribute('transform')).toBe('translate(111, 11)');
  expect(pill('a').getAttribute('aria-hidden')).toBe('true');
  expect(pill('sum')).toBe(null);
  const same = pill('a');
  lights.show({ ran: ran({ a: '= 5' }) });
  expect(pill('a')).toBe(same);
  expect(same.textContent).toBe('= 5');
  lights.show({ ran: ran({ a: `= “${'long '.repeat(20)}”` }) });
  expect(pill('a').textContent).toHaveLength(29);
  lights.show({});
  expect(pill('a')).toBe(null);
});
it('moves along when its block gets wider, and comes back after the blocks were put in anew', async () => {
  block('a');
  const lights = makeLights(ws);
  const now = { lit: new Set(['a']), ran: ran({ a: 'Yes' }) };
  lights.show(now);
  await drawn();
  blocks.a.width = 160;
  ws.tell({ type: 'change' });
  await drawn();
  expect(pill('a').getAttribute('transform')).toBe('translate(171, 7)');
  block('a');
  lights.show(now);
  expect([runs('a'), pill('a').textContent]).toEqual([true, 'Yes']);
});
it('knows whether any of them can be seen', () => {
  block('a', { top: 500 });
  block('b', { top: 100 });
  const { inSight } = makeLights(ws);
  expect([inSight(['a']), inSight(['a', 'b']), inSight(['gone'])]).toEqual([false, true, true]);
});
