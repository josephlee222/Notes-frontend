// "Copy for translation" and what belongs to it, for the buttons of a computer and the menu of a phone.
import { copyText, num, openMenu, snack, t, tn } from 'notes-kit/react';
import { asked, askFor } from './exchange.js';
import { languageName } from './languages.js';
import { LanguagesSheet } from './LanguagesSheet.jsx';
import { PasteSheet } from './PasteSheet.jsx';

export const pasteAnswer = ({ show }) => show(PasteSheet);
export const chooseLanguages = ({ show }) => show(LanguagesSheet);

/** Put the request on the clipboard, and say how it goes on. */
export function copyAsk(open, languages, all = false) {
  const wanted = Object.values(asked(open.project, languages, { all })).flat().length;
  if (!wanted) return void snack(t('Nothing is missing.'));
  if (!copyText(askFor(open.project, languages, { all }))) return void snack(t("This couldn't be copied. Try again."));
  return void snack(tn(wanted, '{n} text is copied. Give it to an AI app or to someone who translates.', '{n} texts are copied. Give them to an AI app or to someone who translates.'), { action: { label: t('Paste answer'), run: () => pasteAnswer(open) } });
}

/** What can be copied: what is missing, or everything, in all languages or in one. */
export function copyItems(open, progress) {
  const { languages } = open.project;
  const missing = (l) => progress[l].missing.length;
  const sum = languages.reduce((n, l) => n + missing(l), 0);
  const item = (label, ls, all, hint) => ({ label, hint: num(hint), disabled: !hint, onPick: () => copyAsk(open, ls, all) });
  const list = (all, of) => [languages.length > 1 && item(t('All languages'), languages, all, languages.reduce((n, l) => n + of(l), 0)), ...languages.map((l) => item(languageName(l), [l], all, of(l)))];
  return [{ heading: t('What is missing') }, ...(sum ? list(false, missing) : [{ label: t('Nothing is missing'), disabled: true }]), { divider: true }, { heading: t('Everything, to have it looked over') }, ...list(true, (l) => progress[l].total)].filter(Boolean);
}
export const openCopyMenu = (e, open, progress) => openMenu(e, copyItems(open, progress), { label: t('Copy for translation') });
