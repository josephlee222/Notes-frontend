// Writing words for the board, in a dialog that shows them as they will be.
import { SHEETS } from './colours.js';
import { dialog } from './dialog.js';
import { el, isComposing } from './dom.js';
import { t } from './i18n.js';
import { KINDS, STYLES } from './kinds.js';
import { nodesOf } from './parts.js';
import { MOST_LETTERS } from './writing.js';

let last = { style: 'note', colour: 'yellow' };

const pictureOf = (item) => {
  const box = KINDS.words.box(item);
  return el('span', { class: 'picture-of', 'data-w': box.w, 'data-h': box.h, style: { width: `${box.w}px`, height: `${box.h}px` } }, nodesOf(KINDS.words.parts(item), box));
};
/** In the middle of a frame, and small enough for it. */
function show(frame, item, width, height) {
  const picture = pictureOf(item);
  const by = Math.min(1, width / picture.dataset.w, height / picture.dataset.h);
  picture.style.transform = `translate(-50%, -50%) scale(${by})`;
  frame.replaceChildren(picture);
}

/** Write something new, or change this. Resolves with { text, style, colour }, or null. */
export function askWords(item) {
  let { style, colour } = item || last;
  let on = () => {};
  const example = t('Hello!');
  const field = el('textarea', { rows: 3, maxlength: MOST_LETTERS, placeholder: t('Write something'), 'aria-label': t('Words'), 'data-focus': true }, item?.text || '');
  const preview = el('div', { class: 'preview', 'aria-hidden': 'true' });
  const styles = STYLES.map((s) => el('button', { type: 'button', class: 'style', onclick: () => ((style = s.id), draw()) }, el('span', { class: 'sample', 'aria-hidden': 'true' }), el('span', null, t(s.name))));
  const colours = SHEETS.map((c) => el('button', { type: 'button', class: 'dot', 'aria-label': t(c.name), title: t(c.name), style: { '--dot': c.strong }, onclick: () => ((colour = c.id), draw()) }));
  const read = () => field.value.replace(/\s+$/, '').replace(/^\s*\n/, '');
  function draw() {
    const text = read();
    show(preview, { text: text || example, style, colour }, Math.min(340, innerWidth - 80), 150);
    preview.classList.toggle('example', !text);
    styles.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(STYLES[i].id === style));
      show(b.firstChild, { text: 'Aa', style: STYLES[i].id, colour, snug: true }, 58, 44);
    });
    colours.forEach((b, i) => b.setAttribute('aria-pressed', String(SHEETS[i].id === colour)));
    on(!!text.trim());
  }
  field.addEventListener('input', draw);
  field.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || isComposing(e)) return;
    e.preventDefault();
    field.form.requestSubmit();
  });
  const done = dialog({
    title: item ? t('Change the words') : t('Add words'),
    name: 'writing',
    body: [preview, field, el('div', { class: 'styles', role: 'group', 'aria-label': t('Written on') }, styles), el('div', { class: 'row colours', role: 'group', 'aria-label': t('Colour') }, colours)],
    actions: [
      { label: t('Cancel'), value: null },
      { label: item ? t('Save') : t('Add'), primary: true, value: () => (read().trim() ? { text: read(), style, colour } : undefined) },
    ],
    ready: (fn) => (on = fn),
  });
  draw();
  return done.then((value) => {
    if (value) last = { style, colour };
    return value;
  });
}
