// A short number for a text, to see later whether it is another one.
export function printOf(text) {
  let print = 0;
  for (let i = 0; i < text.length; i++) print = (print * 31 + text.charCodeAt(i)) | 0;
  return print;
}
/** { name: number } for { name: text }. */
export const printsOf = (files) => Object.fromEntries(Object.entries(files).map(([name, text]) => [name, printOf(text)]));
