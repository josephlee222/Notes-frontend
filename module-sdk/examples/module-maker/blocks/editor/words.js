// What Blockly itself says, in the language of the person: read out to those who can't see the blocks, mostly.
import * as Blockly from 'blockly/core';
import * as en from 'blockly/msg/en';
import { language } from 'notes-kit/react';

const OTHERS = { ja: () => import('blockly/msg/ja'), 'zh-Hans': () => import('blockly/msg/zh-hans'), 'zh-Hant': () => import('blockly/msg/zh-hant') };
let now = '';
export async function loadWords() {
  const id = language();
  if (now === id) return;
  const more = await OTHERS[id]?.().catch(() => null);
  Blockly.setLocale({ ...en, ...more });
  now = id;
}
export const wordsAreHere = () => now === language();
