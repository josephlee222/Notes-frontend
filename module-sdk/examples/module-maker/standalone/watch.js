// What the maker sees of a module while it runs in the frame of the preview. runner.js fetches this only once something is to be seen: the data under the preview.
//   maker -> here   data { on }; get { name }; set { name, value }; reset { name }
//   here -> maker   data { values, more, all }: what it is, those that changed or all of it; more: how long those really are that were cut; value { name, value }: one, whole
const LIST = 100; // things of a list, and letters of a text, that are told without being asked
const TEXT = 5000;

/** So much of it as one can look at: { value, more: how long it is when that isn't all }. */
function cut(value) {
  const most = typeof value === 'string' ? TEXT : Array.isArray(value) ? LIST : Infinity;
  return value?.length > most ? { value: value.slice(0, most), more: value.length } : { value };
}

/**
 * Tells the data of the module, for as long as it is on: all of it at first, then what changed, a few times a second at most. Gives a function for each thing that the maker
 * says. kit: kit.js of the module; say: see runner.js.
 */
export function watchData({ kit, say, every = 100 }) {
  const waiting = new Set();
  let stop = null;
  let timer = 0;
  function tell(names, more) {
    const now = { values: {}, more: {}, ...more };
    for (const name of names) {
      try {
        const { value, more: long } = cut(kit.data[name]);
        now.values[name] = kit.plain(value);
        if (long) now.more[name] = long;
      } catch {
        // (A thing that has itself in it, say: the messages tell about that.)
      }
    }
    say('data', now);
  }
  const changed = (names) => {
    names.forEach((name) => waiting.add(name));
    timer ||= setTimeout(() => {
      timer = 0;
      const all = [...waiting];
      waiting.clear();
      if (stop) tell(all);
    }, every);
  };
  return {
    data({ on }) {
      if (!on) {
        stop?.();
        stop = null;
      } else {
        stop ||= kit.$onData(changed);
        tell(Object.keys(kit.data), { all: true });
      }
    },
    get: ({ name }) => say('value', { name, value: kit.plain(kit.data[name]) }),
    // (As the module does it itself: the screen, when.changes and what is kept follow.)
    set({ name, value }) {
      if (name in kit.data) kit.data[name] = value;
    },
    reset({ name }) {
      if (name in kit.data) kit.reset(name);
    },
  };
}
