// What can be done with the modules that are kept here, from their cards and from the menu of an open one. Each says what came of it.
import { openPage, snack, t, trouble } from 'notes-kit/react';
import { compareVersions } from '../details/version.js';
import { hasOwnCode, withFrom } from '../model/from.js';
import { idFrom } from '../model/project.js';
import { addProject, index, keepVersion, readProject, removeProject, wasPacked, writeProject } from '../state/store.js';
import { freeTitle, idFor, numberedWords, ownId } from './names.js';

/** The names that are in use. */
export const namesNow = () => Object.values(index.value).map((card) => card.name);
/** Keep a new one under this name: gives its key. isCopy: of a module that there is, and that may be installed. */
export const createFrom = (project, name, { isCopy = false } = {}) => addProject({ ...project, name, words: numberedWords(project, name), id: isCopy ? ownId(idFrom(name)) : idFor(name) });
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

/** What is said of something that went. */
export const wasDeleted = (name, isShared) => (isShared ? t('“{name}” was deleted. Others can still take it.', { name }) : t('“{name}” was deleted', { name }));
/** Take one away, with the way back for a moment. Gives whether it is gone. */
export async function remove(key, name) {
  try {
    const isShared = !!index.value[key]?.shared;
    const bringBack = await removeProject(key);
    snack(wasDeleted(name, isShared), { undo: () => bringBack().catch((e) => sayTrouble(e, t("That couldn't be brought back. Try again."))) });
    return true;
  } catch (e) {
    sayTrouble(e, t("That couldn't be deleted. Try again."));
    return false;
  }
}

/** The key of the one that is here under this name already, or undefined. */
export const hereAs = (name) => Object.entries(index.value).sort(([, a], [, b]) => b.at - a.at).find(([, card]) => card.name.toLowerCase() === name.toLowerCase())?.[0];
/** Keep a project out of a file here. over: the key of the one whose place it takes, which goes under its earlier versions; beside: another one has its name, so it gets another. packed: it is as it was packed. Gives { key, name }. */
export async function takeIn(came, { over, beside, packed } = {}) {
  const project = withFrom(came, { kind: 'file', what: 'module', name: came.name, ...(hasOwnCode(came) && { code: true }) });
  if (over) {
    const { project: before, stamp } = await readProject(over);
    await keepVersion(over, before, { packed: false, name: `before ${new Date().toISOString().slice(0, 19)}` });
    await writeProject(over, project, stamp);
    if (packed && compareVersions(project.version, index.value[over]?.packed || '') > 0) wasPacked(over, project.version);
    return { key: over, name: project.name };
  }
  const own = beside ? (await import('./rename.js')).copyOf(project, freeTitle(project.name, namesNow())) : project;
  return { key: await addProject(own, { packed: packed && !beside && own.version }), name: own.name };
}
/** Go to what came out of a file. found: what OpenDialog gave. */
export function goToOpened({ key, name, missing, over }) {
  openPage('project', { id: key });
  if (over && !missing.length) return snack(t('“{name}” is open. What was here before is among its earlier versions.', { name }));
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
