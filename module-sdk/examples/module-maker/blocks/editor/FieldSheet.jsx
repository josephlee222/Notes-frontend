// What is written in a block, in a sheet of its own: for a finger, and for what needs more room than a block has. And what a sign on a block has to say.
import { useState } from 'react';
import { Box, Button, Popover, Typography } from '@mui/material';
import { isComposing, t } from 'notes-kit/react';
import { plainNumber } from '../../data/values.js';
import { isName } from '../../model/project.js';
import { useProject } from '../../state/useProject.jsx';
import { MinusButton, Sheet, TextInput } from '../../ui/controls.jsx';
import { SumInput } from '../../ui/SumInput.jsx';

const TITLES = { number: () => t('Number'), text: () => t('Text'), words: () => t('Words'), sum: () => t('Sum'), name: () => t('Name'), code: () => t('Code'), day: () => t('Day'), time: () => t('Time'), comment: () => t('Comment') };
/** What is wrong with it, or nothing. */
function wrongWith(kind, text) {
  if (kind === 'number') return text.trim() && Number.isFinite(Number(plainNumber(text))) ? '' : t('That is no number.');
  if (kind === 'name') return isName(text.trim()) ? '' : t('A name is one word: letters and numbers, with a letter first.');
  if (kind === 'day' || kind === 'time') return text ? '' : t('Something is missing here.');
  return '';
}

/** Resolves with what was written, or with null. around: the part that the blocks are about, for the names of a list. */
export function FieldSheet({ open, close, kind, value, around, screen }) {
  const { project } = useProject();
  const [text, setText] = useState(String(value ?? ''));
  const [tried, setTried] = useState(false);
  const wrong = wrongWith(kind, text);
  const done = () => (wrong ? setTried(true) : close(text));
  const onKeyDown = (e) => {
    const long = ['code', 'words', 'text', 'comment'].includes(kind) && !(e.ctrlKey || e.metaKey);
    if (e.key !== 'Enter' || long || isComposing(e) || e.defaultPrevented) return;
    e.preventDefault();
    done();
  };
  const all = { value: text, onChange: setText, autoFocus: true, error: tried && wrong, onFocus: (e) => kind !== 'code' && e.target.select?.() };
  const input =
    kind === 'words' || kind === 'sum' ? (
      <SumInput {...all} error={undefined} label={kind === 'sum' ? t('With the names of your data') : t('What people read')} mode={kind === 'sum' ? 'sum' : 'text'} long={kind === 'words'} project={project} around={around} screen={screen} />
    ) : kind === 'code' ? (
      <TextInput {...all} label={t('JavaScript')} mono multiline minRows={6} maxRows={16} note={t('The names of your data, and all of the guide, are there without any import.')} inputProps={{ spellCheck: false, autoCapitalize: 'off', autoCorrect: 'off' }} />
    ) : kind === 'text' || kind === 'comment' ? (
      <TextInput {...all} label={kind === 'text' ? t('Stays the same in every language') : t('What these blocks are for')} multiline minRows={2} maxRows={10} placeholder={kind === 'comment' ? t('Only you see it') : undefined} />
    ) : (
      <TextInput {...all} label={TITLES[kind]()} type={{ day: 'date', time: 'time' }[kind]} mono={kind === 'name'} endAdornment={kind === 'number' && <MinusButton value={text} onChange={setText} />} inputProps={{ inputMode: kind === 'number' ? 'decimal' : undefined, ...(kind === 'name' && { spellCheck: false, autoCapitalize: 'off', autoCorrect: 'off' }) }} />
    );
  return (
    <Sheet
      open={open}
      onClose={() => close()}
      title={TITLES[kind]()}
      width={kind === 'code' ? 640 : 440}
      actions={
        <>
          {kind === 'comment' && value && <Button color="error" onClick={() => close('')} sx={{ mr: 'auto' }}>{t('Take it off')}</Button>}
          <Button onClick={() => close()}>{t('Cancel')}</Button>
          <Button variant="contained" onClick={done}>{t('Done')}</Button>
        </>
      }
    >
      <Box onKeyDown={onKeyDown} data-own-undo>{input}</Box>
    </Sheet>
  );
}

/** What a warning sign says, at the sign. */
export const Said = ({ open, close, anchor, text }) => (
  <Popover open={open} onClose={() => close()} anchorEl={anchor} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }} slotProps={{ paper: { sx: { p: 2, mt: 1, maxWidth: 300, borderRadius: '16px' } } }}>
    {text.split('\n').map((line) => (
      <Typography key={line} variant="body2" sx={{ '& + &': { mt: 1 } }}>{line}</Typography>
    ))}
  </Popover>
);
