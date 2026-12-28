// What the note page keeps about a reminder that has rung, for the bar above the text (ReminderBar.jsx).
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

const rangIn = (search) => Number(new URLSearchParams(search).get('rang')) || null;

/**
 * Which ring the page knows of: [{ at, done }, set], with its time in milliseconds (null: none) and whether it was dealt with
 * here. A notification says it in the address it opens, /note/<id>?rang=<at>. It goes from there at once, so that a
 * reload or a copied link doesn't bring it up again.
 */
export function useRang() {
  const loc = useLocation();
  const asked = rangIn(loc.search);
  const [rang, setRang] = useState({ at: asked });
  const [from, setFrom] = useState(loc);
  if (from !== loc) {
    setFrom(loc);
    if (asked) setRang({ at: asked }); // another notification of the note that is open
  }
  useEffect(() => {
    if (!rangIn(loc.search)) return;
    const rest = new URLSearchParams(window.location.search);
    rest.delete('rang');
    window.history.replaceState(window.history.state, '', `${loc.pathname}${rest.size ? `?${rest}` : ''}`); // the router needn't re-render for this
  }, [loc]);
  return [rang, setRang];
}

/** What a repeat rule is called, '' without one and until the words for it are loaded. */
export function useRepeatLabel(rule) {
  const [label, setLabel] = useState('');
  useEffect(() => {
    let on = true;
    (rule ? import('../../repeatText').then((m) => m.repeatLabel(rule)) : Promise.resolve('')).then((words) => on && setLabel(words), () => {});
    return () => {
      on = false;
    };
  }, [rule]);
  return label;
}
