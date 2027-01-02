// Where the screens of an answer show. Each is in one place, and none is left out.
import { t } from '../../../kit/texts.js';
import { renameInCode } from '../model/inLogic.js';
import { freeName } from '../model/names.js';
import { placeNamed } from './aliases.js';
import { nameOf } from './format.js';

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** What module.json says: [{ id, title, screens }], also for 'page', ['page'] and { page: 'main' }. */
export function placesNamed(given, say) {
  const list = isObject(given) ? Object.entries(given) : [given].flat().filter((v) => v != null).map((id) => [id, []]);
  return list.flatMap(([raw, v]) => {
    const id = placeNamed(raw);
    if (!id) say('places', t('Unknown placement “{name}”', { name: String(raw).slice(0, 40) }));
    const title = isObject(v) && typeof v.title === 'string' ? v.title.trim() : '';
    return id ? [{ id, ...(title && { title }), screens: [isObject(v) ? v.screens : v].flat().filter((name) => typeof name === 'string').map(nameOf) }] : [];
  });
}

/** A screen that is to show in two places is there twice: { files, places }, the second time under a name of its own. */
export function withCopies(files, places) {
  const all = { ...files };
  const taken = new Set([...Object.keys(files).map(nameOf), ...places.flatMap(({ screens }) => screens)]);
  const seen = new Set();
  const now = places.map(({ screens, ...place }) => {
    const copies = new Map();
    for (const name of screens) {
      if (!seen.has(name) || !files[`${name}.json`]) continue;
      const copy = freeName(name, taken);
      taken.add(copy);
      copies.set(name, copy);
    }
    screens.forEach((name) => seen.add(name));
    for (const [name, copy] of copies) {
      // (Where one leads to the other, the copies do so, too.)
      const inLayout = (text) => [...copies].reduce((one, [a, b]) => one.replaceAll(new RegExp(`("opens"\\s*:\\s*)"${a}"`, 'g'), `$1"${b}"`), text);
      all[`${copy}.json`] = inLayout(files[`${name}.json`]);
      if (files[`${name}.js`]) all[`${copy}.js`] = [...copies].reduce((code, [a, b]) => renameInCode(code, 'SCREEN', a, b), files[`${name}.js`]);
    }
    return { ...place, screens: screens.map((name) => copies.get(name) || name) };
  });
  return { files: all, places: now };
}

/** The places of the project: named, as placesNamed gives them; screens: the names of all that are there; was: the places until now; asked: where it was to show, for an answer that doesn't say. */
export function placesFrom(named, { screens, was = {}, asked = [] }) {
  const all = Object.fromEntries(Object.entries(was).map(([id, place]) => [id, { ...place, screens: [] }]));
  const placed = new Set();
  for (const { id, title, screens: own } of named.length || Object.keys(was).length ? named : asked.map((id) => ({ id, screens: [] }))) {
    const fresh = own.filter((name) => screens.includes(name) && !placed.has(name));
    fresh.forEach((name) => placed.add(name));
    all[id] = { ...all[id], ...(title && { title }), screens: [...(all[id]?.screens || []), ...fresh] };
  }
  // One that no place names stays where it was. Else it goes where there is none yet, or to the first ones.
  for (const name of screens) {
    if (placed.has(name)) continue;
    const before = Object.keys(was).find((id) => was[id].screens.includes(name));
    const place = all[before] || Object.values(all).find((one) => !one.screens.length) || Object.values(all)[0] || (all.page = { screens: [] });
    place.screens.push(name);
  }
  return Object.fromEntries(Object.entries(all).filter(([, place]) => place.screens.length));
}
