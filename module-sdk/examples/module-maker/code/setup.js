// All that an editor is made of: CodeMirror's own parts, and ours around them. (There is no history in here: what is typed is part of the project, and so is Undo.)
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, indentWithTab, standardKeymap } from '@codemirror/commands';
import { javascriptLanguage } from '@codemirror/lang-javascript';
import { bracketMatching, codeFolding, foldGutter, foldKeymap, indentOnInput, indentUnit, LanguageSupport } from '@codemirror/language';
import { nextDiagnostic } from '@codemirror/lint';
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search';
import { EditorState, StateEffect, StateField } from '@codemirror/state';
import { crosshairCursor, Decoration, drawSelection, dropCursor, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers, rectangularSelection, tooltips } from '@codemirror/view';
import { t } from 'notes-kit/react';
import { checking, completing, explaining } from './assist.js';
import { cssLanguage } from './css.js';
import { phrases } from './phrases.js';
import { runs } from './runs.js';

// ---- A line that lights up for a moment: where something led to
const flash = StateEffect.define({ map: (pos, changes) => changes.mapPos(pos) });
const flashes = StateField.define({
  create: () => Decoration.none,
  update(shown, tr) {
    for (const e of tr.effects) if (e.is(flash)) return e.value == null ? Decoration.none : Decoration.set([Decoration.line({ class: 'cm-flash' }).range(tr.state.doc.lineAt(e.value).from)]);
    return shown.map(tr.changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});
/** Goes to a line (and a column, both from 1) and lights it up. */
export function showLine(view, line, column = 1) {
  const at = view.state.doc.line(Math.min(Math.max(1, line), view.state.doc.lines));
  const pos = Math.min(at.from + Math.max(0, column - 1), at.to);
  view.dispatch({ selection: { anchor: pos }, effects: [EditorView.scrollIntoView(pos, { y: 'center' }), flash.of(at.from)] });
  setTimeout(() => view.dom.isConnected && view.dispatch({ effects: flash.of(null) }), 1700);
}

const CHEVRON = (open) => `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="${open ? 'M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z' : 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z'}"/></svg>`;
const marker = (open) => {
  const node = document.createElement('span');
  node.className = `cm-fold${open ? '' : ' cm-closed'}`;
  node.innerHTML = CHEVRON(open);
  return node;
};

/**
 * world: see useEditor.js. kind: 'js' or 'css'. readOnly: to read and to copy. touch: fingers. slots: the compartments { look, wrap } with what they start with.
 */
export function extensionsFor({ world, kind, readOnly, touch, slots, panel, onUpdate }) {
  return [
    EditorState.phrases.of(phrases()),
    EditorView.contentAttributes.of({ 'aria-label': world.label(), 'aria-multiline': 'true', spellcheck: 'false', autocorrect: 'off', autocapitalize: 'off', translate: 'no', 'data-gramm': 'false', ...(readOnly ? { tabindex: '0', 'aria-readonly': 'true' } : { 'aria-description': t('Escape and then Tab leaves the code.') }) }),
    lineNumbers(),
    !touch && [codeFolding({ placeholderText: '…' }), foldGutter({ markerDOM: marker })],
    highlightActiveLine(),
    highlightActiveLineGutter(),
    drawSelection(),
    dropCursor(),
    EditorState.allowMultipleSelections.of(true),
    !touch && [rectangularSelection(), crosshairCursor()],
    EditorState.tabSize.of(2),
    indentUnit.of('  '),
    indentOnInput(),
    bracketMatching(),
    highlightSelectionMatches({ minSelectionLength: 2 }),
    kind === 'css' ? cssLanguage() : new LanguageSupport(javascriptLanguage),
    search({ top: true, createPanel: panel, scrollToMatch: (range) => EditorView.scrollIntoView(range, { y: 'center' }) }),
    flashes,
    runs,
    // (What opens stays off the edges of the window.)
    tooltips({ tooltipSpace: () => ({ left: 8, top: 8, right: innerWidth - 8, bottom: innerHeight - 8 }) }),
    slots,
    kind === 'js' && explaining(world),
    readOnly
      ? [EditorState.readOnly.of(true), touch && EditorView.editable.of(false)]
      : [closeBrackets(), kind === 'js' && [completing(world), checking(world)], keymap.of([...closeBracketsKeymap, { key: 'F8', run: nextDiagnostic }, indentWithTab])],
    keymap.of([...searchKeymap.filter((k) => !/^(?:Mod-Alt-g|Alt-g)$/.test(k.key || '')), ...defaultKeymap, ...standardKeymap, ...foldKeymap]),
    EditorView.domEventHandlers({
      // (Undo from the menu of the browser, or a phone that was shaken: ours is the one that knows.)
      beforeinput(e) {
        if (!/^history/.test(e.inputType)) return false;
        e.preventDefault();
        if (e.inputType === 'historyUndo') world.undo();
        else world.redo();
        return true;
      },
    }),
    EditorView.updateListener.of(onUpdate),
  ].flat(2).filter(Boolean);
}
