import { useEffect, useRef, useState } from 'react';
import { composing } from '../../composition';
import { italicMark } from '../../editor/markdown/italic';
import { isComposing, isEnter, letterOf } from '../../keys';
import { t } from '../../i18n';
import { TextHistory } from './sourceHistory';
import { difference, indentLines, newLine, toggleLines, wrap } from './sourceText';

const LONG = 20000; // letters: more at once is slow to put in as typing

// Makes a change in the field the way typing does, so that input methods and the browser's own Undo know of it and
// React hears of it as of any typing. Where that can't be, as a plain change.
function put(el, { from, to, text }) {
  const next = el.value.slice(0, from) + text + el.value.slice(to);
  if (next === el.value) return;
  if (document.activeElement === el && text.length < LONG && to - from < LONG) {
    el.setSelectionRange(from, to);
    document.execCommand(text ? 'insertText' : 'delete', false, text);
    if (el.value === next) return;
  }
  const d = difference(el.value, next);
  el.setRangeText(d.text, d.from, d.to, 'end');
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

/** See useSourceEdit. `change`: changes the note's text. */
export function sourceEditing({ fieldRef, latest, liveRef, selRef, change }) {
  const history = new TextHistory();
  let making = null; // what `typed` is told about the change being made here
  let before; // the selection just before the browser's next change
  let word = 0; // counts the input method's words
  const text = () => latest.current.content;
  // Text that came from elsewhere since the last change made here isn't a step of ours.
  const catchUp = () => history.outside(text());

  const field = () => (document.activeElement === fieldRef.current ? fieldRef.current : null);
  // Where the next insert goes: the caret, the last one there was, or the end.
  const selection = () => {
    const el = field();
    const { length } = text();
    return (el ? [el.selectionStart, el.selectionEnd] : selRef.current || [length, length]).map((at) => Math.min(at, length));
  };
  const apply = (edit, { step = false, focus = true } = {}) => {
    if (!edit) return;
    const el = fieldRef.current;
    making = { step, own: true, before: selection(), after: edit.sel };
    if (el) {
      if (focus) el.focus();
      put(el, edit);
      if (field()) el.setSelectionRange(...edit.sel);
    } else {
      // The field isn't on screen: an upload ends in a checklist, say.
      const next = text().slice(0, edit.from) + edit.text + text().slice(edit.to);
      typed(next);
      change({ content: next });
    }
    making = null;
    selRef.current = edit.sel;
  };
  const typed = (next) => {
    if (making?.step) return;
    catchUp();
    history.typed(next, making || { before, word: composing() ? word : 0 });
  };
  const step = (redo) => {
    if (liveRef.current?.undo(redo)) return;
    catchUp();
    apply(history.step(redo), { step: true, focus: !!field() }); // (a tap on the button doesn't open a phone's keyboard)
  };
  const insert = (first, last = '', placeholder = '') => apply(wrap(text(), ...selection(), first, last, placeholder));

  return {
    /** Text at the caret; with `last`, the two around the selection or `placeholder` (or off, when they are there). */
    insert,
    italic() {
      const mark = italicMark(text() + t('italic'));
      insert(mark, mark, t('italic'));
    },
    /** Heading, list, quote on the selected lines: see toggleLines. */
    lines: (mark) => apply(toggleLines(text(), ...selection(), mark)),
    /** Makes the selected lines headings of this level; 0: ordinary text. */
    heading: (level) => apply(toggleLines(text(), ...selection(), level ? `${'#'.repeat(level)} ` : '', true)),
    /** Another text for the note (a table from its window, a renamed file). `sel`: where the caret goes, if there. */
    setText: (next, sel) => apply({ ...difference(text(), next), sel: sel || selection().map((at) => Math.min(at, next.length)) }, { focus: !!sel }),
    undo: () => step(false),
    redo: () => step(true),
    /** What can be taken back and brought back now. */
    get history() {
      const live = liveRef.current?.history?.();
      if (!live) catchUp();
      return live || history.state;
    },
    /** The page changed the text for the person, not through the field: from `was` to `next`. */
    changed(was, next) {
      history.outside(was);
      history.typed(next, { own: true });
    },
    /** For the field, before anything else hears of its new text. */
    typed: (e) => typed(e.target.value),
    onKeyDown(e) {
      if (isComposing(e) || e.altKey) return;
      const key = letterOf(e);
      const { value, selectionStart: a, selectionEnd: b } = e.target;
      if (e.ctrlKey || e.metaKey) {
        if (key !== 'z' && key !== 'y') return;
        e.preventDefault();
        step(e.shiftKey || key === 'y');
        return;
      }
      const edit = key === 'tab' ? indentLines(value, a, b, e.shiftKey) : isEnter(e) && !e.shiftKey && a === b ? newLine(value, a) : null;
      if (!edit) return;
      e.preventDefault();
      apply(edit);
    },
    onBeforeInput(e) {
      if (e.target !== fieldRef.current) return;
      before = [e.target.selectionStart, e.target.selectionEnd];
      // Undo from the browser's own menu, or by shaking the phone.
      if (making || !/^history/.test(e.inputType) || !e.cancelable) return;
      e.preventDefault();
      step(e.inputType === 'historyRedo');
    },
    onCompositionStart() {
      word++;
    },
  };
}

/**
 * Editing in the Markdown field (a textarea): inserting, marks for whole lines, the field's keys, undo and redo. Always
 * the same object, see sourceEditing.
 *
 * latest, change: useNoteDoc's. liveRef: while others type too, undo is the live session's (only what was typed here).
 * selRef: the field's last selection, for inserts after it lost the focus. onHistory({ undo, redo }): called when the
 * field comes on screen, and when what can be taken back changes.
 */
export function useSourceEdit({ fieldRef, latest, change, liveRef, selRef, onHistory }) {
  const changeRef = useRef(change);
  // (It reads the refs when something is typed or pressed, never while rendering.)
  // oxlint-disable-next-line react/refs
  const [source] = useState(() => sourceEditing({ fieldRef, latest, liveRef, selRef, change: (patch) => changeRef.current(patch) }));
  const said = useRef({});
  useEffect(() => {
    changeRef.current = change;
    const el = fieldRef.current;
    if (!el || !onHistory) {
      said.current = {};
      return;
    }
    const { undo, redo } = source.history;
    if (el === said.current.el && undo === said.current.undo && redo === said.current.redo) return;
    said.current = { el, undo, redo };
    onHistory({ undo, redo });
  });
  useEffect(() => {
    document.addEventListener('beforeinput', source.onBeforeInput, true);
    document.addEventListener('compositionstart', source.onCompositionStart, true);
    return () => {
      document.removeEventListener('beforeinput', source.onBeforeInput, true);
      document.removeEventListener('compositionstart', source.onCompositionStart, true);
    };
  }, [source]);
  return source;
}
