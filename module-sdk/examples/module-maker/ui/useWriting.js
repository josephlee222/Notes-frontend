// Somebody writes: the keyboard of a phone is open then, and little is left of the page.
import { useEffect, useState } from 'react';
import { isTyping } from 'notes-kit/react';

/** Whether the cursor is in something to write in. (It ends a moment later, so that nothing moves away under the finger that presses elsewhere.) */
export function useWriting() {
  const [writing, setWriting] = useState(false);
  useEffect(() => {
    let timer = 0;
    const look = () => {
      clearTimeout(timer);
      const at = document.activeElement;
      const on = isTyping({ target: at }) && at.matches('input, textarea, [contenteditable]');
      if (on) setWriting(true);
      else timer = setTimeout(() => setWriting(false), 300);
    };
    const later = () => setTimeout(look);
    addEventListener('focusin', look);
    addEventListener('focusout', later);
    return () => {
      clearTimeout(timer);
      removeEventListener('focusin', look);
      removeEventListener('focusout', later);
    };
  }, []);
  return writing;
}
