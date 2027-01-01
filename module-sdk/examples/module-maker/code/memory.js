// What the editor keeps in mind while the module is open: where the cursor was in each file, and what is open beside it. (Another file means another editor.)
//   { places: { main: { anchor, head, scroll } }, guide: the entry that shows beside the code or null, made: the files of the maker are listed, focus: 'files' or 'editor': what the
//   next editor gives the focus to }
const all = new Map(); // key of the project -> that

export const memoryOf = (key) => all.get(key) || { places: {}, guide: null, made: false, focus: null };
export const remember = (key, fields) => void all.set(key, { ...memoryOf(key), ...fields });
