import { difference } from './sourceText';

const PAUSE = 500; // ms: what is typed without a longer rest is one step, as in the rich editor
const MOST = 500; // steps

/**
 * What was typed in the Markdown field, to take back and bring back. The browser's own list forgets everything whenever
 * text is put in from outside (a sync, someone else typing), and doesn't say whether it is empty.
 *
 * A step is one change: at `from`, `was` became `is`; `before` and `after` are the selections around it.
 */
export class TextHistory {
  constructor(text = '') {
    this.text = text;
    this.done = [];
    this.undone = [];
  }

  get state() {
    return { undo: this.done.length > 0, redo: this.undone.length > 0 };
  }

  /** The text after a change made here. `word`: the input method's word it belongs to, if any (one step, however long). */
  typed(next, { before, after, word = 0, own = false } = {}, now = Date.now()) {
    if (next === this.text) return;
    const d = difference(this.text, next);
    let step = { from: d.from, was: this.text.slice(d.from, d.to), is: d.text, before: before || [d.from, d.to], after, word, now, own };
    const last = this.done.at(-1);
    const touches = last && d.from <= last.from + last.is.length && d.to >= last.from;
    if (last && !last.own && !own && !this.undone.length && (word && last.word === word ? true : touches && now - last.now < PAUSE && !d.text.includes('\n'))) {
      const start = this.text.slice(0, last.from) + last.was + this.text.slice(last.from + last.is.length);
      const both = difference(start, next);
      step = { ...step, from: both.from, was: start.slice(both.from, both.to), is: both.text, before: last.before };
      this.done.pop();
    }
    if (step.was !== step.is) this.done.push(step);
    if (this.done.length > MOST) this.done.shift();
    this.undone = [];
    this.text = next;
  }

  /** The text was changed elsewhere: the steps move along with it, as far as it left them alone. */
  outside(next) {
    if (next === this.text) return;
    const d = difference(this.text, next);
    for (const [name, here, there] of [
      ['done', 'is', 'was'],
      ['undone', 'was', 'is'],
    ]) {
      let { from, to } = d;
      const by = d.text.length - (to - from);
      const kept = [];
      for (const step of this[name].toReversed()) {
        const end = step.from + step[here].length;
        if (from < end && to > step.from) break; // it changed what this step did
        if (to <= step.from) kept.push({ ...step, from: step.from + by, before: step.before.map((at) => at + by), after: step.after?.map((at) => at + by) });
        else {
          kept.push(step);
          from += step[there].length - step[here].length;
          to += step[there].length - step[here].length;
        }
      }
      this[name] = kept.reverse();
    }
    this.text = next;
  }

  /** Takes the last step back (`redo`: brings it back). Returns the change to make to the text, or null. */
  step(redo = false) {
    const step = (redo ? this.undone : this.done).pop();
    if (!step) return null;
    const { from, was, is } = step;
    const [here, there] = redo ? [was, is] : [is, was];
    const to = from + here.length;
    if (this.text.slice(from, to) !== here) {
      this.done = [];
      this.undone = [];
      return null;
    }
    (redo ? this.done : this.undone).push({ ...step, own: true });
    this.text = this.text.slice(0, from) + there + this.text.slice(to);
    const end = from + there.length;
    return { from, to, text: there, sel: (redo ? step.after : step.before) || [end, end] };
  }
}
