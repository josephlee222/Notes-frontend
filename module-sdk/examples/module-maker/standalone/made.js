// What made modules run on, as one file: it goes into their packages as kit.js, and the preview of the maker runs on it.
export * from '../made/kit.js';
export { onData as $onData } from '../made/data.js'; // (for the preview, which shows the data: see watch.js)
