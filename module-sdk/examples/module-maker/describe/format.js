// How files are written for an AI app, and how it writes them back: one after the other, each under a line with its name.

export const mark = (name) => `=== ${name} ===`;
export const END = mark('end');
/** Files as one text: { 'main.js': '…' }. gone: the names of those that are deleted. */
export const written = (files, gone = []) => [...gone.map((name) => mark(`delete ${name}`)), ...Object.entries(files).map(([name, text]) => `${mark(name)}\n${text}`), END].join('\n');
/** The last words of every request. What stands before them in what was pasted is the request itself, so it is no answer. */
export const LAST = `Answer with one code block that holds the files, and ends with ${END}`;

/** Files that a module has besides its screens: what they are called can't be a screen. */
export const HEAD = 'module.json';
/** What that says besides the data. */
export const ABOUT = ['name', 'summary', 'icon', 'color', 'language', 'places', 'network'];
export const WORDS = 'words.json';
export const SHARED = 'shared.js';
export const nameOf = (file) => file.replace(/\.[a-z]+$/i, '');
export const isCode = (file) => /\.js$/i.test(file);
/** Whether this file is how a screen looks. */
export const isScreen = (file) => /\.json$/i.test(file) && file !== HEAD && file !== WORDS;
