// The files of several answers as one. An AI app is asked to send only what changes, so what a later answer doesn't have stays as it was.
import { jsonOf } from '../words/loosely.js';
import { HEAD } from './format.js';
import { placesNamed } from './places.js';

/** What module.json of these files says: { name, screens: those that its places name }, or {}. */
function headOf(files) {
  if (!files[HEAD]) return {};
  const { name, places } = jsonOf(files[HEAD]).value;
  return { name, screens: placesNamed(places, () => {}).flatMap((place) => place.screens) };
}
/** Whether this is another module altogether, and not one that is only called differently now: then every screen of it is there, or comes after the place where it was cut off. */
function isAnother({ files, cut }, had) {
  const { name, screens = [] } = headOf(files);
  const there = screens.filter((screen) => files[`${screen}.json`]);
  return name !== headOf(had.files).name && there.length > 0 && (there.length === screens.length || !!cut);
}

/**
 * All files there are with this answer, as { files, gone, cut }. had: those of the answers before it, or null; more: it was asked for to put those right, or for the rest of them;
 * sent: for a change of a module, which has files that aren't in any answer; found: what filesIn() says of the text, or null when there is none.
 */
export function laidOver({ had, more, sent }, found) {
  if (!found) return had;
  const { files, gone, cut } = found;
  if (!had || (!more && !sent && isAnother(found, had))) return { files, gone, cut };
  // (Screens that it no longer names are gone, and so is what happened on them. Of a list that was cut off nobody knows that.)
  const { screens = [] } = cut === HEAD ? {} : headOf(files);
  const left = screens.length ? (headOf(had.files).screens || []).filter((name) => !screens.includes(name)).flatMap((name) => [`${name}.json`, `${name}.js`]) : [];
  const rest = Object.entries(had.files).filter(([name]) => !gone.includes(name) && !left.includes(name));
  return { files: { ...Object.fromEntries(rest), ...files }, gone: [...new Set([...had.gone, ...gone])].filter((name) => !Object.hasOwn(files, name)), cut };
}
