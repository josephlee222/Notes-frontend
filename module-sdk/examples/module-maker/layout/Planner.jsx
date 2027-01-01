// What the parts of the planner share: what is selected, what can be done to it, and dragging.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { commas, language, say, snack, t } from 'notes-kit/react';
import { kindOf } from '../model/catalogue.js';
import { findPart, movePart } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { addNew, copy, moveIn, moveOut, neighbour, paste, placeFor, remove, step } from './actions.js';
import { makeDrag } from './drag.js';
import { iconOfPart } from './icons.js';

const Place = createContext(null);
/**
 *   project, screen, parts   what is worked on
 *   selected                 the name of the part or the button in the app bar that is selected, null for the screen itself
 *   select(name)
 *   do.add(type), .drop(what, drop), .step(name, way), .out(name), .in(name), .remove(name), .copy(name), .take(name), .cut(name), .paste(), .walk(way, from)
 *   drag                     see drag.js. whatIs(part): what is told to drag.grab()
 *   edit(text)               puts the cursor into the properties; text: into the words of the part, all of them selected
 */
export const usePlanner = () => useContext(Place);
export const useDragging = () => {
  const { drag } = usePlanner();
  return useSyncExternalStore(drag.onChange, () => drag.state);
};

let taken = null; // the part that was copied or cut last, for other screens and other projects, too

/** What a part says, for the outline and for who can't see it. */
export function wordsOf({ type, props = {} }) {
  const text = props.text || props.label || props.words || props.hint || (type === 'list' ? props.items : type === 'progress' ? props.value : type === 'chart' ? props.values : props.from) || '';
  return typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '';
}
export const kindName = (type) => t(kindOf(type)?.name || type);

export function PlannerProvider({ children }) {
  const open = useProject();
  const { project, editor, change, view, setView, undo } = open;
  const { screen } = view;
  const { parts, bar } = project.screens[screen];
  const isThere = (name) => !!name && (bar.some((b) => b.name === name) || findPart(project, name)?.screen === screen);
  const selected = isThere(view.part) ? view.part : null;

  const now = useRef({ screen, selected });
  useLayoutEffect(() => void (now.current = { screen, selected }));

  // oxlint-disable-next-line react/refs -- what is in it is only read when something is pressed
  const value = useMemo(() => {
    const select = (name, { quiet = true } = {}) => {
      setView({ part: name ?? null });
      if (!quiet) say(name ? spoken(editor.project, name) : t('Nothing is selected'));
    };
    /** fn(project) gives { project, name }: one step, and then that is selected. */
    const run = (fn, words) => {
      const before = editor.project;
      const done = fn(before);
      if (!done) return false;
      if (done.project !== before) change(done.project);
      setView({ part: done.name ?? null });
      if (words) say(typeof words === 'function' ? words(done.name) : words);
      return done.project !== before;
    };
    const isPart = (name) => !!name && !!findPart(editor.project, name);
    const translated = (text) => (language() === editor.project.language ? t(text) : text);
    const actions = {
      add: (type) => run((p) => addNew(p, type, placeFor(p, now.current.screen, now.current.selected, type), translated), () => t('{part} was added', { part: kindName(type) })),
      drop: (what, { inside, at, same }) => {
        const to = { screen: now.current.screen, inside: inside ?? undefined, at };
        if (what.type) run((p) => addNew(p, what.type, to, translated), () => t('{part} was added', { part: kindName(what.type) }));
        else if (same) select(what.name);
        else run((p) => ({ project: movePart(p, what.name, to), name: what.name }), () => t('{part} was moved', { part: what.label }));
      },
      step: (name, way) => isPart(name) && run((p) => step(p, name, way), (to) => place(editor.project, to)),
      out: (name) => isPart(name) && run((p) => moveOut(p, name), (to) => place(editor.project, to)),
      in: (name) => isPart(name) && run((p) => moveIn(p, name), (to) => place(editor.project, to)),
      remove: (name, { told = false } = {}) => {
        if (!isPart(name)) return;
        const { part } = findPart(editor.project, name);
        const words = t('{part} was deleted', { part: kindName(part.type) });
        // (On a phone the sheet goes with it, so that what is left can be seen.)
        run((p) => (told ? { ...remove(p, name), name: null } : remove(p, name)), told ? undefined : words);
        if (told) snack(words, { undo });
      },
      copy: (name) => isPart(name) && run((p) => copy(p, name), (to) => t('{part} was copied', { part: spoken(editor.project, to) })),
      take: (name) => {
        if (!isPart(name)) return;
        taken = findPart(editor.project, name).part;
        say(t('{part} can be pasted now', { part: kindName(taken.type) }));
      },
      cut: (name) => {
        actions.take(name);
        actions.remove(name);
      },
      paste: () => taken && run((p) => paste(p, taken, pasteAt(p, now.current.screen, now.current.selected)), () => t('{part} was added', { part: kindName(taken.type) })),
      walk: (way, from = now.current.selected) => select(neighbour(editor.project, now.current.screen, from, way), { quiet: false }),
    };
    const drag = makeDrag({ onDrop: actions.drop });
    return { select, do: actions, drag, whatIs: (part) => ({ name: part.name, label: wordsOf(part) || kindName(part.type), icon: iconOfPart(part.type) }), edit };
  }, [change, editor, setView, undo]);

  useEffect(() => {
    // (A finger that drags must not scroll the page. Only a listener that is there from the start of the touch can say so.)
    const hold = (e) => value.drag.state && e.cancelable && e.preventDefault();
    document.addEventListener('touchmove', hold, { passive: false });
    return () => {
      document.removeEventListener('touchmove', hold);
      value.drag.cancel();
    };
  }, [value]);

  return <Place value={useMemo(() => ({ ...value, project, screen, parts, bar, selected }), [value, project, screen, parts, bar, selected])}>{children}</Place>;
}

/** (Beside what is selected, and not into it: pasting twice would put the second into the first.) */
function pasteAt(project, screen, name) {
  const at = name && findPart(project, name);
  if (at?.screen !== screen) return { screen };
  return at.part.parts && !at.part.parts.length ? placeFor(project, screen, name) : { screen, inside: at.path.at(-1)?.name, at: at.index + 1 };
}
let from = null; // what had the focus before the properties got it
function edit(text = false) {
  const panel = document.querySelector('[data-properties]');
  if (document.activeElement.tabIndex >= 0 && !panel?.contains(document.activeElement)) from = document.activeElement;
  const field = (text && panel?.querySelector('[data-words] :is(input, textarea)')) || panel?.querySelector('[data-fields] :is(input:not([type=checkbox]), textarea, [role=combobox], [role=radio][aria-checked=true])') || panel?.querySelector('[data-fields] :is(button, input)');
  field?.focus();
  if (!field?.select) return;
  if (text) field.select();
  else field.setSelectionRange(field.value.length, field.value.length); // (to go on writing)
}
/** The way back from edit(): to the canvas, or the outline. */
export const leaveEdit = () => (from?.isConnected ? from : document.querySelector('[data-canvas]'))?.focus();
/** "Button, Add a glass. 1 of 2 in Row" */
function spoken(project, name) {
  const at = findPart(project, name);
  if (!at) return name;
  return `${commas(kindName(at.part.type), wordsOf(at.part))}. ${place(project, name)}`;
}
function place(project, name) {
  const { path, list, index, screen } = findPart(project, name);
  const values = { n: index + 1, all: list.length };
  return path.length ? t('{n} of {all} in {part}', { ...values, part: kindName(path.at(-1).type) }) : t('{n} of {all} on {screen}', { ...values, screen: project.screens[screen].title || t('the screen') });
}
