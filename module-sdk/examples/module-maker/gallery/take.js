// Takes something that is shared: a module is a new one of this person's then, and a part is under "Yours". Both are copies, and say where they came from.
import { gallery } from 'notes-sdk';
import { language, openPage, show, snack, t, trouble } from 'notes-kit/react';
import { freeTitle } from '../home/names.js';
import { NewModule } from '../home/NewModule.jsx';
import { renameProject } from '../home/rename.js';
import { hasOwnCode, withFrom } from '../model/from.js';
import { index } from '../state/store.js';
import { parts, savePart } from '../state/parts.js';
import { turnTo } from '../templates/turn.js';
import { cardOf, titleOf } from './words.js';

/** The project as it begins anew with this person: called as it is in the gallery, in their language when it has that, and with whose it was. (What is one's own needs no word about that.) */
export function copyOf(item, project) {
  const name = titleOf(item);
  const copy = { ...renameProject(turnTo(project, language()), name), version: '1.0.0', author: '' };
  return item.mine ? copy : withFrom(copy, { kind: 'gallery', what: item.kind, name, by: item.author, ...(hasOwnCode(copy) && { code: true }) });
}
const NAME = 40; // letters in the name of a part
/** The others see how many took it. (Nobody has to hear when that didn't arrive.) */
const count = ({ id }) => gallery.take(id).catch(() => {});

/** Asks what it is to be called, makes it and goes there. */
export async function startWith(item, project) {
  if (!index.ready) await index.load().catch(() => {}); // (for the names that are in use)
  const key = await show(NewModule, { from: titleOf(item), project: copyOf(item, project), isCopy: true });
  if (!key) return;
  count(item);
  openPage('project', { id: key }, { alone: true });
}
/** Gives whether it is there. */
export async function addToYours(item, project) {
  try {
    if (!parts.ready) await parts.load();
    const name = freeTitle([...titleOf(item)].slice(0, NAME).join('').trim(), Object.values(parts.value).map((card) => card.name));
    const own = copyOf(item, project);
    await savePart({ ...own, name }, { name, icon: cardOf(item).icon, from: '', part: own.screens.main.parts[0].name });
    count(item);
    snack(t('“{name}” is under “Yours” in the list of parts.', { name }));
    return true;
  } catch (e) {
    snack(trouble(e, t("That couldn't be saved. Try again.")));
    return false;
  }
}
