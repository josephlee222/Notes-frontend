// Data is deleted after a word about where it is used. One call, for the list and the dialog.
import { commas, confirm, snack, t } from 'notes-kit/react';
import { titleOfUse } from '../problems/titles.js';
import { withoutData } from './saveData.js';
import { usesOf } from './uses.js';

const SHOWN = 2; // places that are named
/** Resolves with whether it was deleted. open: what useProject() gives. */
export async function deleteData(open, name) {
  const { project, change, undo, editor } = open;
  const uses = usesOf(editor.project, name);
  const named = uses.slice(0, SHOWN).map((use) => titleOfUse(project, use));
  const places = uses.length > SHOWN ? t('{places} and {n} more', { places: commas(named), n: uses.length - SHOWN }) : commas(named);
  const text = uses.length ? `${t('It is used by {places}.', { places })} ${t('That stays as it is, and shows nothing there until you change it.')}` : t("It isn't used anywhere.");
  if (!(await confirm({ title: t('Delete “{name}”?', { name }), text, ok: t('Delete'), danger: true }))) return false;
  change((p) => withoutData(p, name));
  const after = editor.project;
  snack(t('“{name}” was deleted', { name }), { undo: () => editor.project === after && undo() });
  return true;
}
