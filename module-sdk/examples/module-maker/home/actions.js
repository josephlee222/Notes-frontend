// What can be done with the modules that are kept here, from their cards and from the menu of an open one. Each says what came of it.
import { openPage, snack, t, trouble } from 'notes-kit/react';
import { addProject, index, readProject, removeProject } from '../state/store.js';
import { freeTitle } from './names.js';

/** The names that are in use. */
export const namesNow = () => Object.values(index.value).map((card) => card.name);
/** An error as a message: `otherwise` when it isn't one that people can do something about. */
const sayTrouble = (e, otherwise) => snack(trouble(e, otherwise));

/** project: when it is open, as it is now. then(key, name): what happens when the copy is there; without it, a word that it is. */
export async function duplicate(key, project, then) {
  try {
    const from = project || (await readProject(key)).project;
    const { copyOf } = await import('./rename.js');
    const copy = copyOf(from, freeTitle(t('{name} (copy)', { name: from.name }), namesNow()));
    const made = await addProject(copy);
    if (then) then(made, copy.name);
    else snack(t('“{name}” was made', { name: copy.name }));
  } catch (e) {
    sayTrouble(e, t("That couldn't be copied. Try again."));
  }
}

/** Take one away, with the way back for a moment. Gives whether it is gone. */
export async function remove(key, name) {
  try {
    const bringBack = await removeProject(key);
    snack(t('“{name}” was deleted', { name }), { undo: () => bringBack().catch((e) => sayTrouble(e, t("That couldn't be brought back. Try again."))) });
    return true;
  } catch (e) {
    sayTrouble(e, t("That couldn't be deleted. Try again."));
    return false;
  }
}

/** Go to what came out of a file. found: what OpenDialog gave. */
export function goToOpened({ key, name, missing }) {
  openPage('project', { id: key });
  snack(missing.length ? t('“{name}” is open, without the pictures that were not in the file', { name }) : t('“{name}” is open, and kept here from now on', { name }));
}

/** Why a file can't be opened, in words (see openFile.js). */
export function whyNot(e) {
  if (e.why === 'foreign') return e.called ? t('“{name}” was not made here, or was packed without its project. Only modules from the module maker can be opened.', { name: e.called }) : t('This module was not made here, or was packed without its project. Only modules from the module maker can be opened.');
  if (e.why === 'empty') return t('There is no module in this file.');
  if (e.why === 'newer') return t('This was made with a newer module maker. Reload the app first, and if that changes nothing, ask whoever looks after it for an update.');
  if (e.why === 'unreadable') return t("This file can't be read. Choose the zip of a module.");
  return trouble(e, t("This file couldn't be opened. Try again."));
}
