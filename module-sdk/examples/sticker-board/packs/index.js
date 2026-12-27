// The sets of stickers, in the order they are in on the tray. A new set is one more line here.
import animals from './animals.js';
import days from './days.js';
import food from './food.js';
import outside from './outside.js';
import tape from './tape.js';
import trips from './trips.js';

export const PACKS = [animals, food, outside, trips, days, tape];

const byId = new Map(PACKS.flatMap((pack) => pack.stickers.map((s) => [s.id, s])));
/** The sticker with this id, or null. */
export const stickerOf = (id) => byId.get(id) || null;
