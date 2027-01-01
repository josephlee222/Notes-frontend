// What an icon is called where only its name is known: 'LocalCafe', as MUI has it. (icons.js is large, and only the picker needs it.)
import { t } from '../../../../kit/texts.js';

/** 'LocalCafe' -> 'Local cafe' */
export const spaced = (name) => {
  const text = name.replace(/(\p{Ll})(\p{Lu}|\d)/gu, '$1 $2').toLowerCase();
  return text[0].toUpperCase() + text.slice(1);
};
/** As it is in the texts. Each has a word before it there: as a word of the maker, “Block” or “Send” may mean something else than the picture. */
export const iconText = (name) => `icon: ${spaced(name)}`;
/** What it is called in the language of the person. In English, and when there is no translation: 'Local cafe'. */
export const iconName = (name) => {
  const own = t(iconText(name));
  return own === iconText(name) ? spaced(name) : own;
};
