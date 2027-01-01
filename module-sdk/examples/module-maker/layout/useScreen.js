// The screen on the canvas, drawn by the same code that draws it in the module (made/screen.js), in a shadow root. It follows the project, and says where its parts are.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { begin, data } from '../made/data.js';
import { now } from '../made/now.js';
import '../made/parts/more.js';
import { makeScreen } from '../made/screen.js';
import { wordsIn } from '../made/words.js';
import { animate, t } from 'notes-kit/react';
import { placeOfScreen } from '../model/project.js';
import { styles } from './looks.js';
import { elementsIn, measure, movesOf } from './measure.js';
import { givenTo, sampleNote, sampleNotes, samplesOf } from './samples.js';

const SLOTS = { page: 'page', block: 'codeblock', panel: 'panel', action: 'note_action' };
const MOVE = { duration: 180 };

/** The shadow root with the styles in it: { body, main }. */
function open(host) {
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  const style = Object.assign(document.createElement('style'), { textContent: styles() });
  const [body, main] = ['body', 'main'].map((name) => Object.assign(document.createElement('div'), { className: name }));
  body.append(main);
  // (What is drawn here is a picture of the screen: nothing in it takes the focus or is read out. That is what the outline is for.)
  body.inert = true;
  root.replaceChildren(style, body);
  return { body, main };
}
const shapeOf = (parts) => parts.map((p) => (p.parts ? `${p.name}(${shapeOf(p.parts)})` : p.name)).join();

/**
 * const { host, layer, boxes } = useScreen(project, name, { mode, layoutKey, panes }): host and layer are refs for two elements that lie over each other; boxes is what measure() gave last
 * (null before it is there), new whenever anything moved.
 */
export function useScreen(project, name, { mode, layoutKey, panes }) {
  const host = useRef(null);
  const layer = useRef(null);
  const it = useRef({ screen: null, name: '', shape: '', data: null, gliding: null, project, panes });
  const [boxes, setBoxes] = useState(null);
  const last = useRef(null);
  useLayoutEffect(() => void Object.assign(it.current, { project, panes })); // (before all that is done with it below)
  const { parts } = project.screens[name];
  const place = placeOfScreen(project, name);

  const world = useMemo(
    () => ({
      design: true,
      data,
      canChange: () => true,
      file: (path) => (path.startsWith('pictures/') ? it.current.project.pictures[path.slice(9)] : '') || path,
      wordFor: (text) => wordsIn(it.current.project.language)[text],
      samples: (items) => samplesOf(it.current.project, items),
      notes: ({ limit }) => ({ notes: sampleNotes(limit), ready: true, error: '' }),
      paneOf: (tabs) => it.current.panes[tabs],
      press() {},
      edited() {},
      happened() {},
      open() {},
    }),
    [],
  );

  const read = () => {
    const { screen, gliding } = it.current;
    if (!screen || !layer.current) return null;
    // (While parts are on their way, where they are isn't where they belong.)
    gliding?.stop();
    const next = measure(screen.el, it.current.project.screens[it.current.name].parts, layer.current);
    last.current = next;
    setBoxes(next);
    return next;
  };

  useLayoutEffect(() => {
    const own = open(host.current);
    it.current = { ...it.current, ...own, screen: null, data: null };
    const seen = new ResizeObserver(() => it.current.screen && !it.current.gliding && read());
    seen.observe(own.main);
    own.main.addEventListener('scroll', () => it.current.screen && !it.current.gliding && read(), true); // (tabs that don't all fit)
    return () => {
      seen.disconnect();
      it.current.screen?.remove();
      it.current.screen = null;
    };
  }, []);

  useLayoutEffect(() => {
    const state = it.current;
    state.body.dataset.theme = mode;
    state.body.dataset.slot = SLOTS[place];
    state.body.dataset.wide = String(!!project.screens[name].wide);
    state.main.style.setProperty('--empty', JSON.stringify(t('Put parts in here')));
    state.main.style.setProperty('--area', JSON.stringify(t('Room for your code')));
    // (The data of a module is one for all of its page: here it is that of the project that is open, as it is at first.)
    if (state.data !== project.data) begin(project.data);
    state.data = project.data;
    now.screen = name;
    now.given = givenTo(project, name)?.sample;
    now.note = place === 'panel' || place === 'action' ? sampleNote() : undefined;
    const shape = shapeOf(parts);
    const isNew = state.name !== name || !state.screen;
    const before = !isNew && state.shape !== shape ? last.current : null;
    Object.assign(state, { name, shape });
    if (isNew) {
      state.screen?.remove();
      state.screen = makeScreen(parts, world);
      state.main.replaceChildren(state.screen.el);
    } else state.screen.update(parts);
    state.screen.el.toggleAttribute('data-empty', !parts.length);
    const after = read();
    if (before && after) {
      const going = glide(elementsIn(state.screen.el), movesOf(before, after));
      state.gliding = going;
      going.done.then(() => state.gliding === going && ((state.gliding = null), it.current.screen && read()));
    }
  }, [project, name, parts, place, mode, world, panes]);

  // (The frame around it is wider or narrower now.)
  useEffect(() => void read(), [layoutKey]);
  return { host, layer, boxes, read, now: last };
}

/** What moved glides to its new place, and what is new comes in: { done, stop() }. */
function glide(nodes, moves) {
  const all = moves.flatMap(({ name, x, y }) => {
    const node = nodes.get(name);
    if (!node) return [];
    if (x == null) return [animate(node, [{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'none' }], MOVE)];
    const by = node.offsetWidth ? node.getBoundingClientRect().width / node.offsetWidth : 1; // (the canvas may be drawn smaller)
    return [animate(node, [{ transform: `translate(${x / by}px, ${y / by}px)` }, { transform: 'none' }], MOVE)];
  });
  return { done: Promise.all(all), stop: () => all.forEach((a) => a.animation?.cancel()) };
}
