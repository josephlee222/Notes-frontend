// The keyboard on the canvas and in the outline.
import { isComposing, letterOf } from 'notes-kit/react';

const WALK = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'out', ArrowRight: 'in' };

/** What both know: moving, copying, deleting. Says whether it was for them. */
export function onPartKey(e, { selected, do: act }) {
  if (isComposing(e)) return false;
  const key = e.key;
  if (e.altKey && !e.ctrlKey && !e.metaKey && WALK[key]) {
    if (!selected) return true;
    if (key === 'ArrowUp' || key === 'ArrowDown') act.step(selected, key === 'ArrowUp' ? -1 : 1);
    else if (key === 'ArrowLeft') act.out(selected);
    else act.in(selected);
    return true;
  }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
    const run = { c: () => act.take(selected), x: () => act.cut(selected), v: () => act.paste(), d: () => act.copy(selected) }[letterOf(e)];
    if (!run || (!selected && letterOf(e) !== 'v')) return false;
    run();
    return true;
  }
  if ((key === 'Delete' || key === 'Backspace') && selected && !e.ctrlKey && !e.metaKey) {
    act.remove(selected);
    return true;
  }
  return false;
}
export function onCanvasKey(e, planner) {
  if (e.target !== e.currentTarget) return;
  const { selected, do: act, edit } = planner;
  const plain = !e.altKey && !e.ctrlKey && !e.metaKey;
  if (onPartKey(e, planner)) e.preventDefault();
  else if (plain && WALK[e.key]) {
    e.preventDefault();
    act.walk(WALK[e.key]);
  } else if (plain && e.key === 'Enter') {
    e.preventDefault();
    edit();
  } else if (e.key === 'Escape' && selected && !isComposing(e)) {
    e.preventDefault();
    act.walk('out');
  } else if (plain && (e.key === 'Home' || e.key === 'End')) {
    e.preventDefault();
    act.walk(e.key === 'Home' ? 'down' : 'up', null);
  }
}
