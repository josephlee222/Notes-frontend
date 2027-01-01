// What Blockly itself says, in the language of the person: read out to those who can't see the blocks, mostly.
import * as Blockly from 'blockly/core';
import * as en from 'blockly/msg/en';
import { language } from 'notes-kit/react';

const OTHERS = { ja: () => import('blockly/msg/ja'), 'zh-Hans': () => import('blockly/msg/zh-hans'), 'zh-Hant': () => import('blockly/msg/zh-hant') };
/** What Blockly has in English only, or calls by another word than the maker does, for the languages that have such a file. */
const OURS = { ja: () => import('./said-ja.js'), 'zh-Hans': () => import('./said-zh-Hans.js'), 'zh-Hant': () => import('./said-zh-Hant.js') };
let now = '';
export async function loadWords() {
  const id = language();
  if (now === id) return;
  const [more, ours] = await Promise.all([OTHERS, OURS].map((all) => all[id]?.().catch(() => null)));
  Blockly.setLocale({ ...en, ...more, ...ours?.default });
  now = id;
}
export const wordsAreHere = () => now === language();
