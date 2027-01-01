// Dialogs, drawn like the app's own.
import { bar } from '../notes-sdk.js';
import { el, giveBack, topmost } from './elements.js';
import { field } from './fields.js';
import { isEnter } from './keys.js';
import { animate } from './motion.js';
import { reveal } from './popover.js';
import { t } from './texts.js';

let made = 0;

/**
 * A frame that is only as tall as its page (a code block, a menu action) has no room for a dialog when there is little on the page: then the page is as tall as
 * the dialog needs, for as long as it is open. And in the middle of a tall one it can be out of sight. Gives a function that ends it.
 */
function makeRoom(form) {
  const page = document.documentElement;
  if (!page.style?.overflowY) return () => {}; // (what fitHeight() of the SDK sets)
  const fit = () => (page.style.minHeight = `${form.offsetHeight + 32}px`);
  fit();
  const watch = new ResizeObserver(fit); // (a field may say what is wrong with it)
  watch.observe(form);
  setTimeout(() => form.isConnected && reveal(form), 200);
  return () => {
    watch.disconnect();
    page.style.minHeight = '';
  };
}

/**
 * A dialog. Resolves once it is gone: with the value of the action that was picked, or null when it was dismissed.
 *   title, body     words, and the elements under them. The one with `data-focus` gets the focus
 *   actions         [{ label, value, primary?, danger?, start? }], the primary one last. value may be a function; when that gives
 *                   undefined the dialog stays. Enter in a one-line field picks the primary one, Ctrl+Enter in any.
 *                   start: at the other end
 *   onOpen          gets { enable(on), finish(value) }: to turn the primary button on and off, and to end the dialog
 *   name            a class of your own; `wide` is one that there is
 */
