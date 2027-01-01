// Lines that run: a band over those that do just now, and at the end of each what came of it ("= 4", "No"). Whoever types takes it off: those are not the lines that ran.
import { StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, WidgetType } from '@codemirror/view';

const show = StateEffect.define();
const band = Decoration.line({ class: 'cm-runs' });

class Says extends WidgetType {
  constructor(text) {
    super();
    this.text = text;
  }
  eq(other) {
    return other.text === this.text;
  }
  toDOM() {
    const node = document.createElement('span');
    node.className = 'cm-ran';
    node.ariaHidden = 'true';
    node.textContent = this.text;
    return node;
  }
}

export const runs = StateField.define({
  create: () => Decoration.none,
  update(shown, tr) {
    for (const e of tr.effects) if (e.is(show)) return e.value;
    return tr.docChanged ? Decoration.none : shown;
  },
  provide: (field) => EditorView.decorations.from(field),
});

/** lit: the lines that run just now; ran: Map: line -> what came of it. Both only with lines that there are. */
export function showRuns(view, { lit, ran }) {
  if (!lit.length && !ran.size && !view.state.field(runs).size) return;
  const { doc } = view.state;
  const marks = [...lit.map((line) => band.range(doc.line(line).from)), ...[...ran].map(([line, says]) => Decoration.widget({ widget: new Says(says), side: 1 }).range(doc.line(line).to))];
  view.dispatch({ effects: show.of(Decoration.set(marks, true)) });
}

/** Whether one of these lines can be seen. */
export function isInSight(view, lines) {
  const { top, bottom } = view.scrollDOM.getBoundingClientRect();
  return lines.some((line) => {
    const block = view.lineBlockAt(view.state.doc.line(line).from);
    return view.documentTop + block.bottom > top && view.documentTop + block.top < bottom;
  });
}

/** Map: block's id -> the line that it begins with, of what codeOf() gives for blocks. (An `if` that shares its line with what is in it is the one of that line.) */
export function linesOf({ lines = [], heads = {} }) {
  const starts = new Map();
  for (const [i, id] of lines.entries()) if (id && !starts.has(id)) starts.set(id, i + 1);
  for (const [line, id] of Object.entries(heads)) starts.set(id, Number(line));
  return starts;
}
