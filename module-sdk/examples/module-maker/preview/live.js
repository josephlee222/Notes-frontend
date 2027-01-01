// The data of the running module, as the frame told it last. Small and plain: what shows it (../data/Live.jsx) is only fetched with its tab.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * { state, take(told), mine(name, value), onChange(fn) }. state, a new one after each change:
 *   values   { name: value }; more: { name: how long it really is, where it was cut }
 *   turns    { name: how often it changed }; was: { name: what it was before that }. What somebody set here by hand doesn't count: they know.
 */
export function makeLive() {
  const listeners = new Set();
  const byHand = new Map(); // name -> what was set last
  const it = {
    state: { values: {}, more: {}, turns: {}, was: {} },
    /** told: { values, more, all }, see standalone/watch.js. */
    take({ values, more = {}, all = false }) {
      const old = it.state;
      const own = Object.keys(values).filter((name) => byHand.has(name) && same(values[name], byHand.get(name)));
      const changed = Object.keys(values).filter((name) => name in old.values && !same(values[name], old.values[name]) && !own.includes(name));
      // (Where something else came of it, what was set by hand is over.)
      for (const name of Object.keys(values)) if (!own.includes(name)) byHand.delete(name);
      const without = (what, gone) => Object.fromEntries(Object.entries(what).filter(([name]) => !gone(name)));
      it.state = {
        values: all ? values : { ...old.values, ...values },
        more: all ? more : { ...without(old.more, (name) => name in values), ...more },
        turns: { ...old.turns, ...Object.fromEntries(changed.map((name) => [name, (old.turns[name] || 0) + 1])) },
        was: { ...without(old.was, (name) => own.includes(name)), ...Object.fromEntries(changed.map((name) => [name, old.values[name]])) },
      };
      listeners.forEach((fn) => fn());
    },
    mine: (name, value) => byHand.set(name, value),
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  return it;
}
