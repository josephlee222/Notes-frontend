// The fields for a card's text, for its dialog (cardform.js), the side panel and the note's block (block.js).
import { el, grow, isEnter, t } from 'notes-kit';
import { hasGaps, parse, toText } from './cards.js';
import './fields.css';

/** The fields for a card's text. read(): the card, or null while something is missing. onDone: Enter in the last field
 *  calls it, instead of starting a new line. typed: what was typed before, to go on with. named: whether what they are for stands above
 *  them, or only screen readers hear it. */
export function cardFields(card, { onInput = () => {}, onDone = null, typed = card, named = true } = {}) {
  // Enter goes on to the back and Shift+Enter makes a new line.
  const onkeydown = (e) => {
    if (!isEnter(e) || e.shiftKey || e.ctrlKey || e.metaKey) return;
    if (e.target === back && !onDone) return;
    e.preventDefault();
    if (e.target === back) onDone();
    else back.focus();
  };
  // (New ones say what they are for.)
  const area = (label, value, more) => grow(el('textarea', { rows: 1, maxLength: 5000, dir: 'auto', 'aria-label': label, oninput: () => (look(), onInput()), onkeydown, ...more }, value));
  const front = area(t('Front'), typed?.front || '', { 'data-focus': true, placeholder: card ? null : t('A word, or a sentence with a {{gap}}') });
  const back = area(t('Back'), typed?.back || '', { placeholder: card ? null : t('Meaning or answer') });
  const both = el('input', { type: 'checkbox', checked: !!typed?.both, onchange: onInput });
  const name = el('span', { class: named ? 'name' : 'sr' });
  const backName = name.cloneNode();
  const bothBox = el('label', { class: 'check' }, both, el('span', null, t('Ask both ways')));
  const note = el('p', { class: 'note' }, t('Words in {{double braces}} are asked, the rest is shown.'));
  // (A Q:/A: card can have {{braces}} that aren't gaps: it stays one.)
  const ordinary = !!card && !card.gaps && hasGaps(card.front, card.back);
  const gaps = () => !ordinary && hasGaps(front.value, back.value.trim());
  function look() {
    name.textContent = gaps() ? t('Sentence') : t('Front');
    backName.textContent = gaps() ? t('Shown with the answer') : t('Back');
    note.hidden = !gaps();
    bothBox.hidden = gaps();
  }
  look();
  return {
    el: [el('label', { class: 'field' }, name, front), note, el('label', { class: 'field' }, backName, back), bothBox],
    front,
    both: bothBox,
    read() {
      const [f, b] = [front.value.trim(), back.value.trim()];
      if (card && f === card.front && b === card.back && (card.gaps || both.checked === !!card.both)) return card;
      const made = gaps() ? { front: f, back: b, both: false, gaps: true } : f && b ? { front: f, back: b, both: both.checked } : null;
      if (!made) return null;
      // (As it will be read from the note. A both-ways card over several lines is written as two.)
      const [now, more] = parse(toText(made)).cards;
      return more ? made : now || null;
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
    /** What is in them. */
    get now() {
      return { front: front.value.trim(), back: back.value.trim(), both: both.checked };
    },
    miss: () => (front.value.trim() ? back : front).focus(),
  };
}
