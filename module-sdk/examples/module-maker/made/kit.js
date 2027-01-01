// All that the code of a made module can use, in one file: it goes into the package as kit.js.
//   import { data, toast, when } from './kit.js';
// First the SDK and the plain half of the kit, whole; what follows is the module's own (and goes before one of the same name there).
import './made.css';

export * from 'notes-sdk';
export * from 'notes-kit';
export * from './functions.js';
export { addDays, amount, daysBetween } from './functions.js'; // (these take nothing for an answer, too)
export { back, bar, given, go, note, part, screen, start } from './app.js';
export { data, newId, plain, reset, storage } from './data.js';
export { ask, choose, confirm, tell, toast } from './messages.js';
export { show as textOf, t, tn } from './texts.js';
export { when } from './when.js';
