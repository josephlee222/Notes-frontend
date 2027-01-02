// Choosing what the board lies on. Each paper is tried as soon as it is pressed.
import CHECK from 'notes-kit/icons/CheckRounded';
import { el, icon, t } from 'notes-kit';
import { createPanel } from './panel.js';
import { paperOf, PAPERS } from './papers.js';

export function createPaperPanel({ current, onPick, onMove, dark }) {
  const list = el('div', { class: 'papers-list', role: 'radiogroup', 'aria-label': t('Background') });
  const panel = createPanel({ title: t('Background'), name: 'papers', body: list, onMove });
  function draw() {
    const now = paperOf(current(), dark()).id;
    list.replaceChildren(
      ...PAPERS.map((p) => {
        const look = paperOf(p.id, dark());
        const on = p.id === now;
        const swatch = el('span', { class: 'swatch', style: { 'background-color': look.colour, 'background-image': look.tile ? `url("${look.tile}")` : 'none', 'background-size': `${Math.min(look.size, 90)}px`, color: look.ink } }, on && icon(CHECK));
        return el('button', { type: 'button', role: 'radio', 'aria-checked': String(on), tabIndex: on ? 0 : -1, 'data-paper': p.id, onclick: () => pick(p.id) }, swatch, el('span', null, t(p.name)));
      }),
    );
  }
  function pick(id) {
    onPick(id);
    draw();
    list.querySelector('[aria-checked="true"]').focus();
  }
  list.addEventListener('keydown', (e) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    const at = PAPERS.findIndex((p) => p.id === e.target.dataset.paper);
    pick(PAPERS[(at + by + PAPERS.length) % PAPERS.length].id);
  });
  return {
    node: panel.node,
    get isOpen() {
      return panel.isOpen;
    },
    get covers() {
      return panel.covers;
    },
    close: panel.close,
    draw: () => panel.isOpen && draw(),
    open(options) {
      draw();
      panel.open(options);
    },
  };
}
