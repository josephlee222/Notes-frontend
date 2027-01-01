// The module as it runs in the preview, for the page around it: starts it, again after changes, and answers what it asks.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { language as appLanguage, t } from 'notes-kit/react';
import { kitFiles } from '../pack/kitFiles.js';
import { LONG } from '../words/languages.js';
import { callLine } from './calls.js';
import { makePlayer } from './player.js';
import { labelOf, languageFor, makeRun } from './run.js';
import { smaller } from './shrink.js';

const AFTER = 700; // ms after the last change
const ANSWER = 40; // ms that the made-up server takes
const NOTHING = { phase: 'idle', bar: null, height: null, failed: null, page: 0 };
/** Something from another website: the frame of the maker can't load it, whatever module.json says. */
const siteLine = (project, site) => (project.network.includes(site) ? t("{site} can't be reached from here. It works once the module is installed.", { site }) : t('The module may not load anything from {site}. You can add it in Details.', { site }));
/** Whether the module belongs to a note there, and what it is told of it. */
const besideNote = (place) => place === 'panel' || place === 'action';
const contextOf = (note) => (note ? { note: { id: note.id, permission: note.permission, updated_at: note.updated_at } } : {});
const readFile = (file) =>
  new Promise((done) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result);
    reader.readAsDataURL(file);
  });

/**
 * usePlayer({ project, store, place, tokens, paused, wanted, watching, ui }):
 *   wanted   false: it isn't to run now (a menu action before it was pressed, or it runs elsewhere)
 *   watching its data shows under it
 *   tracing  each step is to say that it runs
 *   ui       { toast(text), openNote(id), navigate(path), saveFile(file, name), close(quiet), fit(height) }, what the place has of them
 * Gives { ...state of the player, setBox, waiting, again({ fresh }), stop, press, focus, run, context, ask, setData, resetData }: setBox goes to the element that the frame fills as its ref;
 * waiting: { path, line, text } while the code can't run.
 */
