// The editor of one file, tied to the project: what is typed goes into it, and what changes in it from elsewhere (Undo, a part that gets another name) comes back in as
// small changes, so that the cursor and what is folded stay.
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { diagnosticCount, forEachDiagnostic } from '@codemirror/lint';
import { Annotation, Compartment, EditorState, Transaction } from '@codemirror/state';
import { EditorView, placeholder } from '@codemirror/view';
import { useTheme } from '@mui/material/styles';
import { snack, t } from 'notes-kit/react';
import { setFile, setLogic } from '../model/project.js';
import { recheck } from './assist.js';
import { codeIn } from './files.js';
import { lookFor } from './look.js';
import { memoryOf, remember } from './memory.js';
import { loadGuide } from './names.js';
import { extensionsFor } from './setup.js';
import { makeSteps } from './steps.js';
import { changesBetween } from './text.js';
import { wrapping } from './wrap.js';

const External = Annotation.define(); // a change that came from the project
/** A thing that can be listened to: what shows under the editor, without drawing all of it again at each key. */
function makeStore(first) {
  const listeners = new Set();
  const it = {
    value: first,
    set(value) {
      it.value = value;
      listeners.forEach((fn) => fn());
    },
    get: () => it.value,
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
  };
  return it;
}

let words = null; // the guide's words in the language of now
const same = (text) => text;
/** The guide's data and its words, once they are there. */
async function readGuide() {
  const [guide, tg] = await Promise.all([loadGuide(), import('../guide/words.js').then(async (w) => (await w.loadGuideWords?.(), w.tg), () => null)]);
  words = tg;
  return guide;
}

/**
 * useEditor({ open, name, readOnly, touch, wrap, hint, onGuide }) gives { host: a ref for the element it goes in, view, status, panel, world }.
 *   open      what useProject() gives; name: what is edited; hint: () => element, for a file with nothing in it
 *   status    a store: { at, line, column, chosen, problems: [{ from, to, severity, message, actions }], empty }
 *   panel     the element that the search goes in while it is open, or null
 */
