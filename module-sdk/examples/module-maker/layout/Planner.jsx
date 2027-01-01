// What the parts of the planner share: what is selected, what can be done to it, and dragging.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { commas, language, say, snack, t, trouble } from 'notes-kit/react';
import { kindOf, tileOf } from '../model/catalogue.js';
import { findPart, movePart } from '../model/project.js';
import { partBody } from '../state/parts.js';
import { useProject } from '../state/useProject.jsx';
import { addNew, copy, moveIn, moveOut, neighbour, paste, pasteAt, placeFor, remove, step } from './actions.js';
import { makeDrag } from './drag.js';
import { iconOfPart } from './icons.js';

const Place = createContext(null);
/**
 *   project, screen, parts   what is worked on
 *   selected                 the name of the part or the button in the app bar that is selected, null for the screen itself
 *   select(name)
 *   do.add(tile), .drop(what, drop), .step(name, way), .out(name), .in(name), .remove(name), .copy(name), .take(name), .cut(name), .paste(), .walk(way, from)
 *   do.keep(name)            opens the sheet that saves it as a part of one's own. Such a part (see OwnTiles) is added and dropped like the others, once do.fetch(tile) has it; then
 *                            add(tile, onFetched) gives a promise, and onFetched() runs before anything is asked
 *   drag                     see drag.js. whatIs(part): what is told to drag.grab()
 *   edit(text)               puts the cursor into the properties; text: into the words of the part, all of them selected
 */
export const usePlanner = () => useContext(Place);
export const useDragging = () => {
  const { drag } = usePlanner();
  return useSyncExternalStore(drag.onChange, () => drag.state);
};

let taken = null; // the part that was copied or cut last, for other screens and other projects, too

/** What a part says, or else what it shows, for the outline and for who can't see it. */
export function wordsOf({ type, props = {} }) {
  const shows = kindOf(type)?.props.find(({ kind }, i) => kind === 'list' || kind === 'picture' || (kind === 'sum' && !i));
  const text = props.text || props.label || props.words || props.hint || props[shows?.key] || '';
  return typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '';
}
/** What a part is: "Button". */
export const kindName = (part) => t(tileOf(part).name);

export function PlannerProvider({ children }) {
  const open = useProject();
  const { key, project, editor, change, view, setView, undo, show } = open;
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
    const notNow = (e) => void snack(trouble(e, t("That couldn't be fetched. Try again.")));
    /** One of one's own goes to(project), a place as in putPart. */
    const putOwn = async (tile, to, onFetched) => {
      const { putIn, sayNewer } = await import('./putting.js');
      return tile.isKnown ? putIn({ key, editor, show, undo }, tile, { to, run, onFetched }) : sayNewer(tile.name);
    };
    const actions = {
      fetch: (tile) => {
        import('./putting.js').catch(() => {});
        partBody(tile.own).catch(() => {});
      },
      keep: (name) => isPart(name) && import('./SavePart.jsx').then(({ openSave }) => openSave({ editor, show }, name)).catch(notNow),
      add: (tile, onFetched) => tile.own ? putOwn(tile, (p) => placeFor(p, now.current.screen, now.current.selected, tile.type), onFetched).catch(notNow) : run((p) => addNew(p, tile, placeFor(p, now.current.screen, now.current.selected, tile.type), translated), () => t('{part} was added', { part: t(tile.name) })),
      drop: (what, { inside, at, same }) => {
        const to = { screen: now.current.screen, inside: inside ?? undefined, at };
        // (Until it is here, what it goes into may be gone.)
        if (what.own) putOwn(what.own, (p) => (to.inside && !findPart(p, to.inside) ? { screen: to.screen } : to)).catch(notNow);
        else if (what.tile) run((p) => addNew(p, what.tile, to, translated), () => t('{part} was added', { part: what.label }));
        else if (same) select(what.name);
        else run((p) => ({ project: movePart(p, what.name, to), name: what.name }), () => t('{part} was moved', { part: what.label }));
      },
      step: (name, way) => isPart(name) && run((p) => step(p, name, way), (to) => place(editor.project, to)),
      out: (name) => isPart(name) && run((p) => moveOut(p, name), (to) => place(editor.project, to)),
      in: (name) => isPart(name) && run((p) => moveIn(p, name), (to) => place(editor.project, to)),
      remove: (name, { told = false } = {}) => {
        if (!isPart(name)) return;
        const { part } = findPart(editor.project, name);
        const words = t('{part} was deleted', { part: kindName(part) });
        // (On a phone the sheet goes with it, so that what is left can be seen.)
        const gone = (p) => {
          const left = remove(p, name);
          return left && told ? { ...left, name: null } : left;
        };
        if (run(gone, told ? undefined : words) && told) snack(words, { undo });
      },
      copy: (name) => isPart(name) && run((p) => copy(p, name), (to) => t('{part} was copied', { part: spoken(editor.project, to) })),
      take: (name) => {
        if (!isPart(name)) return;
        taken = findPart(editor.project, name).part;
        say(t('{part} can be pasted now', { part: kindName(taken) }));
      },
      cut: (name) => {
        actions.take(name);
        actions.remove(name);
      },
      paste: () => taken && run((p) => paste(p, taken, pasteAt(p, now.current.screen, now.current.selected, taken.type)), () => t('{part} was added', { part: kindName(taken) })),
      walk: (way, from = now.current.selected) => select(neighbour(editor.project, now.current.screen, from, way), { quiet: false }),
    };
    const drag = makeDrag({ onDrop: actions.drop });
    return { select, do: actions, drag, whatIs: (part) => ({ name: part.name, label: wordsOf(part) || kindName(part), icon: iconOfPart(part) }), edit };
  }, [change, editor, key, setView, show, undo]);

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
  return `${commas(kindName(at.part), wordsOf(at.part))}. ${place(project, name)}`;
}
function place(project, name) {
  const { path, list, index, screen } = findPart(project, name);
  const values = { n: index + 1, all: list.length };
  return path.length ? t('{n} of {all} in {part}', { ...values, part: kindName(path.at(-1)) }) : t('{n} of {all} on {screen}', { ...values, screen: project.screens[screen].title || t('the screen') });
}
