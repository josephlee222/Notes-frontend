// What the app is given to share with the others on this server, and taking it out of the gallery again. (sharing.js says what `what` is.)
import { gallery } from 'notes-sdk';
import { confirm, outlineOf, snack, t, trouble } from 'notes-kit/react';
import { iconOfPart } from '../layout/icons.js';
import { ownWord } from '../model/words.js';
import { shrink } from '../state/packed.js';
import { isMissing, noteMissing } from './here.js';
import { forOthers } from './inside.js';

/** What the app is given: { key, kind, title, description, languages, card, content } and the words in other languages. start: also what the data starts with. */
export async function itemOf({ kind, key, name, icon }, project, { start } = {}) {
  const isPart = kind === 'part';
  const made = forOthers(project, { start });
  const called = isPart ? name : project.name;
  const description = isPart ? '' : project.summary;
  const inOthers = (text) => Object.fromEntries(made.languages.map((l) => [l, ownWord(project, l, text)]).filter(([, word]) => word));
  const [title_localized, description_localized] = [inOthers(called), inOthers(description)];
  return {
    key: `${kind}-${key}`, kind,
    title: called.trim() || t('Untitled'), title_localized, description, description_localized,
    languages: [made.language, ...made.languages.filter((l) => Object.keys(made.words[l] || {}).length || title_localized[l] || description_localized[l])],
    card: { icon: icon || (isPart ? outlineOf(iconOfPart(made.screens.main.parts[0])) : made.icon?.d) || '', color: isPart ? null : made.color, tags: isPart ? [made.screens.main.parts[0].type] : Object.keys(made.places) },
    content: await shrink(made),
  };
}

/** Has the app ask. now: the one that it takes the place of. Gives whether it is shared. Rejects with code 'no_click' when the last press is too long ago. */
export async function give(what, item, now) {
  const said = [item.title, item.description];
  // (They may have been written anew in the window of the app. That stays, as long as it isn't called another thing here.)
  const [title, description] = now ? said.map((text, i) => (text === what.shared?.said?.[i] ? [now.title, now.description][i] : text)) : said;
  try {
    const shared = await gallery.share({ ...item, title, description, ...(now && { id: now.id }) });
    if (shared) what.note({ id: shared.id, at: Date.now(), said });
    return !!shared;
  } catch (e) {
    if (e.code === 'no_click') throw e;
    if (isMissing(e)) noteMissing();
    snack(trouble(e));
    return false;
  }
}

/** Takes it out of the gallery, when the person says so. what: { name, note }. Gives whether it is. */
export async function stop({ name, note }, id) {
  if (!(await confirm({ title: t('Stop sharing “{name}”?', { name }), text: t('Copies that others made stay with them.'), ok: t('Stop sharing') }))) return false;
  try {
    await gallery.remove(id);
  } catch (e) {
    if (e.code !== 'gone') return void snack(trouble(e));
  }
  note?.(null);
  snack(t("“{name}” isn't shared any more", { name }));
  return true;
}
