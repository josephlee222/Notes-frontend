// Parts that hold other parts, and lists: what is in them is drawn once for each thing.
import NOTE from 'notes-kit/icons/StickyNote2Outlined';
import { animate, el, icon, leave, place, refill, titleOf } from 'notes-kit';
import { sorted } from '../functions.js';
import { compile, isYes } from '../expr.js';
import { namesOf } from '../texts.js';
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
        turn(!p.design && p.pressable);
        p.children(node);
      },
    };
  },
};

/** The things of a list, as they show: those that fit, in order, no more than there may be. */
function things(p) {
  let list = p.value('items', []);
  if (!Array.isArray(list)) list = list && typeof list === 'object' ? Object.values(list) : [];
  let all = list.map((item, index) => ({ item, index }));
  const { only, sortBy, down, most } = p.props;
  if (only && !compile(only).error) all = all.filter((at) => isYes(compile(only).run(namesOf({ ...p.scope, ...at }))));
  if (sortBy) {
    const places = sorted(all.map(({ item }, i) => ({ i, by: item?.[sortBy] ?? item })), 'by', down);
    all = places.map(({ i }) => all[i]);
  } else if (down) all.reverse();
  return +most ? all.slice(0, +most) : all;
}

const SOFT = 40; // no more things than this come and go softly at once: to measure and move a thousand takes long

export const list = {
  make(p) {
    const node = el('div', { role: 'list' });
    const nothing = el('p', { class: 'nothing' });
    const rows = new Map(); // key -> { el, turn, at }
    let first = true;
    return {
      el: node,
      update() {
        const { look = 'lines' } = p.props;
        put(node, { className: `part list ${look}` });
        let all = things(p);
        // (On the canvas a few are enough: the first is the one that is planned, the others show how it goes on.)
        if (p.design) all = (all.length ? all : p.samples(p.props.items).map((item, index) => ({ item, index }))).slice(0, 3);
        const next = new Map();
        const seen = new Map(); // (the same text twice in a list is two things)
        for (const at of all) {
          const isThing = at.item && typeof at.item === 'object';
          const name = !isThing ? `${typeof at.item} ${at.item}` : at.item.id == null ? `at ${at.index}` : `# ${at.item.id}`;
          const times = (seen.get(name) || 0) + 1;
          seen.set(name, times);
          const key = `${times} ${name}`;
          let it = rows.get(key);
          if (!it) {
            const line = el('div', { class: 'item', role: 'listitem' });
            const inner = el('div', { class: 'column gap-small' });
            line.append(inner);
            it = { el: line, inner, at, isNew: true };
            it.turn = pressable(inner, (e) => p.press(e, it.at));
          }
          it.at = at;
          it.turn(!p.design && p.pressable);
          p.children(it.inner, at);
          if (p.design) it.el.toggleAttribute('data-copy', next.size > 0);
          next.set(key, it);
        }
        const gone = [...rows].filter(([key]) => !next.has(key)).map(([, it]) => it);
        const fresh = [...next.values()].filter((it) => it.isNew);
        for (const it of gone) {
          p.drop(it.inner);
          if (p.design || gone.length > SOFT) {
            it.el.remove();
            continue;
          }
          // (It closes up instead of jumping.)
          it.el.style.overflow = 'hidden';
          leave(it.el, { frames: [{ height: `${it.el.offsetHeight}px`, opacity: 1 }, { height: 0, opacity: 0, paddingBlock: 0 }], duration: 200 });
        }
        const going = [...node.children].filter((n) => n.inert);
        rows.clear();
        next.forEach((it, key) => rows.set(key, it));
        const words = p.text('empty');
        say(nothing, words);
        // (What is on its way out stays between the others until it is gone.)
        const shown = [...next.values()].map((it) => it.el);
        if (going.length) [...node.children].forEach((n, i) => n.inert && shown.splice(Math.min(i, shown.length), 0, n));
        place(node, [!next.size && words && nothing, ...shown]);
        for (const it of fresh) {
          if (!first && !p.design && fresh.length <= SOFT) animate(it.el, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
          it.isNew = false;
        }
        first = false;
      },
      remove: () => rows.forEach((it) => p.drop(it.inner)),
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
            : [words && el('p', { class: 'nothing' }, words)],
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
