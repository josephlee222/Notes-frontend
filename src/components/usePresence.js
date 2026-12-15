import { useEffect, useState } from 'react';

/**
 * Items as they come and go, for lists that animate both ways (the rail). Returns `[item, phase]`
 * pairs in `order`: 'enter' for items added since the first render, 'leave' for items just removed
 * (kept for `leaveMs` so they can animate out), otherwise null. Items need a stable `id`.
 */
export function usePresence(items, leaveMs, order = (a, b) => a.order - b.order) {
  const key = items.map((i) => i.id).join();
  const [seen, setSeen] = useState({ key, items, added: [], leaving: [] });
  if (seen.key !== key) {
    // Adjusting state while rendering (React's "previous props" pattern), so there's no frame without the change.
    const ids = new Set(items.map((i) => i.id));
    const before = new Set(seen.items.map((i) => i.id));
    const leaving = [...seen.leaving.filter((i) => !ids.has(i.id)), ...seen.items.filter((i) => !ids.has(i.id))];
    setSeen({ key, items, added: [...seen.added.filter((id) => ids.has(id)), ...items.filter((i) => !before.has(i.id)).map((i) => i.id)], leaving });
  }
  const { leaving } = seen;
  useEffect(() => {
    if (!leaving.length) return undefined;
    const t = setTimeout(() => setSeen((s) => (s.leaving === leaving ? { ...s, leaving: [] } : s)), leaveMs);
    return () => clearTimeout(t);
  }, [leaving, leaveMs]);
  const added = new Set(seen.added);
  return [...items.map((i) => [i, added.has(i.id) ? 'enter' : null]), ...leaving.map((i) => [i, 'leave'])].sort((a, b) => order(a[0], b[0]));
}