export function dialog({ title, body = [], actions, onOpen, name = '' }) {
  return new Promise((resolve) => {
    const before = document.activeElement;
    const id = `dialog-${++made}`;
    let over = false;
    const finish = (value) => {
      if (over || value === undefined) return;
      over = true;
      uncover();
      leaveRoom();
      // (Only when it is gone: before that nothing beside it can have the focus, or be read out.)
      animate(root, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }).then(() => {
        root.close();
        root.remove();
        topmost().append(...root.querySelectorAll(':scope > :not(form)')); // (a message that came in it stays for as long as it would)
        if (!before?.isConnected) giveBack(before); // (else the browser did)
        resolve(value);
      });
    };
    const take = (a) => over || finish(typeof a.value === 'function' ? a.value() : a.value);
    const primary = actions.find((a) => a.primary);
    const buttons = actions.map((a) =>
      el('button', { type: a.primary ? 'submit' : 'button', class: ['button', a.primary ? 'tonal' : 'text', a.danger && 'danger', a.start && 'start'].filter(Boolean).join(' '), onclick: a.primary ? null : () => take(a) }, a.label),
    );
    const foot = el('div', { class: 'dialog-actions' }, buttons);
    const form = el('form', { novalidate: true, onsubmit: (e) => (e.preventDefault(), primary && take(primary)) }, el('h2', { id }, title), el('div', { class: 'dialog-body' }, body), foot);
    const root = el('dialog', { class: `dialog ${name}`.trim(), 'aria-labelledby': id }, form);
    const text = root.querySelector('.dialog-body > p');
    if (text) root.setAttribute('aria-describedby', (text.id ||= `${id}-text`)); // (or it isn't read out: the focus is on a button)
    root.addEventListener('cancel', (e) => (e.preventDefault(), finish(null)));
    // What is typed or pasted in it is not for the page under it.
    for (const type of ['copy', 'cut', 'paste', 'keyup']) root.addEventListener(type, (e) => e.stopPropagation());
    root.addEventListener('keydown', (e) => {
      e.stopPropagation();
      // (Whoever still holds down the key that brought it up hasn't answered it.)
      if (e.repeat && isEnter(e) && !e.target.matches('textarea')) return e.preventDefault();
      const main = buttons[actions.indexOf(primary)];
      // (On another button it is for that one, as Enter is: whoever is on Cancel doesn't mean Delete.)
      if (!isEnter(e) || !(e.ctrlKey || e.metaKey) || !main || main.disabled || (e.target !== main && buttons.includes(e.target))) return undefined;
      e.preventDefault();
      return take(primary);
    });
    // A click beside it closes it: not a press on its scrollbar, nor one that began inside, selecting text say. (And not the press
    // itself, or what is under the dialog would get the click.)
    let down = false;
    const beside = (e) => {
      const box = root.getBoundingClientRect();
      return e.target === root && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom);
    };
    root.addEventListener('pointerdown', (e) => (down = beside(e)));
    root.addEventListener('click', (e) => down && beside(e) && finish(null));
    // A field that gets the focus is scrolled to above the buttons. (They themselves are always in sight: for one of those the title would be scrolled away.)
    root.addEventListener('focusin', (e) => (root.style.scrollPaddingBottom = buttons.includes(e.target) ? '' : `${foot.offsetHeight}px`));
    document.body.append(root);
    root.showModal();
    const uncover = bar.cover('dim', () => finish(null));
    const leaveRoom = makeRoom(form);
    onOpen?.({ enable: (on) => primary && (buttons[actions.indexOf(primary)].disabled = !on), finish });
    // (Not on what can't be taken back: Enter would be too quick.)
    const first = root.querySelector('[data-focus]') || root.querySelector('input:checked, select') || buttons.findLast((b) => !b.matches('.danger')) || buttons[0];
    first?.focus({ preventScroll: true });
    // It opens at its title. (showModal() itself went to the first thing that can have the focus, which in a long text is a button at its end.)
    // A field may be further down in a low window, and then under the buttons, which Firefox doesn't mind.
    root.scrollTop = 0;
    if (!buttons.includes(first)) first?.scrollIntoView({ block: 'nearest' });
    first?.setAttribute('data-focus', ''); // (in a menu action it can't have it yet: see begin() in the SDK)
    if (first?.matches('input')) first.select(); // (a number as well; where there is nothing to select it does nothing)
    animate(root, [{ opacity: 0, transform: 'scale(0.95)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
  });
}

/** Whether to go on: if (await confirm({ title: t('Delete this deck?'), text, ok: t('Delete'), danger: true })) … */
export const confirm = async ({ title, text, ok, danger }) =>
  !!(await dialog({ title, body: text ? [el('p', null, text)] : [], actions: [{ label: t('Cancel'), value: null }, { label: ok, value: true, primary: true, danger }] }));

/**
 * Ask for a name, or another line of text: null when it was dismissed.
 *   ask({ title: t('New board'), ok: t('Create'), taken: boards.map((b) => b.name) })
 * value: what is there already; taken: names that are in use; clean: what is made of the text (spaces at its ends go anyway); more: elements
 * under the field; the rest goes to field(): label, hint, placeholder, maxLength, check.
 */
export function ask({ title, ok, value = '', taken = [], clean = (text) => text.replace(/\s+/g, ' ').trim(), label = t('Name'), check = () => '', more = [], ...rest }) {
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  let enable = () => {};
  const line = field({
    label,
    value,
    maxLength: 60,
    enterkeyhint: 'done',
    'data-focus': true,
    ...rest,
    check: (text) => (!clean(text) ? ' ' : clean(text) !== value && taken.some((name) => name !== value && same(name, clean(text))) ? t('There is one with this name already') : check(clean(text))),
    onInput: (fine) => enable(fine),
  });
  return dialog({
    title,
    body: [line.el, more],
    actions: [{ label: t('Cancel'), value: null }, { label: ok, primary: true, value: () => (line.read() === undefined ? undefined : clean(line.input.value)) }],
    onOpen: (d) => {
      enable = d.enable;
      enable(!!clean(value));
    },
  });
}
