// What is typed goes into the history of the project, and that is where Undo takes it back from: so it has to be cut into steps of a size that people expect. A word
// or a line is one, and so is what was deleted at once, or put in from the list. (A pause ends a step too; the history sees to that.)
export function makeSteps() {
  let number = 0;
  let last = null; // { kind, at }: what was done last, and where that ended
  let held = 0;
  return {
    /** The name of the step that this change belongs to. kind: 'type', 'delete' or 'other'; from: where it began; to: where it ended; text: what went in. */
    next({ kind, from, to, text = '' }) {
      const goesOn = held ? held > 1 : kind !== 'other' && last?.kind === kind && (kind === 'type' ? last.at === from : Math.abs(last.at - from) <= 1) && !last.ends;
      if (held) held = 2;
      if (!goesOn) number++;
      // (A new line ends a step: the next one is for what is written on it.)
      last = { kind, at: to, ends: kind === 'other' || text.includes('\n') };
      return String(number);
    },
    /** All that fn changes is one step. */
    together(fn) {
      if (held) return fn();
      held = 1;
      try {
        return fn();
      } finally {
        held = 0;
        last = null;
      }
    },
  };
}
