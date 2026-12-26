import { useEffect, useState } from 'react';

const FORMATS = ['bold', 'italic', 'strike', 'heading', 'bulletList', 'taskList', 'orderedList', 'blockquote', 'code', 'link', 'table'];

/**
 * What the toolbar shows of the caret in the rich editor, as names in a Set: the formats that are on, the heading's size
 * ("h2"), and "indent" and "outdent" when its list item can go a level in or out. It only changes, and the page only
 * renders again, when one of them does. `api`: gives the editor's ref (WysiwygEditor), `editor`: its editor, once there.
 */
export function useRichState(editor, api) {
  const [now, setNow] = useState('');
  useEffect(() => {
    if (!editor) return undefined;
    const read = () => {
      const on = FORMATS.filter((name) => editor.isActive(name));
      if (on.includes('heading')) on.push(`h${editor.getAttributes('heading').level}`);
      if (on.some((name) => /List$/.test(name))) on.push(...['indent', 'outdent'].filter((name) => api()?.can(name)));
      setNow(on.join(' '));
    };
    editor.on('transaction', read);
    queueMicrotask(read);
    return () => {
      editor.off('transaction', read);
      setNow('');
    };
  }, [editor, api]);
  return new Set(now.split(' '));
}
