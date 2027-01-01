import { compareText, snack, t, useStored } from 'notes-kit/react';

// The books, by id: { title, author, state, stars, done, at }. An object and not a list, so that what two devices change at once is put together book by
// book (mergeFields in the kit).
export const STATES = { reading: 'Reading now', want: 'Want to read', done: 'Read' };
export const SORTS = { at: 'Newest first', title: 'By title', stars: 'Best first' };

const compare = {
  at: (a, b) => b.at - a.at,
  title: (a, b) => compareText(a.title, b.title),
  stars: (a, b) => (b.stars || 0) - (a.stars || 0) || b.at - a.at,
};
export const sorted = (books, by) => Object.entries(books).map(([id, book]) => ({ id, ...book })).sort(compare[by] || compare.at);

const added = (book) => ({ state: 'want', at: Date.now(), ...book });

export function useBooks() {
  const { value: books, set, ...rest } = useStored('books', {});
  const put = (id, book) => set((all) => ({ ...all, [id]: book }));
  return {
    ...rest,
    books,
    add(book) {
      const id = crypto.randomUUID().slice(0, 8);
      put(id, added(book));
      return id;
    },
    // (Deleted on another device while it was open here: then it is there again, as a book that was just added.)
    change: (id, fields) => set((all) => ({ ...all, [id]: { ...(all[id] || added()), ...fields } })),
    remove(id) {
      const book = books[id];
      set((all) => Object.fromEntries(Object.entries(all).filter(([other]) => other !== id)));
      snack(t('“{title}” was deleted', book), { undo: () => put(id, book) });
    },
  };
}
