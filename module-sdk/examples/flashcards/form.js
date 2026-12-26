// The form for a lot of cards at once, typed, pasted or from a file: a new deck, or more cards for one there is.
import { asks, fromText } from './cards.js';
import { el, icon, isComposing } from './dom.js';
import { decode, fromFile } from './import.js';
import { ui } from './notes-sdk.js';
import { language, list, t, tn } from './words.js';

const MOST = 2_000_000; // characters in a file: more than fits in a note

export const example = () => t('bonjour :: hello\nle chat ::: the cat\nParis is in {{France}}');

/**
 * The form. named: ask for a name, too. save({ name, cards, odd }) keeps them and resolves with true when that worked, a
 * text to leave in the form when only a part of it was kept, or false; onClose() takes the form away. start: text to begin
 * with. The form has `text`, what is typed now, and `saving`.
 */
export function cardsForm({ title, named = false, action, save, onClose, start = '' }) {
  const name = named ? el('input', { class: 'field', type: 'text', maxLength: 200, placeholder: t('Name, like French words'), 'aria-label': t('Name') }) : null;
  const text = el('textarea', { class: 'field', rows: 6, placeholder: example(), 'aria-label': t('Cards, one on each line'), spellcheck: 'false', dir: 'auto' }, start);
  const found = el('p', { class: 'found', role: 'status' });
  const submit = el('button', { class: 'button primary', type: 'submit' }, action);
  const file = el('input', { type: 'file', hidden: true, accept: '.txt,.csv,.tsv,.md,text/plain,text/csv,text/tab-separated-values' });
  const read = () => fromText(text.value);
  const count = () => {
    const { cards, odd } = read();
    submit.disabled = !cards.length && !name?.value.trim();
    found.textContent = !text.value.trim()
      ? t('One card on each line: question :: answer. You can also paste two columns from a spreadsheet.')
      : list([tn(asks(cards).length, '{n} card', '{n} cards'), odd.length && tn(odd.length, '{n} line has no “::” yet', '{n} lines have no “::” yet')]);
  };
  // (Not on every letter: a file can bring thousands of lines.)
  let soon = 0;
  text.oninput = () => {
    clearTimeout(soon);
    if (text.value.length < 20_000) count();
    else soon = setTimeout(count, 300);
  };
  file.onchange = async () => {
    const [picked] = file.files;
    file.value = '';
    if (!picked) return;
    try {
      if (picked.size > MOST) throw new Error('too large');
      const made = fromFile(picked.name, decode(new Uint8Array(await picked.arrayBuffer()), language()));
      if (!made.text) throw new Error('empty');
      text.value = [text.value.trimEnd(), made.text].filter(Boolean).join('\n');
      if (name && !name.value) name.value = picked.name.replace(/\.\w+$/, '').replace(/__/g, ' ').trim();
      count();
      text.focus();
    } catch {
      ui.toast(t("Couldn't read this file. Try a text or CSV file."));
    }
  };
  if (name) {
    name.oninput = count;
    name.onkeydown = (e) => {
      if (e.key !== 'Enter' || isComposing(e)) return;
      e.preventDefault();
      text.focus();
    };
  }
  const fields = el(
    'fieldset',
    null,
    name,
    text,
    found,
    file,
    el(
      'div',
      { class: 'form-foot' },
      el('button', { class: 'button text file', type: 'button', onclick: () => file.click() }, icon('file'), t('Open a file')),
      el('button', { class: 'button text', type: 'button', onclick: onClose }, t('Cancel')),
      submit,
    ),
  );
  const form = el(
    'form',
    {
      class: 'cards-form',
      'aria-label': title,
      onkeydown: (e) => {
        if (isComposing(e)) return;
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !submit.disabled) form.requestSubmit();
      },
      onsubmit: async (e) => {
        e.preventDefault();
        if (submit.disabled || fields.disabled) return;
        const made = read();
        fields.disabled = true; // (nothing typed now would go along)
        const left = await save({ name: name?.value.trim() || '', ...made });
        if (left === true) return;
        fields.disabled = false;
        if (typeof left === 'string') {
          text.value = left;
          count();
        }
        text.focus();
      },
    },
    fields,
  );
  count();
  return {
    node: form,
    focus: () => (name || text).focus(),
    get text() {
      return text.value;
    },
    get saving() {
      return fields.disabled;
    },
  };
}
