// What goes on with an AI app, from the request to the last answer: what was asked for, and the files that came. It outlives its window. And it is kept in the storage, as phones throw a page away
// when somebody goes to another app: in one entry, as one waits for one answer at a time.
import { storage } from 'notes-sdk';
import { kept } from 'notes-kit';
import { HEAD } from './format.js';

const MOST = 100 * 1024; // letters of an answer: a longer one isn't kept
/** { of, wish, places, languages, fix, had, more, sent, at }, or null. (Who is done with one leaves the one that another window waits for.) */
export const waiting = kept('describe', null, { merge: (mine, theirs, before) => mine ?? (theirs?.at === before?.at ? null : theirs), store: storage });

/** At first. step: 'ask' or 'answer'; fix: what isn't right is to be put right, too; text: what is in the field for the answer; had: { files, gone, cut } of the answers until now, which the next
 *  one is laid over; more: that was asked for, to put them right or for what is missing (laid.js); sent: what the files were like when they were sent (prints.js), for a change. */
const FIRST = { step: 'ask', wish: '', fix: false, text: '', had: null, more: false, sent: null };

/** Whether this text is another answer, and not the same one in which something was put right by hand. */
function isOther(before, now) {
  const many = Math.min(before.length, now.length);
  let start = 0;
  while (start < many && before[start] === now[start]) start++;
  let end = 0;
  while (end < many - start && before.at(-1 - end) === now.at(-1 - end)) end++;
  return start + end < Math.max(before.length, now.length) / 2 || (before.includes(HEAD) && !now.includes(HEAD));
}

const talks = new Map();
/** The one about this project, or about a new module (of: null). first: what is chosen at the beginning: { places, languages }. */
export async function talkOf(of, first) {
  if (!waiting.ready) await waiting.load().catch(() => {}); // (without it, one begins anew)
  if (!talks.has(of)) talks.set(of, makeTalk(of, first));
  return talks.get(of);
}

/** { state, onChange(fn), set(fields), asked(sent), came(all, text), goOn(all), end() } */
function makeTalk(of, first) {
  const listeners = new Set();
  const begun = { ...FIRST, ...first };
  const was = waiting.value?.of === of ? waiting.value : null;
  let last = null; // the answer that was read last: { all, text }
  const keep = (what) => {
    const { wish, places, languages, fix, had, more, sent } = { ...it.state, ...what };
    const isLong = had && JSON.stringify(had).length > MOST;
    waiting.set({ of, wish, places, languages, fix, had: isLong ? null : had, more: more && !isLong, sent, at: Date.now() });
    waiting.flush().catch(() => {}); // (who goes to another app is gone at once)
  };
  const it = {
    state: was ? { ...begun, ...Object.fromEntries(Object.keys(begun).filter((key) => was[key] != null).map((key) => [key, was[key]])), step: 'answer' } : begun,
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    set(what) {
      const isNext = last && !!what.text?.trim() && isOther(last.text, what.text);
      it.state = { ...it.state, ...(isNext && { had: last.all }), ...what };
      listeners.forEach((fn) => fn());
    },
    /** The request is on the clipboard: what came before is about another one. */
    asked(sent = null) {
      last = null;
      it.set({ step: 'answer', text: '', had: null, more: false, sent });
      keep();
    },
    /** An answer was read, and these are all files now. */
    came(all, text) {
      last = { all, text };
      keep({ had: all, more: false });
    },
    /** One more answer is asked for, with what is missing or wrong in these. */
    goOn(had) {
      it.set({ text: '', had, more: true });
      keep();
    },
    /** It is done, or begins again. Gives a function that brings it back. */
    end() {
      const before = it.state;
      const read = last;
      last = null;
      it.set(begun);
      if (waiting.value?.of === of) waiting.set(null);
      return () => {
        last = read;
        it.set(before);
        if (before.step === 'answer') keep();
      };
    },
  };
  return it;
}
