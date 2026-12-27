// What is around the selected thing: its outline with one handle, which turns it and makes it bigger, and its buttons. They lie over
// the board and not in it, so they are the same size from near and far.
import { animate, el, icon, iconButton } from './dom.js';
import { boundsOf, clamp } from './geometry.js';
import { t } from './i18n.js';
import { kindOf } from './kinds.js';

const GAP = 8; // between a thing and its outline
const AWAY = 14; // between the outline and the buttons

/**
 * run(what, tool): a button was pressed ('copy', 'delete', ... or a tool of the thing's kind).
 * room(): what covers the screen on each side.
 */
export function createSelection({ canvas, run, room }) {
  const handle = el('span', { class: 'handle', 'aria-hidden': 'true' }, icon('pull'));
  const outline = el('div', { class: 'outline', hidden: true }, handle);
  const tools = el('div', { class: 'float tools-of', role: 'group', hidden: true });
  const node = el('div', { class: 'over' }, outline, tools);
  let id = null;
  let shown = ''; // which buttons there are
  let quiet = false;
  let size = null;

  const button = (name, label, what, props) => iconButton(name, label, () => run(what), props);
  function buttons(item) {
    const kind = kindOf(item);
    const own = kind.tools(item);
    const next = JSON.stringify([id, item.kind, own.map((x) => [x.id, x.label, x.on])]);
    if (next === shown) return;
    const focused = tools.contains(document.activeElement) && document.activeElement.dataset.what;
    shown = next;
    tools.setAttribute('aria-label', t('What to do with it'));
    tools.replaceChildren(
      ...own.map((x) => iconButton(x.icon, x.label, () => run(x.id, x), { 'data-what': x.id, 'aria-pressed': x.on == null ? null : String(x.on) })),
      ...(kind.flips ? [button('flip', t('Mirror'), 'flip', { 'data-what': 'flip' })] : []),
      button('copy', t('Duplicate'), 'copy', { 'data-what': 'copy' }),
      button('front', t('To the front'), 'front', { 'data-what': 'front' }),
      button('back', t('To the back'), 'back', { 'data-what': 'back' }),
      button('delete', t('Remove'), 'delete', { 'data-what': 'delete' }),
    );
    size = null;
    if (focused) tools.querySelector(`[data-what="${focused}"]`)?.focus();
  }

  const selection = {
    node,
    get id() {
      return id;
    },
    /** Select a thing, or nothing. */
    set(next) {
      if (next === id) return;
      canvas.nodeOf(id)?.classList.remove('selected');
      id = next;
      canvas.nodeOf(id)?.classList.add('selected');
      shown = '';
      selection.draw();
      if (id && !outline.hidden) {
        animate(outline, [{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
        if (!tools.hidden) animate(tools, [{ opacity: 0, scale: '0.92' }, { opacity: 1, scale: '1' }], { duration: 160 });
      }
    },
    /** The buttons stay away while it is being moved. */
    set quiet(on) {
      if (quiet === on) return;
      quiet = on;
      node.classList.toggle('quiet', on);
      if (!on) selection.draw();
    },
    /** Put everything where the thing is now. */
    draw() {
      const item = id && canvas.shown(id);
      outline.hidden = tools.hidden = !item;
      if (!item) return;
      const box = canvas.boxOf(item);
      const { zoom } = canvas.view;
      const at = canvas.toScreen(item);
      // Small things get an outline that a finger can still find its way around in.
      const air = (kindOf(item).air || 0) * 2;
      const w = Math.max(28, (box.w - air) * item.size * zoom) + GAP * 2;
      const h = Math.max(28, (box.h - air) * item.size * zoom) + GAP * 2;
      outline.style.width = `${w}px`;
      outline.style.height = `${h}px`;
      outline.style.transform = `translate(${at.x - w / 2}px, ${at.y - h / 2}px) rotate(${item.turn}deg)`;
      if (quiet) return;
      buttons(item);
      size ??= { w: tools.offsetWidth, h: tools.offsetHeight };
      const r = room();
      const { width, height } = canvas.screen;
      const around = boundsOf({ x: at.x, y: at.y, turn: item.turn, size: 1 }, { w, h });
      // Above it, else under it (below the handle), else at the top of what can be seen.
      const above = around.top - AWAY - size.h;
      const below = around.bottom + AWAY + 10;
      const least = r.top + 8;
      const most = height - r.bottom - size.h - 8;
      const y = above >= least ? Math.min(above, most) : below <= most ? Math.max(below, least) : least;
      const x = clamp(at.x - size.w / 2, r.left + 8, Math.max(r.left + 8, width - r.right - size.w - 8));
      tools.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    },
    /** Whether a point of the screen is on the handle. near: how far beside it still counts, unless that is on the thing itself. */
    onHandle(p, near) {
      if (!id || outline.hidden) return false;
      const box = handle.getBoundingClientRect();
      const o = node.getBoundingClientRect();
      const far = Math.hypot(p.x - (box.left + box.width / 2 - o.left), p.y - (box.top + box.height / 2 - o.top));
      const middle = canvas.toScreen(canvas.shown(id));
      return far <= 14 || (far <= 14 + near && far * 1.3 < Math.hypot(p.x - middle.x, p.y - middle.y));
    },
    focus: () => tools.querySelector('button')?.focus(),
  };
  return selection;
}
