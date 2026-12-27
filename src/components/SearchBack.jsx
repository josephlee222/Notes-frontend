import { useState } from 'react';
import { useBackToClose } from '../backstack';
import { clearSearch, useSearching } from '../searchState';

/**
 * Makes the Back button clear the search. Draws nothing; it is part of the app, not of a list, as the entry in the
 * history has to outlive the grid while a note is open. Beside a note a new search gets none: there Back closes the
 * note first.
 */
export default function SearchBack({ beside }) {
  const on = useSearching();
  const [entry, setEntry] = useState(false);
  const wanted = on && (entry || !beside);
  if (entry !== wanted) setEntry(wanted);
  useBackToClose(entry, () => {
    clearSearch();
    document.querySelector('[role=search] :focus')?.blur();
  });
  return null;
}
