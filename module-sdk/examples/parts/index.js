// Every part of the kit that works without React: open it with `node module-sdk/preview.mjs module-sdk/examples/parts`, and copy what you need.
import ADD from 'notes-kit/icons/Add';
import DELETE from 'notes-kit/icons/DeleteOutlined';
import EDIT from 'notes-kit/icons/EditOutlined';
import MORE from 'notes-kit/icons/MoreVert';
import { ask, button, choices, confirm, copyText, dayText, dialog, el, enter, field, grow, icon, keepFocus, kept, makeNotice, num, oncePerFrame, openMenu, percent, place, popover, retrying, select, snack, start, t, today, trouble } from 'notes-kit';
import { bar } from 'notes-sdk';
import './parts.css';

const SIZES = [
  { value: 1, label: 'Small' },
  { value: 2, label: 'Medium', hint: 'Fits most' },
  { value: 3, label: 'Large' },
];

const settings = kept('settings', { size: 2, names: ['First', 'Second'] });
const load = retrying(settings.load);
const notice = makeNotice();
const list = el('ul', { class: 'names' });
const rows = new Map(); // kept from one drawing to the next, so that nothing loses its focus

const change = (fields) => settings.set((now) => ({ ...now, ...fields }));
const names = () => settings.value.names;
const sizes = select('Size', SIZES, settings.value.size, (size) => change({ size }));

async function add() {
  const name = await ask({ title: 'New name', ok: t('Add'), taken: names(), maxLength: 30 });
  if (!name) return;
  change({ names: [...names(), name] });
  enter(rowOf(name));
}
async function rename(old) {
  const name = await ask({ title: t('Rename'), ok: t('Save'), value: old, taken: names() });
  if (name) change({ names: names().map((n) => (n === old ? name : n)) });
}
async function remove(name) {
  if (!(await confirm({ title: `Delete “${name}”?`, text: 'You can take it back for a moment.', ok: t('Delete'), danger: true }))) return;
  const at = names().indexOf(name);
  change({ names: names().filter((n) => n !== name) });
  // (Back into what there is by then: another one may have been added since.)
  snack(`“${name}” was deleted`, { undo: () => !names().includes(name) && change({ names: names().toSpliced(at, 0, name) }) });
}

const menuOf = (name) => [
  { label: t('Rename'), icon: EDIT, onPick: () => rename(name) },
  { label: 'Size', menu: () => SIZES.map((s) => ({ ...s, checked: s.value === settings.value.size, stay: true, onPick: () => change({ size: s.value }) })) },
  { divider: true },
  { label: t('Delete'), icon: DELETE, danger: true, onPick: () => remove(name) },
];
function rowOf(name) {
  if (!rows.has(name)) {
    const more = button(t('More'), { icon: MORE, round: true, 'data-key': name, 'aria-haspopup': 'menu', onclick: () => openMenu(more, menuOf(name), { label: name }) });
    rows.set(name, el('li', null, el('span', null, name), more));
  }
  return rows.get(name);
}

const draw = oncePerFrame(() => {
  // (When the row with the focus is gone, or has another name, it goes to the one in its place.)
  const at = [...list.children].findIndex((row) => row.contains(document.activeElement));
  keepFocus(list, () => place(list, names().map(rowOf)), () => (list.children[at] || list.lastChild)?.querySelector('button'));
  if (sizes.read() !== settings.value.size) sizes.set(settings.value.size);
  notice.show(settings.error ? trouble(settings.error, settings.ready ? t("This isn't saved yet. It is tried again by itself.") : t("Couldn't load this. Try again.")) : '');
});

async function write() {
  const title = field({ label: 'Title', check: (text) => (text.length < 3 ? 'At least three letters' : ''), onInput: (fine) => form.enable(fine), 'data-focus': true });
  const size = choices('Size', SIZES, settings.value.size);
  const words = grow(el('textarea', { rows: 2, 'aria-label': 'Words' }));
  let form;
  const made = await dialog({
    title: 'Something longer',
    body: [title.el, el('label', { class: 'field' }, el('span', { class: 'name' }, 'Words'), words), size.el],
    actions: [
      { label: t('Cancel'), value: null },
      { label: t('Save'), primary: true, value: () => title.read() && { title: title.read(), size: size.read() } },
    ],
    onOpen: (d) => (form = d).enable(false),
  });
  if (made) snack(`${made.title}: ${SIZES[made.size - 1].label}`);
}

start({
  title: 'Parts',
  run() {
    bar.set({ title: 'Parts', actions: [{ id: 'add', icon: ADD, label: t('Add'), onPress: add }] });
    const card = button('Card', { class: 'tonal', onclick: () => popover(card, [el('p', null, 'Something about this'), button('Fine', { class: 'text', onclick: () => snack('Fine') })], { label: 'Card' }) });
    document.body.append(
      el(
        'main',
        null,
        notice.el,
        list,
        el('p', { class: 'line' }, button(t('Add'), { icon: ADD, class: 'primary', onclick: add }), button('Something longer', { class: 'tonal', onclick: write }), card, button('Copy', { class: 'text', onclick: () => snack(copyText(names().join('\n')) ? 'Copied' : "That didn't work") })),
        el('p', { class: 'line' }, sizes.el, el('span', { class: 'chip' }, icon(EDIT), num(1234.5)), el('span', { class: 'chip' }, percent(0.93)), el('span', { class: 'chip' }, dayText(today()))),
        el('div', { class: 'skeleton', style: { height: '3rem' } }),
        el('div', { class: 'spinner', role: 'progressbar', 'aria-label': t('Loading') }),
      ),
    );
    settings.onChange(draw);
    draw();
    return load();
  },
});
