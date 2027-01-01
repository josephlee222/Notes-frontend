// What a screen is called for people. Plain, without React, as the blocks say it, too.
import { t } from '../../../kit/texts.js';
import { PLACES } from '../model/catalogue.js';

/** Its title, else what it is. */
export function screenTitle(project, name) {
  if (name === 'shared') return t('Shared functions');
  const screen = project.screens[name];
  if (screen?.title) return screen.title;
  const place = PLACES.find(({ id }) => project.places[id]?.screens[0] === name);
  return place ? (place.id === 'page' ? t('Main screen') : t(place.name)) : name;
}
