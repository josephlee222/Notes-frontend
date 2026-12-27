// What was done to a checklist here, to take it back and do it again. The browser's own undo knows nothing about rows that
// come and go, and forgets a field's text as soon as something else changes it.
import { composing } from '../../composition';
import { lineEdits, rebase } from '../../merge';
import { read, write } from './model';

const PAUSE = 1000; // ms between two keys that still belong to one step
const KEEP = 200; // steps

export class History {
  past = [];
  future = [];

  /** One step from the list `was` to the list `now`. typing: the key of the item, when it is typing in one.
   *  caret: where it was, { key, start, end }, for when the step is taken back; then: where it went, for when it is
   *  brought back. */
  add(was, now, typing, caret, then) {
    const last = this.past[this.past.length - 1];
    const goes = typeof typing === 'string' && !this.future.length && last?.typing === typing && last.now === was && (composing() || Date.now() - last.at < PAUSE);
    if (goes) Object.assign(last, { now, at: Date.now() });
    else this.past.push({ was, now, typing, caret, then, at: Date.now() });
    if (this.past.length > KEEP) this.past.shift();
    this.future = [];
  }

  /** { list, caret }: the list without the last step (redo: with it again) and where the caret was before (after) it, if
   *  that is known. null when there is none. What came from elsewhere since then stays. */
  go(list, redo) {
    const [from, to] = redo ? [this.future, this.past] : [this.past, this.future];
    const step = from.pop();
    if (!step) return null;
    to.push({ ...step, typing: null });
    const [a, b] = redo ? [step.was, step.now] : [step.now, step.was];
    const caret = redo ? step.then : step.caret;
    return { caret, list: write(a) === write(list) ? b : read(rebase(write(a), write(b), write(list), lineEdits), list.items) };
  }

  get state() {
    return { undo: this.past.length > 0, redo: this.future.length > 0 };
  }
}
