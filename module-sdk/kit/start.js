// How a page without React begins.
import { connect } from '../notes-sdk.js';
import { el } from './elements.js';
import { speak, t } from './texts.js';

/**
 * Say hello to the app and then draw: start({ title: 'Recipes', texts: TEXTS, run({ context, slot }) { … } }).
 *   title   what the page is called, in English: the browser's tab gets its translation
 *   texts   your words in other languages, as in speak()
 *   run     draws the page; it gets what connect() gives
 *   again   for a code block whose texts are fetched: then run() draws at once, before the app measures it, and again() draws once more when
 *           the words are there (not in English, which has nothing to wait for)
 *   compact smaller buttons and lists, for a code block or a narrow panel
 * Opened outside the app, the page says so.
 */
export async function start({ title, texts, run, again, compact }) {
  let hello;
  if (compact) document.body.classList.add('compact');
  try {
    hello = await connect();
  } catch (e) {
    if (e.code !== 'timeout') throw e;
    document.body.append(el('div', { class: 'message' }, el('h2', null, title), el('p', null, 'Open this page from the Notes app.')));
    return null;
  }
  const spoken = speak(hello.language, texts);
  const fetched = typeof texts?.[hello.language] === 'function';
  const name = () => title && (document.title = t(title));
  if (!again) await spoken;
  name();
  await run(hello);
  if (again && fetched) {
    await spoken;
    name();
    again();
  }
  return hello;
}
