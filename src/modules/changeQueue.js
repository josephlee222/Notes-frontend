import { sessionSignal } from '../session';

const LATER = 5000;
const unanswered = (e) => e.status === 0 || e.status >= 500;

/**
 * Changes to a list that the server keeps, made faster than it answers. What a person chose shows at once and stays:
 * the changes go up one after another, the server's newest answer is the list, and the ones it hasn't answered yet go
 * on top of it. A change that is refused takes back only itself.
 *
 *   apply(list, change)   the list with a change in it
 *   reload()              asks for the server's list, once it refused something (there may be other news in it), and
 *                         again a little later if there was no answer: it may still be busy with what was asked
 *
 * Returns send(view, change, request). `view` is { get(), show(list) }, the list on screen. `request()` makes the call
 * and resolves to the whole list; what it resolves or rejects with is what send() does. `change` is null for a call
 * that only shows when it is answered.
 */
export function changeQueue({ apply, reload }) {
  const waiting = [];
  let server; // the server's list, as of its last answer
  let screen; // where the list is shown now
  let line = Promise.resolve();
  const draw = () => server && screen.show(waiting.reduce((list, { change }) => (change ? apply(list, change) : list), server));

  return function send(view, change, request) {
    screen = view;
    if (!waiting.length) server = view.get();
    const mine = { change };
    waiting.push(mine);
    if (change) draw();
    const signedOut = sessionSignal();
    const answered = (list) => {
      waiting.splice(waiting.indexOf(mine), 1);
      if (list) server = list;
      draw();
    };
    // (Not for whoever signs in next.)
    const answer = line.then(() => (signedOut.aborted ? Promise.reject(new Error('Signed out')) : request()));
    const refresh = async () => {
      if (signedOut.aborted) return;
      const now = await reload().catch(() => null);
      if (now) server = now;
      if (now && !signedOut.aborted) draw();
    };
    line = answer.then(answered, (e) => {
      answered();
      // (A change that is waiting by then brings the list with its own answer.)
      if (unanswered(e)) setTimeout(() => !waiting.length && (line = line.then(refresh)), LATER);
      return refresh();
    });
    return answer;
  };
}
