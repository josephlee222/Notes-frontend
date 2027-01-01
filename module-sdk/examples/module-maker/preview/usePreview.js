// All that the small preview and the full one need: what is set, the module as it runs, and what there is to choose from.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { language as appLanguage, snack, t, titleOf } from 'notes-kit/react';
import { PLACES } from '../model/catalogue.js';
import { useProject } from '../state/useProject.jsx';
import { useLook } from './look.js';
import { tryOwn } from './ownNotes.js';
import { languageFor } from './run.js';
import { previewOf, usePreviewState } from './store.js';
import { usePlayer } from './usePlayer.js';

const onVisible = (fn) => {
  document.addEventListener('visibilitychange', fn);
  return () => document.removeEventListener('visibilitychange', fn);
};
const NOWHERE = {}; // (the view of what isn't being worked on)
const between = (least, n, most) => Math.min(Math.max(n, least), most);

/**
 * of: { project, store } when it isn't the project that is open (store: makePreview() of store.js). language: another one than what is set here (the words tab chooses its own). paused: it
 * can't be seen now. away: it is open in the full preview: two of them would do everything twice. alone: there is nothing under it. Gives
 *   project, store, settings (see store.js), set(fields), places: [{ id, name, icon }], place, pick(place)
 *   look, tokens (look.js), player (usePlayer.js), lang
 *   toast: { text, n } or null, say(text)
 *   open, setOpen(yes): whether the panel or the menu action is open
 *   see(yes): see it run, or not any more; pickNotes(kind): 'many', 'none' or 'mine' (see store.js), which has to be asked for
 *   stage: a ref for the element that it all is in
 */
export function usePreview({ of, language, paused = false, away = false, alone = false }) {
  const opened = useProject();
  const { project, view = NOWHERE, editor, change } = of || opened;
  const store = of ? of.store : previewOf(opened.key);
  const settings = usePreviewState(store);
  const set = store.set;
  const places = PLACES.filter(({ id }) => project.places[id]);
  const place = [settings.place, view.place].find((id) => project.places[id]) || places[0].id;
  // (Whoever goes on with a screen of another place wants to see that one.)
  const at = useRef(view.place);
  useEffect(() => {
    if (at.current !== view.place) set({ place: null });
    at.current = view.place;
  }, [view.place, set]);

  const hidden = useSyncExternalStore(onVisible, () => document.visibilityState === 'hidden');
  const stage = useRef(null);
  const [toast, setToast] = useState(null);
  const say = useCallback((text) => setToast((old) => ({ text, place, n: (old?.n || 0) + 1 })), [place]);
  const [acting, setActing] = useState(false); // the menu action runs
  const open = place === 'action' ? acting : place === 'panel' ? !settings.closed : true;
  const setOpen = useCallback((yes) => (place === 'action' ? setActing(yes) : set({ closed: !yes })), [place, set]);

  const lang = languageFor(project, language ?? settings.language ?? appLanguage());
  const { look, tokens } = useLook(settings.dark, lang);
  const ui = {
    toast: say,
    openNote(id) {
      store.look(id).then((note) => say(note ? t('Opens the note “{title}”', { title: titleOf(note) }) : t('Opens a note that isn\'t there')));
      if (place === 'action') setOpen(false);
    },
    navigate(to) {
      say(t('Goes to {path} in the app', { path: to }));
      if (place === 'action') setOpen(false);
    },
    saveFile: (file, name) => say(t('Saves the picture “{name}”', { name })),
    ...((place === 'panel' || place === 'action') && {
      close(quiet) {
        if (quiet && place === 'action') store.log.add({ level: 'note', text: t('It had nothing to show, so it closed.') });
        setOpen(false);
      },
    }),
    ...(place === 'block' && { fit: (height) => between(24, height, 2400) }),
    ...(place === 'action' && { fit: (height) => between(48, height, Math.max((stage.current?.clientHeight || 600) - 180, 160)) }),
  };
  const player = usePlayer({ project, store, state: settings, place, language: lang, tokens, paused: paused || hidden, wanted: open && !away, watching: !alone && settings.shown && settings.tab === 'data', tracing: !alone && settings.steps, ui });
  const see = (yes) => store.see(yes).catch(() => snack(t("Couldn't load this. Try again.")));
  const pickNotes = async (kind) => {
    if (kind === settings.notes) return;
    if (kind !== 'mine') set({ notes: kind, note: null });
    else if (!(await tryOwn({ editor, change, store }))) return;
    player.again();
  };
  return { project, store, settings, set, places, place, pick: (id) => set({ place: id }), look, tokens, player, lang, toast: toast?.place === place ? toast : null, say, open, setOpen, see, pickNotes, stage };
}