export function usePlayer({ project, store, state: settings, place, language, tokens, paused, wanted = true, watching = false, tracing = false, ui }) {
  const [box, setBox] = useState(null);
  const [player, setPlayer] = useState(null);
  const [waiting, setWaiting] = useState(null);
  const [trouble, setTrouble] = useState(null);
  const [turn, setTurn] = useState({ n: 0 });
  const [started, setRun] = useState(null);
  const run = started?.place === place ? started : null; // (another place is shown before it runs there)
  const now = useRef({});
  const lang = languageFor(project, language ?? settings.language ?? appLanguage());
  const reading = settings.reading;

  // What the place shows: the text of the block, or the note beside it.
  const [stamp, setStamp] = useState(0);
  useEffect(() => store.server.watch((changes) => (now.current.player?.changed(changes), setStamp((n) => n + 1))), [store, settings.notes]);
  const note = besideNote(place) ? store.noteNow() : null;
  const code = settings.code ?? run?.template ?? '';
  const blockName = run?.slot.language;
  const may = !!run?.granted.includes('notes.write');
  // (It is there before the module runs: what is in a menu waits for a press.)
  const missing = !note && settings.notes === 'mine' && !['failed', 'ended'].includes(settings.mine) && besideNote(place) && !paused;
  useEffect(() => void (missing && store.ready(true).catch(() => {})), [missing, store]);
  const noteKey = JSON.stringify(contextOf(note));
  const context = useMemo(() => (place === 'block' ? { code, language: blockName, editable: may && !reading } : JSON.parse(noteKey)), [place, code, blockName, may, reading, noteKey]);
  // (As it is on the page: what the module asks is answered with this.)
  useLayoutEffect(() => void Object.assign(now.current, { player, ui, tokens, context, project, editable: may && !reading }));

  useEffect(() => {
    if (!box) return undefined;
    const latest = now.current;
    const made = makePlayer({
      box,
      words: { endless: t('This loop goes on without an end, so it was stopped.'), missing: t('There is no “{name}” to import from {file}.') },
      onLog: (rows, left) => store.log.add(...rows.map((row) => (row.site ? { ...row, text: siteLine(latest.project, row.site) } : row)), ...(left ? [{ level: 'note', text: t('And {n} more', { n: left }) }] : [])),
      onPlace: (at) => (store.kept[place] = { ...store.kept[place], ...at }),
      onData: store.live.take,
      onRan: (...what) => store.state.steps && store.trace.take(...what), // (one that was switched off may still speak for a moment)
      host: (next) => ({
        theme: latest.tokens,
        // (The first one may come before the page knows of this run.)
        context: place === 'block' ? { code: store.state.code ?? next.template, language: next.slot.language, editable: next.granted.includes('notes.write') && !store.state.reading } : contextOf(besideNote(place) ? store.noteNow() : null),
        features: ['reminders', 'tasks', 'calendar'],
        answer: async (method, params) => {
          await new Promise((done) => setTimeout(done, ANSWER));
          if (method === 'storage.set') latest.was = store.server.data.storage[params.key]?.value; // (for the messages: what is new in it)
          return store.server.answer(method, params);
        },
        upload: async (file) => {
          const small = await smaller(file);
          const size = await createImageBitmap(small).catch(() => null);
          return { id: 'picture', url: await readFile(small), width: size?.width, height: size?.height, size: small.size, mime_type: small.type };
        },
        onCall(call) {
          const line = callLine(call, latest.was);
          if (line) store.log.add(line);
        },
        ui: {
          toast: (text) => latest.ui.toast(text),
          openNote: (id) => latest.ui.openNote(id),
          navigate: (to) => latest.ui.navigate(to),
          saveFile: (file, name) => latest.ui.saveFile(file, name),
          ...(latest.ui.close && { close: (quiet) => latest.ui.close(quiet) }),
          ...(latest.ui.fit && { fit: (height) => latest.ui.fit(height) }),
          get update() {
            if (place !== 'block' || !latest.editable) return undefined;
            return (text, was) => {
              if (was !== (store.state.code ?? next.template)) throw Object.assign(new Error('The block changed'), { code: 'conflict' });
              store.set({ code: text });
            };
          },
          // (Its page may go while something is typed: then the text is as it would have been.)
          draft: (text, whole) => (latest.draft = text && whole),
        },
      }),
    });
    setPlayer(made);
    return () => {
      made.dispose();
      const { draft } = latest;
      if (draft && draft.was === (store.state.code ?? draft.was)) store.set({ code: draft.code });
      latest.draft = null;
      setPlayer(null);
    };
  }, [box, place, store]);

  const state = useSyncExternalStore(useCallback((fn) => player?.onChange(fn) ?? (() => {}), [player]), () => player?.state ?? NOTHING);

  useEffect(() => player?.pause(paused), [player, paused]);
  useEffect(() => player?.theme(tokens), [player, tokens]);
  useEffect(() => player?.context(context), [player, context]);
  useEffect(() => player?.data(watching), [player, watching]);

  // Running it. (Nothing is done while it can't be seen: then the first thing afterwards.)
  const last = useRef({});
  useEffect(() => {
    if (!player || paused || !wanted) {
      if (player && !wanted && player.state.phase !== 'idle') player.stop(true);
      return undefined;
    }
    const typed = last.current.player === player && last.current.project !== project && last.current.turn === turn;
    let mine = true;
    const timer = setTimeout(async () => {
      Object.assign(last.current, { player, project, turn });
      try {
        const [tools, { prepare }, long, seeing] = await Promise.all([
          kitFiles(project),
          import('../code/transform.js'),
          lang === LONG ? import('../words/stretch.js').then((m) => m.stretchWords(project)) : null,
          tracing ? store.seeing().catch(() => null) : null, // (without it, it runs all the same)
        ]);
        if (!mine) return;
        const made = makeRun(project, { place, language: lang, ...tools, prepare, long, marks: seeing?.marks });
        setTrouble(null);
        setWaiting(made.error || null);
        if (made.error) return;
        const again = (turn.player === player && last.current.done !== turn) || store.leaveMine(project);
        if (!again && player.run?.key === made.key && player.state.phase !== 'idle') return;
        const first = player.state.phase === 'idle' || player.state.phase === 'stopped';
        if (settings.clean) store.startAfresh();
        await store.ready(besideNote(place));
        if (!mine) return;
        last.current.done = turn;
        store.follow(project);
        store.log.start();
        if (made.sites) store.trace.begin(made);
        setRun(made);
        player.play(made, { back: turn.fresh && again ? null : settings.clean ? null : first ? store.kept[place] : true });
      } catch (error) {
        if (!mine) return;
        if (error.ownNotes) player.stop(true); // (what shows is there with other notes)
        setTrouble(error);
      }
    }, typed ? AFTER : 0);
    return () => {
      mine = false;
      clearTimeout(timer);
    };
  }, [player, project, place, lang, paused, wanted, tracing, turn, store, settings.clean]);

  /** Start again. fresh: with nothing kept. */
  const again = ({ fresh = false } = {}) => {
    if (fresh) store.startAfresh();
    else store.again();
    setTurn((old) => ({ n: old.n + 1, fresh, player }));
  };
  const press = (id, value) => {
    // (The app bar isn't in its frame, so that can't tell.)
    if (player?.run?.sites && settings.steps) store.trace.take([], [{ parts: [id], isBar: true }], player.run);
    player?.press(id, value);
  };
  const setData = (name, value) => {
    store.live.mine(name, value);
    player?.setData(name, value);
  };
  return { ...state, ...(trouble && state.phase !== 'shown' && { phase: 'failed', failed: { text: (trouble.ownNotes && (settings.mine === 'ended' ? t('It may not read your notes any more.') : t("Your notes can't be read now."))) || t("Couldn't load this. Try again.") } }), setBox, waiting, lang, run, label: run?.label ?? labelOf(project, place, lang), context, code, note, stamp, again, stop: () => player?.stop(), press, focus: () => player?.focus(), ask: (name) => player?.ask(name), setData, resetData: (name) => player?.resetData(name) };
}
