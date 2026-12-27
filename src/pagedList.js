export const NOTHING = { items: null, more: false, busy: null, error: null };

/**
 * A long list that the server gives out page by page. show(state) gets what is on screen:
 *   items   what is there so far, null before the first answer
 *   more    whether there is another page
 *   busy    'new' while something else was asked for, 'more' while the next page is on its way, or null
 *   error   why the last answer didn't come, or null
 * What is on screen stays until the new answer is here, and an answer to an earlier question is dropped.
 */
export function pagedList(show) {
  let now = NOTHING;
  let asked = 0;
  let page = 0;
  let load = null;
  const put = (next) => show((now = { ...now, ...next }));

  const ask = async (n, mine) => {
    try {
      const { items, more } = await load(n);
      if (mine !== asked) return;
      page = n;
      // (Someone else's change can move an item from one page to the next in the meantime.)
      const known = new Set(n > 1 ? now.items.map((i) => i.id) : []);
      put({ items: n > 1 ? [...now.items, ...items.filter((i) => !known.has(i.id))] : items, more, busy: null });
    } catch (error) {
      if (mine === asked) put({ busy: null, error, ...(n > 1 ? null : { items: null, more: false }) });
    }
  };

  const find = (loadPage, wait = 0) => {
    const mine = ++asked;
    load = loadPage;
    put({ busy: 'new', error: null });
    setTimeout(() => mine === asked && ask(1, mine), wait);
  };

  return {
    /** Something else is asked for: loadPage(n) resolves to { items: [{ id, ... }], more }. wait: ms, while someone types. */
    find,
    /** The same is asked for once more, from the start. */
    again: () => find(load),
    /** The next page, if there is one and nothing is on its way. */
    next() {
      if (now.busy || !now.more) return undefined;
      put({ busy: 'more', error: null });
      return ask(page + 1, ++asked);
    },
    /** Changes what is there without asking: fn(items) returns the new ones. */
    change(fn) {
      if (!now.items) return;
      const items = fn(now.items);
      // One less there: the rest moved up, so that the last page has to be asked for again to miss nothing.
      if (items.length < now.items.length && now.more) page = Math.max(0, page - 1);
      put({ items });
    },
    stop: () => void asked++,
  };
}
