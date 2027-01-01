// "Your notes, read only": whether that can be had, and what is asked before. The notes themselves are in realNotes.js.
import { labels, notes, permissions } from 'notes-sdk';
import { show, snack, t, trouble } from 'notes-kit/react';
import { canReadNotes, foreign, madeByMe } from '../model/from.js';
import { permissionsOf } from '../model/uses.js';

const NEEDS = ['notes.read', 'labels.read'];

const known = new WeakMap(); // project -> whether it has to do with notes
function isAboutNotes(project) {
  if (!known.has(project)) known.set(project, permissionsOf(project).some((name) => /^(?:notes|labels)\./.test(name)));
  return known.get(project);
}
/** Whether the menu has it: where the app can ask for it (an older one can't), for a module that has to do with notes. */
export const canTryOwn = (project) => NEEDS.every((name) => permissions.has(name) || permissions.canAsk(name)) && isAboutNotes(project);

/**
 * Asks for all that it takes, and gives true once the preview has them. The app's own window asks for the permissions, which works only right after a press: that on the item in the menu, or the
 * one in the question that comes before. editor, change: see state/useProject.jsx.
 */
export async function tryOwn({ editor, change, store }) {
  try {
    const may = canReadNotes(editor.project);
    if (may !== 'yes') {
      const { IsItYours, NotWithThis } = await import('./OwnDialogs.jsx');
      if (may === 'no') return void (await show(NotWithThis, { name: foreign(editor.project, 'gallery').name }));
      if (!(await show(IsItYours, { name: foreign(editor.project, 'file').name }))) return undefined;
      change(madeByMe);
    }
    if (!(await permissions.ask(...NEEDS))) return undefined;
    await store.useMine({ notes, labels }, editor.project);
    return true;
  } catch (error) {
    snack(trouble(error, t("Couldn't load this. Try again.")));
    return undefined;
  }
}
