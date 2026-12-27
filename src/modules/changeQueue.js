import { sessionSignal } from '../session';

/**
 * Changes to a list that the server keeps, made faster than it answers. What a person chose shows at once and stays:
 * the changes go up one after another, the server's newest answer is the list, and the ones it hasn't answered yet go
 * on top of it. A change that is refused takes back only itself.
 *
 *   apply(list, change)   the list with a change in it
 *   reload()              asks for the server's list, once it refused something (there may be other news in it)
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
    line = answer.then(answered, async () => {
      answered();
      if (signedOut.aborted) return;
      const now = await reload().catch(() => null);
      if (now) server = now;
      if (now && !signedOut.aborted) draw();
    });
    return answer;
  };
}
