// Changes to the text of a code block, made again when someone else changed it at the same moment.

/**
 * A change is { edit, ... }: edit(code) gives the text it should be, from whatever the text is by then (the same text when
 * there is nothing to do any more, null when it can't be made any more). One is sent at a time; the others wait, but show
 * already.
 *   read()              the text the app last told us, or the one on its way to it
 *   write(code)         give the app a new text, for the one read() gave. Rejects with code "conflict" when that changed
 *   saved(change, was, now), lost(change, error)   how it went; a lost change doesn't show any more
 *                       (code "gone" when it can't be made any more)
 *   patience            ms to wait for the newer text after a conflict
 */
export function changesTo({ read, write, saved, lost, patience = 10_000 }) {
  const waiting = []; // not in the app's text yet, oldest first
  const next = []; // what to do once a change is through, { last, run }
  let sent = null; // the text on its way, with the first of them in it
  let heard = null;
  let busy = false;

  const newer = (was) =>
    new Promise((resolve) => {
      const end = (ok) => {
        clearTimeout(timer);
        heard = null;
        resolve(ok);
      };
      const timer = setTimeout(end, patience, false);
      heard = () => read() !== was && end(true);
    });

  /** (One that fails must not stop the others.) */
  const tried = ({ edit }, code) => {
    try {
      return edit(code);
    } catch (error) {
      console.error(error);
      return null;
    }
  };
  /** (Nor must a page that can't be drawn: what comes after it would never be sent.) */
  const tell = (fn, ...what) => {
    try {
      fn(...what);
    } catch (error) {
      console.error(error);
    }
  };
  async function save() {
    busy = true;
    while (waiting.length) {
      const [change] = waiting;
      const was = read();
      const now = tried(change, was);
      let error = now == null ? { code: 'gone' } : null;
      if (!error && now !== was) {
        sent = now;
        error = await write(now).then(
          () => null,
          (e) => e,
        );
        sent = null;
        // (The newer text is often here before the refusal.)
        if (error?.code === 'conflict' && (read() !== was || (await newer(was)))) continue;
      }
      waiting.shift();
      if (error) tell(lost, change, error);
      else if (now !== was) tell(saved, change, was, now);
      while (next[0]?.last === change) tell(next.shift().run);
    }
    busy = false;
  }

  return {
    waiting,
    /** The text with every change in it. */
    text: () => waiting.slice(read() === sent ? 1 : 0).reduce((code, change) => tried(change, code) ?? code, read()),
    make(change) {
      waiting.push(change);
      if (!busy) save();
    },
    /** Run this once all that is waiting now is through, or is lost: at once when nothing is. */
    after(run) {
      const last = waiting.at(-1);
      if (last) next.push({ last, run });
      else run();
    },
    /** Call it when the app told us a new text. */
    heard: () => heard?.(),
  };
}
