import { createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { installFocusRing } from '../../../src/focusRing.js';
import { connect, fitHeight } from '../../notes-sdk.js';
import { speak } from '../texts.js';
import { Alone, Frame } from './frame.jsx';

let root = null;
let hello = null;

/**
 * Draw your page, in the app's look and language: start(App, { texts }). texts: your words in other languages, as in speak(). This says hello to the app,
 * so call it once, right when your script runs; App can use everything from the SDK. In a menu action the dialog opens once App draws something.
 */
export async function start(App, { texts } = {}) {
  // (The preview runs the script again when it changed: then on with the same page.)
  if (!root) {
    installFocusRing();
    root = createRoot(document.getElementById('root') || document.body.appendChild(document.createElement('div')));
    hello = connect();
  }
  try {
    const it = await hello;
    await speak(it.language, texts);
    root.render(createElement(StrictMode, null, createElement(Frame, { hello: it }, createElement(App))));
    if (it.slot?.type === 'note_action') fitHeight();
    return it;
  } catch (e) {
    if (e.code !== 'timeout') throw e;
    root.render(createElement(Alone));
    return null;
  }
}
