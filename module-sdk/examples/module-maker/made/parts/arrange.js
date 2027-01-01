// Parts that hold other parts, and lists: what is in them is drawn once for each thing.
import NOTE from 'notes-kit/icons/StickyNote2Outlined';
import { el, icon, refill, titleOf } from 'notes-kit';
import { keepRows, planned, things } from '../rows.js';
import { gapOf, pressable, put, say } from './tools.js';

const box = (look) => ({
  make(p) {
    const node = el('div');
    return {
      el: node,
      update() {
        put(node, { className: `part ${look(p.props)}` });
        p.children(node);
      },
    };
  },
});
export const row = box((props) => `row ${gapOf(props)} align-${props.align || 'start'}${props.wrap === false ? '' : ' wraps'}`);
export const column = box((props) => `column ${gapOf(props)} align-${props.align || 'fill'}`);
export const grid = box((props) => `grid ${gapOf(props)} cells-${props.cells || 'medium'}`);

export const card = {
  make(p) {
    const node = el('div');
    const turn = pressable(node, (e) => p.press(e));
    return {
      el: node,
      update() {
        put(node, { className: `part card column ${p.props.look || 'outlined'} ${gapOf(p.props)}` });
        p.children(node);
        turn(!p.design && p.pressable);
      },
    };
  },
};

export const list = {
  make(p) {
    const node = el('div', { role: 'list' });
    const nothing = el('p', { class: 'nothing', role: 'listitem' });
    const rows = keepRows(p, () => {
      const inner = el('div', { class: 'column gap-small' });
      return { el: el('div', { class: 'item', role: 'listitem' }, inner), inner };
    });
    return {
      el: node,
      update() {
        const { look = 'lines' } = p.props;
        put(node, { className: `part list ${look}` });
        const all = rows.draw(p.design ? planned(p, things(p), 3) : things(p));
        if (p.design) all.forEach((it, i) => it.el.toggleAttribute('data-copy', i > 0));
        const words = p.text('empty');
        say(nothing, words);
        rows.put([[node, [!all.length && words && nothing, ...all.map((it) => it.el)]]]);
      },
      remove: rows.clear,
    };
  },
};

export const notes = {
  make(p) {
    const node = el('div', { role: 'list' });
    return {
      el: node,
      update() {
        const { look = 'cards', nested, most = 10, excerpt = true } = p.props;
        put(node, { className: `part list notes ${look}` });
        // (Found by the app, which says so when there is something newer.)
        const { notes: all, error, ready } = p.notes({ label: p.raw('label'), query: p.raw('query'), nested: !!nested, limit: Math.min(+most || 10, 100) });
        const words = error ? error : ready ? p.text('empty') : '';
        refill(node, `${words} ${excerpt} ${ready} ${all.map((n) => `${n.id} ${n.updated_at} ${n.title} ${n.excerpt} ${n.color}`).join()}`, () =>
          all.length
            ? all.map((note) =>
                el(
                  'div',
                  { class: 'item', role: 'listitem' },
                  el('button', { type: 'button', class: 'found', tabindex: p.design ? -1 : null, onclick: (e) => p.press(e, { item: note }) }, icon(NOTE), el('span', { class: 'label' }, el('b', null, titleOf(note)), excerpt && note.excerpt && el('small', null, note.excerpt))),
                ),
              )
            : [words && el('p', { class: 'nothing', role: 'listitem' }, words)],
        );
      },
    };
  },
};

/** Room that the code fills itself: part('name').node. */
export const area = {
  make(p) {
    const node = el('div', { class: 'area' });
    return { el: node, update: () => p.design && node.toggleAttribute('data-empty', true) };
  },
};
