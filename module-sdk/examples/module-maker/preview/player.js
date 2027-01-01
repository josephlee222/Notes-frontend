// Runs the module in a frame, and runs it again when it changed: the new one starts unseen over the one that is there, and takes its place once it has drawn. So nothing
// flashes, and while the new one can't start the last good one stays. Without React: usePlayer.js puts it into a page.
import { makeHost } from './host.js';

const SILENT = 3000; // ms without an answer: it hangs
const PING = 1000;
const START = 12_000; // ms after which a frame that says nothing won't any more
const LEAVE = 400; // ms that the one before has for its last words

const FIRST = { phase: 'idle', bar: null, finds: 0, height: null, failed: null, page: 0 };
/** The page in the frame. (Its base is that of this page, so that is where the runner comes from.) */
const pageOf = (runner, mode) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>html{color-scheme:${mode}}</style><script type="module" src="${runner}"></script></head><body></body></html>`;

/**
 * makePlayer({ box, host, onLog, onPlace, onData, onRan, words }):
 *   box         the element that the frames go into; they fill it
 *   host(run)   what makeHost() needs besides: { theme, context, answer, upload, features, ui, onCall }. Of ui, bar, barSearch and resize(height) are done here:
 *               ui.fit(height) says how tall it may be
 *   onLog(rows, left)   what it says with console.log, and its mistakes
 *   onPlace(at)         another of its screens is open
 *   onData(told)        what its data is, while data(true): see standalone/watch.js
 *   onRan(rows, pressed, run)   what ran of a run with marks, and what was pressed in it: see makeTrace() there
 *   words       { endless, missing }: what its frame says itself, in the app's language
 * It gives
 *   state       { phase, bar, finds, height, failed, page }, a new one after each change; onChange(fn)
 *               phase: 'idle', 'starting' (nothing to see yet), 'shown', 'failed' (and nothing before it), 'stuck' (it doesn't answer) or 'stopped'
 *               failed: { text, at } of the last start, also while the one before still shows; page: goes up with each new one
 *   play(run, { back })   back: where to go on, or true: where it is now
 *   stop(quietly): quietly, it is as if it never ran; pause(yes), dispose()
 *   theme(tokens), context(what), changed(changes), press(id, value), focus()
 *   data(on)     whether onData() is to be told; ask(name): a promise of one value, all of it; setData(name, value), resetData(name)
 */
export function makePlayer({ box, host, onLog, onPlace, onData, onRan, words = {}, runner = new URL('./standalone/runner.js', document.baseURI).href }) {
  const listeners = new Set();
  let shown = null;
  let next = null;
  let turn = 0;
  let timer = 0;
  let ticked = 0;
  let paused = false;
  let watching = false; // the data is to be told
  const it = {
    state: FIRST,
    run: null, // the one that shows, or is about to
    play,
    stop(quietly = false) {
      turn++;
      drop(next);
      drop(shown);
      next = shown = it.run = null;
      put({ ...FIRST, phase: quietly ? 'idle' : 'stopped', page: it.state.page });
    },
    pause(yes) {
      paused = yes;
      for (const take of [shown, next]) if (take) take.silent = 0;
    },
    dispose() {
      turn++;
      clearInterval(timer);
      removeEventListener('message', hear);
      drop(next);
      drop(shown);
      next = shown = null;
      listeners.clear();
    },
    theme: (tokens) => each((take) => {
      take.frame.style.colorScheme = tokens.mode;
      take.host?.theme(tokens);
    }),
    context: (what) => each((take) => take.host?.context(what)),
    changed: (changes) => each((take) => take.host?.changed(changes)),
    press: (id, value) => shown?.host.press(shown.bar?.rev ?? 0, id, value),
    data(on) {
      if (watching === on) return;
      watching = on;
      tell(shown, 'data', { on });
    },
    ask: (name) => new Promise((done) => (shown ? (shown.asked.push({ name, done }), tell(shown, 'get', { name })) : done())),
    setData: (name, value) => tell(shown, 'set', { name, value }),
    resetData: (name) => tell(shown, 'reset', { name }),
    focus() {
      const frame = shown?.frame;
      frame?.focus({ preventScroll: true });
      // (While Firefox handles a key it doesn't move the focus into a frame: then right after it.)
      if (frame && document.activeElement !== frame) setTimeout(() => frame.focus({ preventScroll: true }));
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  const each = (fn) => [shown, next].forEach((take) => take && fn(take));
  const tell = (take, maker, more) => take?.frame.contentWindow?.postMessage({ maker, ...more }, '*');
  function put(what) {
    it.state = { ...it.state, ...what };
    listeners.forEach((fn) => fn());
  }
  function drop(take) {
    if (!take) return;
    clearTimeout(take.late);
    take.asked.forEach(({ done }) => done());
    // (First: what it keeps is sent as the frame goes, and heard for a moment after that.)
    take.frame.remove();
    take.host?.dispose();
  }

  async function play(run, { back = true } = {}) {
    const mine = ++turn;
    drop(next);
    next = null;
    it.run = run;
    const kept = back === true ? await leaving() : back;
    if (mine !== turn) return;
    if (!shown) put({ ...FIRST, phase: 'starting', page: it.state.page });
    start(run, kept);
  }
  /** Where the one that shows is now, and what it still has to keep is on its way. */
  function leaving() {
    if (!shown || it.state.phase !== 'shown') return null;
    const { run } = shown;
    return new Promise((done) => {
      const late = setTimeout(() => done(shown?.at), LEAVE);
      shown.leaves = (kept) => (clearTimeout(late), done(kept));
      tell(shown, 'leave', { open: run.open });
    });
  }

  function start(run, back) {
    const given = host(run);
    const frame = document.createElement('iframe');
    // (No allow-same-origin: it can't look into the maker.)
    frame.setAttribute('sandbox', 'allow-scripts allow-forms');
    frame.title = run.label;
    Object.assign(frame.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, display: 'block', background: 'transparent', opacity: 0, colorScheme: given.theme.mode });
    frame.inert = true;
    frame.srcdoc = pageOf(runner, given.theme.mode);
    const take = { run, back, frame, host: null, bar: null, finds: 0, height: null, silent: 0, at: null, asked: [], late: setTimeout(() => failed(take, { text: '' }), START) };
    next = take;
    box.append(frame);
    const mine = (what) => take === shown && put(what);
    const { ui, ...rest } = given;
    take.host = makeHost({
      ...rest,
      frame,
      module: run.module,
      slot: run.slot,
      language: run.lang,
      granted: run.granted,
      ui: {
        ...ui,
        // (Only a page has a bar.)
        ...(run.slot.type === 'page' && { bar: (bar) => ((take.bar = bar), mine({ bar })), barSearch: () => mine({ finds: ++take.finds }) }),
        ...(ui.fit && {
          resize(height) {
            take.height = ui.fit(height);
            mine({ height: take.height });
            return take.height;
          },
        }),
        ...(ui.close && { close: () => ui.close(take.height == null) }),
        // (Whether the block can be changed may change while it runs.)
        get update() {
          return ui.update;
        },
      },
    });
  }
  function failed(take, { text, at }) {
    if (take !== next) return;
    drop(take);
    next = null;
    put({ failed: { text, at }, ...(!shown && { phase: 'failed' }) });
  }
  function show(take) {
    if (take !== next) return;
    clearTimeout(take.late);
    const had = document.activeElement === shown?.frame;
    take.frame.style.opacity = '';
    take.frame.inert = false;
    drop(shown);
    shown = take;
    next = null;
    put({ phase: 'shown', bar: take.bar, finds: take.finds, height: take.height, failed: null, page: it.state.page + 1 });
    if (had) it.focus();
    if (watching) tell(take, 'data', { on: true });
  }

  function hear(e) {
    const take = [next, shown].find((one) => one && e.source === one.frame.contentWindow);
    const { maker, ...more } = (take && e.data) || {};
    if (!maker) return;
    take.silent = 0;
    if (maker === 'ready') {
      const { run } = take;
      take.ready = true;
      tell(take, 'run', { scripts: run.scripts, styles: run.styles, pictures: run.pictures, entry: run.entry, lang: run.lang, title: run.title, back: take.back, words, count: run.count });
    } else if (maker === 'log') onLog(more.rows, more.left);
    else if (maker === 'drawn') show(take);
    else if (maker === 'failed') failed(take, more);
    else if (maker === 'kept') {
      take.leaves?.(more);
      take.leaves = null;
    } else if (maker === 'at') {
      take.at = more;
      if (take === shown || !shown) onPlace?.(more);
    } else if (maker === 'ran') onRan?.(more.rows, more.pressed, take.run); // (also while it starts: a screen that opens does things before it can be seen)
    else if (maker === 'data') {
      if (take === shown) onData?.(more);
    } else if (maker === 'value') {
      for (const one of take.asked) if (one.name === more.name) one.done(more.value);
      take.asked = take.asked.filter(({ name }) => name !== more.name);
    } else if (maker === 'pong' && take === shown && it.state.phase === 'stuck') put({ phase: 'shown' }); // (it only took long)
  }
  addEventListener('message', hear);

  // Whether it still answers. (When this page itself had to wait, or nobody sees it, the silence says nothing.)
  timer = setInterval(() => {
    const now = Date.now();
    const late = now - ticked > PING * 1.8;
    ticked = now;
    const take = next?.ready ? next : shown;
    if (!take || paused || document.visibilityState !== 'visible') return;
    if (late) take.silent = 0;
    if (take.silent && now - take.silent > SILENT && it.state.phase !== 'stuck') put({ phase: 'stuck' });
    take.silent ||= now;
    tell(take, 'ping');
  }, PING);
  return it;
}
