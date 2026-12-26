// The fields for a card's text, for its dialog (cardform.js) and the note's block (block.js).
import { hasGaps, parse, toText } from './cards.js';
import { el, grow, isEnter } from './dom.js';
import { t } from './words.js';

/** The fields for a card's text. read(): the card, or null while something is missing. onDone: Enter in the last field
 *  calls it, instead of starting a new line. */
export function cardFields(card, { onInput = () => {}, onDone = null } = {}) {
  // (New ones say what they are for.)
  const area = (label, value, more) => grow(el('textarea', { class: 'field', rows: 1, maxLength: 5000, 'aria-label': label, oninput: () => (look(), onInput()), ...more }, value));
  const front = area(t('Front'), card?.front || '', { 'data-focus': '', placeholder: card ? null : t('A word, or a sentence with a {{gap}}') });
  const back = area(t('Back'), card?.back || '', { placeholder: card ? null : t('Meaning or answer') });
  const both = el('input', { type: 'checkbox', checked: !!card?.both });
  const backName = el('span');
  const backBox = el('div', { class: 'named' }, backName, back);
  const bothBox = el('label', { class: 'check' }, both, el('span', null, t('Ask both ways')));
  const note = el('p', { class: 'note' }, t('Words in {{double braces}} are asked, the rest is shown.'));
  const name = el('span');
  const gaps = () => hasGaps(front.value, back.value.trim());
  function look() {
    name.textContent = gaps() ? t('Sentence') : t('Front');
    backName.textContent = gaps() ? t('Shown with the answer') : t('Back');
    note.hidden = !gaps();
    bothBox.hidden = gaps();
  }
  look();
  // Enter goes on to the back and Shift+Enter makes a new line, as in the side panel's form.
  front.onkeydown = back.onkeydown = (e) => {
    if (!isEnter(e) || e.shiftKey || e.ctrlKey || e.metaKey) return;
    if (e.target === back && !onDone) return;
    e.preventDefault();
    if (e.target === back) onDone();
    else back.focus();
  };
  return {
    el: [el('div', { class: 'named' }, name, front), note, backBox, bothBox],
    front,
    both: bothBox,
    read() {
      const [f, b] = [front.value.trim(), back.value.trim()];
      const made = gaps() ? { front: f, back: b, both: false, gaps: true } : f && b ? { front: f, back: b, both: both.checked } : null;
      // (Read as it will be from the note: a both-ways card over several lines is written as two.)
      return made && parse(toText(made)).cards.length ? made : null;
    },
    /** Start again with another card, or none. */
    fill(next) {
      front.value = next?.front || '';
      back.value = next?.back || '';
      if (next) both.checked = !!next.both;
      for (const field of [front, back]) field.dispatchEvent(new Event('input'));
    },
    get empty() {
      return !front.value.trim() && !back.value.trim();
    },
    miss: () => (front.value.trim() ? back : front).focus(),
  };
}
