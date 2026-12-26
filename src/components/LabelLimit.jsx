import { useEffect, useRef, useState } from 'react';
import { Autocomplete, Box, Chip, Collapse, FormControlLabel, Radio, RadioGroup, TextField } from '@mui/material';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import { commas, num, t } from '../i18n';
import { isComposing } from '../keys';
import { LABEL_MAX } from '../notes';
import { useResetOn } from '../useReset';
import { labelNote } from './labelNote';
import { LIMIT_MAX } from './useLabelLimit';

const shown = (label) => label.split('/').join(' › ');

function helpText({ problem, unused, text }) {
  if (problem === 'none') return t('Add a label, or choose All notes.');
  if (problem === 'many') return t('Choose at most {n} labels.', { n: num(LIMIT_MAX) });
  return labelNote(text) || (
    <>
      {t('It only sees notes with these labels, including labels nested under them.')}
      {unused.length > 0 && (
        <Box component="span" sx={{ display: 'block', color: 'text.primary', overflowWrap: 'anywhere' }}>
          {t('Not on any note yet: {labels}', { labels: commas(unused.map(shown)) })}
        </Box>
      )}
    </>
  );
}

/** Calls `take` when the field is left, once the press that did it is over: the new chip can move the page, and a button
 *  that slips away under the finger isn't pressed. */
function useTakeOnBlur(take) {
  const pressed = useRef(false);
  useEffect(() => {
    const set = (e) => (pressed.current = e.type === 'pointerdown');
    const types = ['pointerdown', 'pointerup', 'pointercancel'];
    types.forEach((type) => window.addEventListener(type, set, true));
    return () => types.forEach((type) => window.removeEventListener(type, set, true));
  }, []);
  return () => {
    const later = () => setTimeout(take);
    if (pressed.current) window.addEventListener('pointerup', later, { once: true });
    else later();
  };
}

/** All notes, or only the ones with these labels. `limit` comes from useLabelLimit(). */
export default function LabelLimit({ limit, disabled }) {
  const onBlur = useTakeOnBlur(limit.take);
  // The list of labels closes with each one taken, so it doesn't stay in front of the buttons below.
  const [open, setOpen] = useState(false);
  useResetOn([limit.labels], () => setOpen(false));
  return (
    <Box>
      <RadioGroup aria-label={t('Notes it can see')} value={limit.only ? 'some' : 'all'} onChange={(e) => limit.choose(e.target.value === 'some')}>
        <FormControlLabel value="all" control={<Radio />} disabled={disabled} label={t('All notes')} />
        <FormControlLabel value="some" control={<Radio />} disabled={disabled} label={t('Only notes with these labels')} />
      </RadioGroup>
      <Collapse in={limit.only}>
        <Autocomplete
          multiple
          freeSolo
          options={limit.known}
          value={limit.labels}
          inputValue={limit.text}
          disabled={disabled}
          open={open}
          onOpen={() => setOpen(true)}
          onClose={() => setOpen(false)}
          // Enter takes the typed text the way leaving the field does, so MUI's own clearing of the field for it
          // ('createOption'), and for the arrow key that goes to the chips ('reset'), is left out.
          onChange={(_, labels, reason) => (reason === 'createOption' ? limit.take() : limit.setLabels(labels))}
          onInputChange={(e, text, reason) => !['createOption', 'reset'].includes(reason) && limit.type(text, isComposing(e))}
          getOptionLabel={shown}
          renderValue={(labels, getItemProps) =>
            labels.map((label, i) => {
              const { key, ...rest } = getItemProps({ index: i });
              return <Chip key={key} size="small" icon={<LabelOutlined />} label={shown(label)} {...rest} />;
            })
          }
          renderInput={(params) => (
            <TextField
              {...params}
              slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps?.htmlInput, maxLength: LABEL_MAX } }}
              inputRef={limit.field}
              label={t('Labels')}
              placeholder={limit.labels.length ? '' : t('Type or pick a label')}
              error={!!limit.problem}
              helperText={helpText(limit)}
              onBlur={onBlur}
              // A comma typed with an input method counts once the word is done.
              onCompositionEnd={(e) => limit.type(e.target.value, false)}
            />
          )}
          sx={{ pt: 1 }}
        />
      </Collapse>
    </Box>
  );
}
