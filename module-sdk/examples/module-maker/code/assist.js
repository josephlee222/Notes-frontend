// The help while writing: the list of what can go on, what a name is (under the pointer, with F1, on a long press), and what is wrong. What it says comes from
// complete.js, about.js and check.js; here it gets into CodeMirror.
import { acceptCompletion, autocompletion, clearSnippet, completionStatus, nextSnippetField, pickedCompletion, prevSnippetField, snippet, snippetKeymap, startCompletion } from '@codemirror/autocomplete';
import { syntaxTree } from '@codemirror/language';
import { forceLinting, linter } from '@codemirror/lint';
import { StateEffect, StateField } from '@codemirror/state';
import { closeHoverTooltips, EditorView, hoverTooltip, keymap, showTooltip } from '@codemirror/view';
import { brief, cardOf, nameAt } from './about.js';
import { completionsAt } from './complete.js';
import { addImport } from './imports.js';
import { EVENTS } from '../model/catalogue.js';

/** What a place is in: 'text', 'comment' or ''. */
export function whereIs(state, pos) {
  for (let node = syntaxTree(state).resolveInner(pos, -1); node; node = node.parent) {
    if (/Comment/.test(node.name)) return 'comment';
    if (node.name === 'Interpolation') return '';
    if (node.name === 'String' || node.name === 'TemplateString') return node.from < pos ? 'text' : '';
  }
  return '';
}

// Inside quotes the name goes in by itself, and the next list opens at once.
const AGAIN = new RegExp(`^(?:part|go|reset|changes|${Object.keys(EVENTS).join('|')})\\('`);

