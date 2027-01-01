// Fields, for dialogs and for the page itself.
import DOWN from 'notes-kit/icons/KeyboardArrowDown';
import { el, icon } from './elements.js';

let made = 0;

/**
 * A line of text with its label. Gives { el, input, show(), read() }; read() is what is typed, or undefined when something is wrong
 * with it. check(text): what is wrong, or ''; a space when that needs no words, as for an empty field. onInput(fine, input) runs on
 * every change. All else goes to the <input>: placeholder, maxLength, type, 'data-focus'.
 */
export function field({ label, value = '', hint = '', check = () => '', onInput, ...props }) {
  const name = el('span', { class: 'name', id: `name-${++made}` }, label);
  const note = el('span', { class: 'note', id: `note-${made}` }, hint);
  // (Called by its name alone: the note is in the <label>, too.)
  const input = el('input', { type: 'text', value, autocomplete: 'off', 'aria-labelledby': name.id, 'aria-describedby': note.id, ...props });
  const show = () => {
    const wrong = input.value ? check(input.value) : '';
    note.textContent = wrong.trim() || hint;
    note.classList.toggle('wrong', !!wrong.trim());
    input.setAttribute('aria-invalid', String(!!wrong));
    onInput?.(!check(input.value), input);
  };
  input.addEventListener('input', show);
  return { el: el('label', { class: 'field' }, name, input, note), input, show, read: () => (check(input.value) ? undefined : input.value) };
}

/** Round buttons to pick one from: options [{ value, label, hint? }]. Gives { el, read() }; onPick(value) runs at once. */
export function choices(label, options, value, onPick) {
  const name = `choices-${++made}`;
  const inputs = options.map((o) => el('input', { type: 'radio', name, checked: o.value === value, onchange: () => onPick?.(o.value) }));
  const node = el(
    'div',
    { class: 'choices', role: 'radiogroup', 'aria-label': label },
    options.map((o, i) => el('label', null, inputs[i], el('span', { class: 'label' }, o.label, o.hint && el('small', null, o.hint)))),
  );
  return { el: node, read: () => options[inputs.findIndex((i) => i.checked)]?.value };
}

/** The device's own list to pick from: options [{ value, label }]. The rest goes to the <select>. Gives { el, input, read(), set(value, options?) }. */
export function select(label, options, value, onPick, props) {
  let all = options;
  const input = el('select', { 'aria-label': label, onchange: () => onPick?.(all[input.selectedIndex].value), ...props });
  const set = (now, others = all) => {
    all = others;
    input.replaceChildren(...all.map((o, i) => el('option', { value: String(i), selected: o.value === now }, o.label)));
  };
  set(value);
  return { el: el('span', { class: 'select' }, input, icon(DOWN)), input, set, read: () => all[input.selectedIndex]?.value };
}

/** A button: button(t('Add'), { icon: ADD, onclick: add, class: 'primary' }). round: only its icon, with the label for whoever can't see it. Other
 *  classes that there are: tonal, text, danger. What comes after that goes in it, behind the label: a hint, a spinner. */
export const button = (label, { icon: path, round, class: name = '', ...props } = {}, ...more) =>
  el('button', { type: 'button', class: `button ${round ? 'round ' : ''}${name}`.trim(), ...(round && { 'aria-label': label, title: label }), ...props }, path && icon(path), !round && el('span', null, label), more);
