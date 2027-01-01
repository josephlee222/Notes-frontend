// What a piece of data is at first, or while the module runs: a field that fits its kind.
import { useState } from 'react';
import { Button, OutlinedInput } from '@mui/material';
import { isEnter, t, tn } from 'notes-kit/react';
import { Labelled, MinusButton, Segments, TextInput } from '../ui/controls.jsx';
import { isNumbers, linesOf, listFrom, numberFrom } from './values.js';

/** value, onChange(value): undefined while what is written isn't a value. onDone: Enter was pressed. now: what it is while the module runs, and not at first. */
export function StartField({ kind, value, onChange, onDone, now = false }) {
  const label = now ? t('Now') : t('At first');
  const enter = (e) => isEnter(e) && !e.shiftKey && (e.preventDefault(), onDone?.());
  if (kind === 'number') return <NumberStart {...{ label, value, onChange, enter }} />;
  if (kind === 'text')
    return <TextInput label={label} value={value} onChange={onChange} multiline maxRows={6} placeholder={t('Empty')} onKeyDown={(e) => (e.ctrlKey || e.metaKey) && enter(e)} />;
  if (kind === 'yesno')
    return (
      <Labelled label={label}>
        <Segments label={label} value={!!value} onChange={onChange} options={[{ value: true, label: t('Yes') }, { value: false, label: t('No') }]} />
      </Labelled>
    );
  if (kind === 'date')
    return (
      <TextInput
        label={label}
        type="date"
        value={value}
        onChange={onChange}
        onKeyDown={enter}
        note={value || now ? undefined : t('No day is chosen at first.')}
        endAdornment={value && <Button size="small" onClick={() => onChange('')} sx={{ minHeight: 32, ml: 1, flex: 'none' }}>{t('No day')}</Button>}
        sx={{ maxWidth: 320 }}
      />
    );
  if (kind === 'list') return <ListStart {...{ label, value, onChange }} />;
  return null;
}

function NumberStart({ label, value, onChange, enter }) {
  const [text, setText] = useState(() => String(value ?? 0));
  const wrong = numberFrom(text) === null;
  const write = (now) => {
    setText(now);
    onChange(numberFrom(now) ?? undefined);
  };
  return (
    <TextInput
      label={label}
      value={text}
      error={wrong && t('Write a number, such as 8 or 2.5.')}
      onChange={write}
      onKeyDown={enter}
      inputProps={{ inputMode: 'decimal' }}
      endAdornment={<MinusButton value={text} onChange={write} />}
      sx={{ maxWidth: 200 }}
    />
  );
}

function ListStart({ label, value, onChange }) {
  const [text, setText] = useState(() => linesOf(value));
  const list = listFrom(text);
  return (
    <TextInput
      label={label}
      value={text}
      onChange={(now) => {
        setText(now);
        onChange(listFrom(now));
      }}
      multiline
      minRows={3}
      maxRows={9}
      placeholder={t('One on each line')}
      note={!list.length ? t('One number or text on each line. Or leave it empty.') : isNumbers(list) ? tn(list.length, '{n} number', '{n} numbers') : tn(list.length, '{n} text', '{n} texts')}
    />
  );
}

/** A small number field, for the cells of a table. minus: with a button for it, where there is room. */
export function NumberCell({ label, value, onChange, minus, sx }) {
  const [text, setText] = useState(() => String(value ?? 0));
  const write = (to) => {
    setText(to);
    const now = numberFrom(to);
    if (now !== null) onChange(now);
  };
  return (
    <OutlinedInput
      fullWidth
      size="small"
      value={text}
      error={numberFrom(text) === null}
      onChange={(e) => write(e.target.value)}
      onBlur={() => setText(String(value ?? 0))}
      endAdornment={minus && <MinusButton value={text} onChange={write} />}
      slotProps={{ input: { inputMode: 'decimal', autoComplete: 'off', 'aria-label': label } }}
      sx={sx}
    />
  );
}
