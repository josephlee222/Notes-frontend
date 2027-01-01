// What goes on with an AI app, from the request to the last answer: what was asked for, and the files that came. It outlives its window. And it is kept in the storage, as phones throw a page away
// when somebody goes to another app: in one entry, as one waits for one answer at a time.
import { storage } from 'notes-sdk';
import { kept } from 'notes-kit';
import { HEAD } from './format.js';

const MOST = 100 * 1024; // letters of an answer: a longer one isn't kept
/** { of, wish, places, languages, fix, had, more, sent, at }, or null. */
export const waiting = kept('describe', null, { merge: (mine) => mine, store: storage });

/** At first. step: 'ask' or 'answer'; fix: what isn't right is to be put right, too; text: what is in the field for the answer; had: { files, gone, cut } of the answers until now; more: the next
 *  one is laid over those, and doesn't take their place; sent: what the files were like when they were sent (prints.js), for a change. */
const FIRST = { step: 'ask', wish: '', fix: false, text: '', had: null, more: false, sent: null };

const nameIn = ({ [HEAD]: head = '' }) => /"name"\s*:\s*"([^"]*)"/.exec(head)?.[1];
/** All files there are with this answer. found: what filesIn() says of the text, or null when there is none. */
export function laidOver({ had, more }, found) {
  if (!found) return had;
  const { files, gone, cut } = found;
  const isOther = had && nameIn(files) && nameIn(had.files) && nameIn(files) !== nameIn(had.files); // (another module altogether)
  if (!had || !more || isOther) return { files, gone, cut };
  const rest = Object.entries(had.files).filter(([name]) => !gone.includes(name));
  return { files: { ...Object.fromEntries(rest), ...files }, gone: [...new Set([...had.gone, ...gone])].filter((name) => !Object.hasOwn(files, name)), cut };
}

const talks = new Map();
/** The one about this project, or about a new module (of: null). first: what is chosen at the beginning: { places, languages }. */
export async function talkOf(of, first) {
  if (!waiting.ready) await waiting.load().catch(() => {}); // (without it, one begins anew)
  if (!talks.has(of)) talks.set(of, makeTalk(of, first));
  return talks.get(of);
}

/** { state, onChange(fn), set(fields), asked(sent), came(all), goOn(all), end() } */
function makeTalk(of, first) {
  const listeners = new Set();
  const begun = { ...FIRST, ...first };
  const was = waiting.value?.of === of ? waiting.value : null;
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
      it.state = { ...it.state, ...what };
      listeners.forEach((fn) => fn());
    },
    /** The request is on the clipboard: what came before is about another one. */
    asked(sent = null) {
      it.set({ step: 'answer', text: '', had: null, more: false, sent });
      keep();
    },
    /** An answer was read, and these are all files now. */
    came: (had) => keep({ had, more: false }),
    /** One more answer is asked for, with what is missing or wrong in these. */
    goOn(had) {
      it.set({ text: '', had, more: true });
      keep();
    },
    /** It is done, or begins again. Gives a function that brings it back. */
    end() {
      const before = it.state;
      it.set(begun);
      if (waiting.value?.of === of) waiting.set(null);
      return () => {
        it.set(before);
        if (before.step === 'answer') keep();
      };
    },
  };
  return it;
}
