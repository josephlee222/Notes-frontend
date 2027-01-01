// A field for words that people read and that may be translated: the name, the summary, a title. Its translations stay with it while it is changed.
import { useRef, useState } from 'react';
import { Typography } from '@mui/material';
import { t } from 'notes-kit/react';
import { keepWords } from '../model/project.js';
import { textsOf } from '../model/words.js';
import { useProject } from '../state/useProject.jsx';
import { TextInput } from '../ui/controls.jsx';

/**
 * value; set(project, text): the project with another text; field: what it is called for who wants to get to it, and for undo; most: letters that it can have; needed: it can't be empty. What is
 * typed is kept with each key, but a needed one that is empty for a moment leaves the old one.
 */
export function WordField({ value, set, field, most, needed = false, error, end, ...rest }) {
  const { editor, change } = useProject();
  const [empty, setEmpty] = useState(false);
  // How it was when the cursor came: the translations are of that text, whatever is typed on the way to the new one.
  const first = useRef(null);
  const begin = () => (first.current = { value, project: editor.project });
  const letters = [...String(value || '')].length;
  return (
    <TextInput
      {...rest}
      value={empty ? '' : value}
      error={empty ? t('This needs a few letters') : error}
      end={end ?? (most && letters > most * 0.8 && <Typography variant="caption" color={letters > most ? 'error' : 'textSecondary'}>{`${letters} / ${most}`}</Typography>)}
      onFocus={begin}
      onBlur={() => {
        setEmpty(false);
        first.current = null;
      }}
      onChange={(text) => {
        if (!first.current) begin();
        setEmpty(needed && !text.trim());
        if (needed && !text.trim()) return;
        const { value: was, project: before } = first.current;
        change(
          (p) => {
            const now = set({ ...p, words: before.words }, text, before);
            return keepWords(now, was, text, new Set(textsOf(now).map((one) => one.text)));
          },
          { merge: `details ${field}` },
        );
      }}
      inputProps={{ 'data-field': field, ...rest.inputProps }}
    />
  );
}
