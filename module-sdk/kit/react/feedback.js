// Menus, questions and messages that are one call, from anywhere: no state to keep for them. hosts.jsx draws them.
import { bar, ui } from '../../notes-sdk.js';
import { say } from '../elements.js';
import { t } from '../texts.js';
import { OpenMenu } from './menu.jsx';
import { Message } from './message.jsx';
import { Asking, Confirming } from './questions.jsx';

const GONE = 400; // ms after which a dialog that was closed has faded away
let count = 0;
let now = { menu: null, dialogs: [], snack: null };
const listeners = new Set();

const set = (what) => {
  now = { ...now, ...what };
  listeners.forEach((fn) => fn());
};
export const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const shown = () => now;
/** One with a mistake in it goes, and the page stays. */
const broken = (close) => () => {
  close();
  snack(t('Something went wrong'));
};

/**
 * Open a menu under what was pressed: onClick={(e) => openMenu(e, [{ label: t('Edit'), icon: Edit, onPick: edit }])}. Its items are those of the app bar's
 * menus, { label, onPick, icon?, hint?, checked?, danger?, disabled?, stay? }, { heading } or { divider: true }, and { label, menu: items } for one inside it;
 * or a function that gives them, which is asked again after a pick with `stay`. Icons are those of MUI, outlines or elements.
 */
export function openMenu(at, items, { label = '' } = {}) {
  const anchor = at.currentTarget || at;
  set({ menu: { id: ++count, Component: OpenMenu, props: { anchor, items, label }, open: true, close: closeMenu, broken: broken(closeMenu) } });
}
const closeMenu = () => now.menu && set({ menu: { ...now.menu, open: false } });

/**
 * Show a dialog of your own, and wait for what comes of it: const saved = await show(EditCard, { card }). Your component gets { open, close } with the
 * props: <Dialog open={open} onClose={() => close()}>, and close(value) ends it with a value (null without one).
 */
export const show = (Component, props) =>
  new Promise((resolve) => {
    const id = ++count;
    const close = (value = null) => {
      const mine = now.dialogs.find((d) => d.id === id);
      if (!mine?.open) return;
      set({ dialogs: now.dialogs.map((d) => (d === mine ? { ...d, open: false } : d)) });
      setTimeout(() => set({ dialogs: now.dialogs.filter((d) => d.id !== id) }), GONE);
      resolve(value);
    };
    set({ dialogs: [...now.dialogs, { id, Component, props, open: true, close, broken: broken(close) }] });
  });

/** Whether to go on: if (await confirm({ title: t('Delete this recipe?'), text, ok: t('Delete'), danger: true })) … */
export const confirm = async (what) => !!(await show(Confirming, what));
/**
 * Ask for a name, or another line of text; null when it was dismissed: await ask({ title: t('New list'), ok: t('Create'), taken: names })
 * value: what is there already; taken: names that are in use; clean: what is made of the text (spaces at its ends go anyway); check(text): what is wrong
 * with it, or ''; the rest goes to MUI's <TextField>: label, placeholder, helperText, multiline.
 */
export const ask = (what) => show(Asking, what);

/**
 * Say something for a moment: snack(t('Recipe deleted'), { undo: () => put(recipe) }). undo puts a button Undo in it; action: another one, { label, run }. Without a
 * button, in a panel or a menu action, it is the app that says it: what you show there may be gone by then.
 */
export function snack(text, { undo, action = undo && { label: t('Undo'), run: undo } } = {}) {
  if (!action && !bar.here) return void ui.toast(text).catch(() => {});
  set({ snack: { id: ++count, Component: Message, props: { text, action }, open: true, close: hideSnack, broken: hideSnack } });
  say(text);
  return undefined;
}
export const hideSnack = () => now.snack && set({ snack: { ...now.snack, open: false } });
