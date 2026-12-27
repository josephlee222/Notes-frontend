import { useEffect } from 'react';

const APP = 'Cloud Notepad';
/** The id of a page's heading, which also names its main area (see App). */
export const PAGE_TITLE = 'page-title';

const shown = []; // the titles of what is on screen; the last one is in the browser's tab
const show = () => (document.title = shown.length ? `${shown.at(-1).title} - ${APP}` : APP);

/** Names the browser's tab (and so its history) until the function it returns is called. */
export function showTitle(title) {
  const mine = { title };
  shown.push(mine);
  show();
  return () => {
    shown.splice(shown.indexOf(mine), 1);
    show();
  };
}

/**
 * Names the browser's tab after what is on screen, a page, a view or a note, while the component is there. Without a title
 * it leaves the tab alone. Never the title of a locked note: the history isn't encrypted.
 */
export function usePageTitle(title) {
  useEffect(() => (title ? showTitle(title) : undefined), [title]);
}