export function useEditor({ open, name, readOnly, touch, wrap, hint, onGuide }) {
  const host = useRef(null);
  const theme = useTheme();
  const [made, setMade] = useState(null); // { view, world }
  const [panel, setPanel] = useState(null);
  const [status] = useState(() => makeStore({ at: 0, line: 1, column: 1, chosen: 0, problems: [], empty: false }));
  const [slots] = useState(() => ({ look: new Compartment(), wrap: new Compartment() }));
  const now = useRef(null);
  useLayoutEffect(() => {
    now.current = { open, theme, onGuide };
  });
  const startLook = useEffectEvent(() => [lookFor(theme, { touch }), wrap]);
  const startHint = useEffectEvent(() => hint?.());

  useLayoutEffect(() => {
    const { editor, key } = now.current.open;
    const kind = name.endsWith('.css') ? 'css' : /\.(?:json|html)$/.test(name) ? 'other' : 'js';
    const isFile = name.includes('.');
    let guide = null;
    let text = codeIn(editor.project, name);
    const world = {
      steps: makeSteps(),
      about: () => ({ project: editor.project, name, guide }),
      tg: (english) => (words || same)(english),
      roomy: () => innerWidth > 720,
      card: () => ({ mode: now.current.theme.palette.mode, tg: world.tg, onGuide: now.current.onGuide }),
      change: (run) => now.current.open.change(run),
      undo: () => now.current.open.undo(),
      redo: () => now.current.open.redo(),
      nothing: () => snack(t('Put the cursor on a name of kit.js, a part or data to read what it is.')),
      label: () => t('Code of {name}', { name: isFile ? name : `${name}.js` }),
    };
    const write = (update) => {
      let step = null;
      for (const tr of update.transactions) {
        if (!tr.docChanged) continue;
        // (Enter is only 'input'; what was pasted or picked is a step of its own.)
        const event = tr.isUserEvent('input.type') || tr.annotation(Transaction.userEvent) === 'input' ? 'type' : tr.isUserEvent('delete') ? 'delete' : 'other';
        let [from, to, put] = [Infinity, 0, ''];
        tr.changes.iterChanges((a, b, c, d, inserted) => ([from, to, put] = [Math.min(from, a), Math.max(to, event === 'type' ? update.state.selection.main.head : d), put + inserted.toString()]));
        step = world.steps.next({ kind: event, from, to, text: put });
      }
      text = update.state.doc.toString();
      const mine = text;
      now.current.open.change((p) => (isFile ? setFile(p, name, mine) : setLogic(p, name, { use: 'code', text: mine })), { merge: `code ${name} ${step}` });
    };
    const tell = ({ state }) => {
      const { main } = state.selection;
      const line = state.doc.lineAt(main.head);
      const problems = [];
      if (diagnosticCount(state)) forEachDiagnostic(state, (d, from, to) => problems.push({ ...d, from, to, line: state.doc.lineAt(from).number }));
      status.set({ at: main.head, line: line.number, column: main.head - line.from + 1, chosen: main.to - main.from, problems, empty: !state.doc.length });
    };
    const was = memoryOf(key).places[name];
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: text,
        selection: was && { anchor: Math.min(was.anchor, text.length), head: Math.min(was.head, text.length) },
        extensions: extensionsFor({
          world,
          kind,
          readOnly,
          touch,
          slots: [slots.look.of(startLook()[0]), slots.wrap.of(startLook()[1] ? wrapping : []), placeholder(() => startHint() || document.createElement('span'))],
          panel: () => {
            const dom = document.createElement('div');
            return { dom, top: true, mount: () => setPanel(dom), destroy: () => setPanel(null) };
          },
          onUpdate(update) {
            if (update.docChanged && !update.transactions.every((tr) => !tr.docChanged || tr.annotation(External))) write(update);
            if (update.docChanged || update.selectionSet || update.transactions.some((tr) => tr.effects.length)) tell(update);
          },
        }),
      }),
      scrollTo: was?.scroll,
    });
    tell(view);
    setMade({ view, world });

    // Where there is less room all at once (a phone's keyboard opens, a row with a problem comes) the line with the cursor stays in sight.
    let tall = host.current.clientHeight;
    const seen = new ResizeObserver(([{ contentRect }]) => {
      if (contentRect.height < tall && view.hasFocus) view.dispatch({ effects: EditorView.scrollIntoView(view.state.selection.main.head, { yMargin: 12 }) });
      tall = contentRect.height;
    });
    seen.observe(host.current);

    // What the project says now. (What was typed here is there already.)
    let around = editor.project;
    const stop = editor.onChange(() => {
      const { project } = editor;
      const next = codeIn(project, name);
      if (next !== text) {
        const changes = changesBetween(text, next);
        text = next;
        // (The cursor goes to what was undone, as in every editor.)
        const last = changes.at(-1);
        const before = changes.slice(0, -1).reduce((sum, c) => sum + c.insert.length - (c.to - c.from), 0);
        view.dispatch({ changes, annotations: External.of(true), ...(!readOnly && view.hasFocus && { selection: { anchor: last.from + before + last.insert.length }, scrollIntoView: true }) });
      }
      if (!readOnly && kind === 'js' && (project.data !== around.data || project.screens !== around.screens || project.files !== around.files || project.network !== around.network || project.logic.shared !== around.logic.shared) && !isOnly(project, around, name)) recheck(view);
      around = project;
    });
    if (kind === 'js') {
      readGuide().then((found) => {
        guide = found;
        if (view.dom.isConnected && !readOnly) recheck(view);
      }, () => {});
    }
    return () => {
      const { anchor, head } = view.state.selection.main;
      remember(key, { places: { ...memoryOf(key).places, [name]: { anchor, head, scroll: view.scrollSnapshot() } } });
      stop();
      seen.disconnect();
      view.destroy();
      setMade(null);
      setPanel(null);
    };
  }, [name, readOnly, touch, slots, status]);

  const { view } = made || {};
  useEffect(() => void view?.dispatch({ effects: slots.look.reconfigure(lookFor(theme, { touch })) }), [view, theme, touch, slots]);
  useEffect(() => void view?.dispatch({ effects: slots.wrap.reconfigure(wrap ? wrapping : []) }), [view, wrap, slots]);
  return { host, view, world: made?.world, status, panel };
}
/** Whether nothing but this file itself changed. */
const isOnly = (a, b, name) => a.data === b.data && a.screens === b.screens && a.network === b.network && a.files !== b.files && name in a.files && a.files[name] !== b.files[name];
