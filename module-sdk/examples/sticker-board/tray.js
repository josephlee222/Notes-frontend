// The tray with the stickers: one long sheet of them, set after set, with a tab for each set, and the emoji at the end.
import LATEST from 'notes-kit/icons/HistoryRounded';
import { el, icon, named, reduced, t } from 'notes-kit';
import { urlOf } from './art.js';
import { carry } from './carry.js';
import { emojiCanvas, emojiIn, EMOJIS } from './emoji.js';
import { PACKS, stickerOf } from './packs/index.js';
import { createPanel } from './panel.js';

const FACE = 'M12 18c2.28 0 4.22-1.66 5-4H7c.78 2.34 2.72 4 5 4M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2M12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8M8.5 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3m7 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3';
const RECENT = 12;

/**
 * recent(): what was used last, [{ kind, name }]. onPick(what, { stay }): add it where there is room; stay: whoever picked it goes on with
 * the keys here. onCarry(what): how big it is on the board now,
 * { w, h }. onDrop(what, p): put it at p (on the window), or nowhere when p is null.
 */
export function createTray({ recent, onPick, onCarry, onDrop, onMove }) {
  const whats = new WeakMap(); // the button of a sticker -> { kind, name }
  const sections = [];
  const tabs = el('div', { class: 'tabs', role: 'group', 'aria-label': t('Sets of stickers') });

  const one = (what) => {
    const it = what.kind === 'sticker' ? stickerOf(what.name) : null;
    if (what.kind === 'sticker' && !it) return null;
    const label = it ? named(it.name) : what.name;
    const node = el('button', { type: 'button', class: 'pick', 'aria-label': label, title: it ? label : null }, it ? el('img', { alt: '', src: urlOf(it), draggable: false, loading: 'lazy', width: it.w || 120, height: it.h || 120 }) : el('span', { class: 'glyph', 'aria-hidden': 'true' }, what.name));
    if ((it?.w || 0) > 160) node.classList.add('wide');
    whats.set(node, what);
    return node;
  };
  function section({ id, title, face, body }) {
    const node = el('section', { class: `set ${id}`, 'aria-labelledby': `set-${id}` }, el('h3', { id: `set-${id}` }, title), body);
    const tab = el('button', { type: 'button', class: 'tab', 'aria-label': title, title, onclick: () => goTo(it) }, face);
    const it = { id, node, tab };
    sections.push(it);
    tabs.append(tab);
    return it;
  }

  const latest = el('div', { class: 'picks' });
  const recently = section({ id: 'recent', title: t('Used last'), face: icon(LATEST), body: latest });
  for (const pack of PACKS) section({ id: pack.id, title: named(pack.name), face: el('img', { alt: '', src: urlOf(stickerOf(pack.icon)), draggable: false }), body: el('div', { class: 'picks' }, pack.stickers.map((s) => one({ kind: 'sticker', name: s.id }))) });
  const field = el('input', { type: 'text', placeholder: t('Type any emoji'), 'aria-label': t('Type any emoji'), autocomplete: 'off', enterkeyhint: 'done' });
  field.addEventListener('input', () => {
    const name = emojiIn(field.value);
    if (!name) return;
    field.value = '';
    onPick({ kind: 'emoji', name }, { stay: true });
  });
  section({ id: 'emoji', title: t('Emoji'), face: icon(FACE), body: [el('div', { class: 'field' }, field), el('div', { class: 'picks small' }, EMOJIS.map((name) => one({ kind: 'emoji', name })))] });

  const panel = createPanel({ title: t('Stickers'), name: 'tray', head: tabs, body: sections.map((s) => s.node), onMove });
  const { scroller } = panel;

  // ---- The tabs follow the sheet ----
  const smooth = () => (reduced() ? 'auto' : 'smooth');
  let current = null;
  let going = 0; // a tab was pressed: the ones on the way aren't shown
  function mark(it) {
    if (current === it) return;
    current = it;
    for (const s of sections) s.tab.setAttribute('aria-current', String(s === it));
    const { offsetLeft: left, offsetWidth: wide } = it.tab;
    if (left < tabs.scrollLeft + 24 || left + wide > tabs.scrollLeft + tabs.clientWidth - 24) tabs.scrollTo({ left: left - tabs.clientWidth / 2 + wide / 2, behavior: smooth() });
  }
  function goTo(it) {
    mark(it);
    clearTimeout(going);
    going = setTimeout(() => (going = 0), 700);
    scroller.scrollTo({ top: it.node.offsetTop, behavior: smooth() });
  }
  function follow() {
    if (going) return;
    const top = scroller.scrollTop + 48;
    const seen = sections.filter((s) => !s.node.hidden);
    const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
    mark(atEnd && scroller.scrollTop > 0 ? seen.at(-1) : seen.findLast((s) => s.node.offsetTop <= top) || seen[0]);
  }
  scroller.addEventListener('scroll', follow, { passive: true });

  // ---- Taking stickers ----
  carry({
    root: panel.node,
    item: '.pick',
    onTap: (node, e) => onPick(whats.get(node), { stay: !e.detail && e.type === 'click' }),
    onLift(node) {
      const what = whats.get(node);
      const { w, h } = onCarry(what);
      const picture = what.kind === 'sticker' ? el('img', { alt: '', src: urlOf(stickerOf(what.name)) }) : emojiCanvas(what.name);
      const ghost = el('div', { class: 'floats', style: { width: `${w}px`, height: `${h}px` } }, picture);
      panel.node.classList.add('aside');
      return { node: ghost, w, h };
    },
    onMove() {},
    onDrop(node, p) {
      panel.node.classList.remove('aside');
      onDrop(whats.get(node), p && !isOver(p) ? p : null);
    },
  });
  /** (Where the panel is when it isn't aside.) */
  const isOver = ({ x, y }) => {
    const box = panel.node.getBoundingClientRect();
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  };

  return {
    ...panel,
    node: panel.node,
    get isOpen() {
      return panel.isOpen;
    },
    get covers() {
      return panel.covers;
    },
    open(options) {
      if (panel.isOpen) return;
      latest.replaceChildren(...recent().map(one).filter(Boolean));
      recently.node.hidden = recently.tab.hidden = !latest.childElementCount;
      panel.open(options);
      follow();
    },
  };
}

/** What was used last with this in front. */
export const usedLast = (list, what) => [what, ...list.filter((w) => w.kind !== what.kind || w.name !== what.name)].slice(0, RECENT);
