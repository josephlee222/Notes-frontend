// Small helpers to write the guide with. How an entry looks is in index.js.

/** Something that is passed: p('limit', 'number', 'How many at most.', '20'). start: what it is when it is left out, as code. */
export const p = (name, type, text, start) => ({ name, type, text, ...(start != null && { start }) });
/** The same for what has to be there. */
export const need = (name, type, text) => ({ name, type, text, needed: true });
/** What the object of this name may hold: inside('query', p(…), p(…)). */
export const inside = (of, ...params) => params.map((one) => ({ ...one, of }));
/** What comes back: gives('a note', 'The new note.', [p('id', …)]). fields: what is in it. */
export const gives = (type, text, fields) => ({ type, text, ...(fields && { fields }) });
/** What can go wrong, with a word for just this method: no('locked', 'The note is locked.'). */
export const no = (code, text) => ({ code, text });