/** Puts in what was picked, and what has to be imported for it. All of it is one step. */
function put(option, world) {
  return (view, completion, from, to) =>
    world.steps.together(() => {
      const { doc } = view.state;
      const called = doc.sliceString(to, to + 1) === '(';
      // (A name in quotes takes the place of all that is between them.)
      const end = ['part', 'screen', 'data', 'file'].includes(option.kind) && whereIs(view.state, from) === 'text' ? to + /^[^'"`\n]*/.exec(doc.sliceString(to, to + 80))[0].length : to;
      if (option.insert && !called) snippet(option.insert)(view, completion, from, end);
      else {
        const insert = option.text ?? option.label;
        view.dispatch({ changes: { from, to: end, insert }, selection: { anchor: from + insert.length }, annotations: pickedCompletion.of(completion), userEvent: 'input.complete', scrollIntoView: true });
      }
      const line = option.import && addImport(view.state.doc.toString(), ...option.import);
      if (line) view.dispatch({ changes: line, userEvent: 'input.complete' });
    });
}

/** The list. world: see useEditor.js. */
export function completing(world) {
  const source = (context) => {
    const { state, pos, explicit } = context;
    const found = completionsAt({ code: state.doc.toString(), pos, where: whereIs(state, pos), explicit, ...world.about() });
    if (!found) return null;
    return {
      from: found.from,
      validFor: found.pattern,
      options: found.options.map((option, i) => ({
        label: option.label,
        sortText: String(i).padStart(4, '0'), // (as they come in the guide and in the project)
        detail: option.detail ?? (option.entry ? brief(world.tg(option.entry.text)) : option.about ? brief(world.tg(option.about.text || '')) : undefined),
        type: option.kind,
        boost: option.boost,
        again: !!option.insert && AGAIN.test(option.insert),
        apply: put(option, world),
        ...((option.entry || option.about?.text) && world.roomy() && { info: () => cardOf(option, world.card()) }),
      })),
    };
  };
  return [
    autocompletion({ override: [source], icons: false, maxRenderedOptions: 60, activateOnCompletion: (c) => c.again, updateSyncTime: 60 }),
    // (Tab takes what is chosen in the list; without one it goes to the next gap, and else it indents.)
    snippetKeymap.of([{ key: 'Tab', run: (view) => acceptCompletion(view) || nextSnippetField(view), shift: prevSnippetField }, { key: 'Escape', run: clearSnippet }]),
    keymap.of([{ key: 'Tab', run: acceptCompletion }, { key: 'Mod-.', run: startCompletion }]),
  ];
}

// ---- What is this?

const explain = StateEffect.define(); // a place, or null
function tooltipAt(state, pos, world, short = false) {
  const found = nameAt({ code: state.doc.toString(), pos, where: whereIs(state, pos), ...world.about() });
  if (!found) return null;
  const card = world.card();
  // (Once the guide is open at it, the card has done its work.)
  const onGuide = (view) => (id) => (hide(view), card.onGuide(id));
  return { pos: found.from, end: found.to, above: true, create: (view) => ({ dom: cardOf(found.option, { ...card, short, onGuide: onGuide(view) }) }) };
}
const explained = (world, held) =>
  StateField.define({
    create: () => null,
    update(shown, tr) {
      for (const e of tr.effects) if (e.is(explain)) return e.value == null ? null : tooltipAt(tr.state, e.value, world);
      return shown && (tr.docChanged || (tr.selection && Date.now() > held.until)) ? null : shown;
    },
    provide: (field) => showTooltip.from(field),
  });
/** Says what the name at the cursor is. False when nobody knows. */
export function whatIsThis(view, world, pos = view.state.selection.main.head) {
  if (!tooltipAt(view.state, pos, world)) return false;
  view.dispatch({ effects: [explain.of(pos), closeHoverTooltips] });
  return true;
}
const hide = (view) => view.dispatch({ effects: [explain.of(null), closeHoverTooltips] });

const LONG = 550; // ms
/**
 * A finger that stays on a word asks what it is. (The browser chooses the word at the same time, so nothing is taken from it.)
 * held: { until }: a new selection closes the card, but not before then. The browser sets one when the finger comes, and maybe one when it goes.
 */
function longPress(world, held) {
  let timer = 0;
  const stop = () => {
    clearTimeout(timer);
    if (held.until === Infinity) held.until = Date.now() + 500;
  };
  return EditorView.domEventHandlers({
    touchstart(e, view) {
      stop();
      if (e.touches.length !== 1) return;
      const { clientX: x, clientY: y } = e.touches[0];
      timer = setTimeout(() => {
        const pos = view.posAtCoords({ x, y });
        if (pos != null && whatIsThis(view, world, pos)) held.until = Infinity;
      }, LONG);
    },
    touchmove: stop,
    touchend: stop,
    touchcancel: stop,
  });
}
export function explaining(world) {
  const held = { until: 0 };
  const field = explained(world, held);
  return [
    field,
    hoverTooltip((view, pos, side) => {
      if (view.state.field(field) || completionStatus(view.state)) return null; // (One card is enough.)
      const found = tooltipAt(view.state, pos, world, true);
      if (!found || (found.pos === pos && side < 0) || (found.end === pos && side > 0)) return null;
      return found;
    }, { hoverTime: 500, hideOnChange: true }),
    longPress(world, held),
    keymap.of([
      { key: 'F1', preventDefault: true, run: (view) => whatIsThis(view, world) || (world.nothing(), true) },
      { key: 'Escape', run: (view) => !!view.state.field(field) && (hide(view), true) },
    ]),
  ];
}

// ---- What is wrong

/** What the checks go by is different now: look again. */
export const recheck = (view) => {
  view.dispatch({ effects: changedAround.of(null) });
  forceLinting(view);
};
const changedAround = StateEffect.define();
const choosing = (state) => completionStatus(state) === 'active';
export const checking = (world) =>
  linter(
    async (view) => {
      const { checkCode } = await import('./check.js');
      const code = view.state.doc.toString();
      // (While a name is being chosen from the list nothing is said about the letters that are there of it.)
      const typing = choosing(view.state) ? view.state.selection.main.head : -1;
      return checkCode(code, world.about()).filter(({ from, to }) => to !== typing || to - from > 60).map(({ from, to, severity, message, fix, more = [] }) => ({
        from,
        to,
        severity,
        message,
        actions: [fix, ...more].filter(Boolean).map((one) => ({ name: one.label, apply: (v) => mend(v, one, world) })),
      }));
    },
    { delay: 600, needsRefresh: (update) => (choosing(update.startState) && !choosing(update.state)) || update.transactions.some((tr) => tr.effects.some((e) => e.is(changedAround))) },
  );
/** Does what puts it right. */
export function mend(view, { changes, run }, world) {
  if (run) return world.change(run);
  return world.steps.together(() => view.dispatch({ changes, userEvent: 'input.fix' }));
}
