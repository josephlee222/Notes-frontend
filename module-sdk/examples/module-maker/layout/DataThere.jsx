// The question when a part of one's own brings data that is here by the same name: whether both are one, or each has its own. Closes with 'join', 'apart' or nothing.
import { useId, useState } from 'react';
import { Box, Button, Radio, Typography } from '@mui/material';
import { commas, t, tn } from 'notes-kit/react';
import { Sheet } from '../ui/controls.jsx';

/** clashes: as clashOf() gives them; apart: the names it gets when it is kept apart; first: what is chosen at first. */
export function DataThere({ open, close, clashes, apart, first }) {
  const [answer, setAnswer] = useState(first);
  const form = useId();
  const all = commas(clashes.map((one) => one.name));
  const others = clashes.filter((one) => !one.same).map((one) => one.name);
  const same = clashes.filter((one) => one.same).map((one) => one.name);
  const options = [
    { value: 'apart', title: t('Keep apart'), text: t('Its own data: {names}', { names: commas(apart) }) },
    {
      value: 'join',
      title: t('Use the same'),
      text: [t('Shares {names} with the rest.', { names: commas(same) }), others.length && tn(others.length, '{names} gets a new name.', '{names} get new names.', { names: commas(others) })].filter(Boolean).join(' '),
    },
  ];
  return (
    <Sheet
      open={open}
      onClose={() => close()}
      title={t('Use the same data?')}
      width={480}
      actions={
        <>
          <Button color="inherit" onClick={() => close()}>{t('Cancel')}</Button>
          <Button type="submit" form={form} variant="contained">{t('Add')}</Button>
        </>
      }
    >
      <form
        id={form}
        onSubmit={(e) => {
          e.preventDefault();
          close(answer);
        }}
      >
        <Typography variant="body2" color="textSecondary" id={`${form}-about`} sx={{ mb: 1.5 }}>
          {t('This module already has {data}.', { data: all })}
        </Typography>
        <Box role="radiogroup" aria-labelledby={`${form}-about`} sx={{ display: 'grid', gap: 1 }}>
          {options.map(({ value, title, text }) => (
            <Box key={value} component="label" sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5, p: 1, pr: 2, borderRadius: '14px', cursor: 'pointer', border: 1, borderColor: answer === value ? 'text.secondary' : 'divider', transition: 'border-color 150ms' }}>
              {/* (Enter in there sends the form.) */}
              <Radio name={form} value={value} checked={answer === value} autoFocus={value === first} onChange={() => setAnswer(value)} slotProps={{ input: { 'aria-describedby': `${form}-${value}` } }} />
              <Box sx={{ py: 1, minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{title}</Typography>
                <Typography variant="body2" color="textSecondary" id={`${form}-${value}`} sx={{ overflowWrap: 'anywhere' }}>{text}</Typography>
              </Box>
            </Box>
          ))}
        </Box>
      </form>
    </Sheet>
  );
}
