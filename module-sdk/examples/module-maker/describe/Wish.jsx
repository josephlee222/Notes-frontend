// What one wishes for, in one's own words, with a few examples to tap.
import { Box } from '@mui/material';
import { ToggleChip, TextInput } from '../ui/controls.jsx';

/** The text with an example: in the place of nothing or of another example, else on a line of its own. */
const withExample = (text, example, examples) => {
  if (!text.trim() || examples.includes(text.trim())) return example;
  return text.split('\n').includes(example) ? text : `${text.trimEnd()}\n${example}`;
};

export const Wish = ({ label, examples, value, onChange, autoFocus }) => (
  <>
    <TextInput label={label} multiline minRows={3} maxRows={7} value={value} onChange={onChange} autoFocus={autoFocus} />
    {/* (On a phone in a line that goes on at the side.) */}
    <Box sx={{ display: 'flex', flexWrap: { sm: 'wrap' }, gap: 1, mt: 1, py: 0.5, mx: { xs: -3, sm: 0 }, px: { xs: 3, sm: 0 }, overflowX: { xs: 'auto', sm: 'visible' }, scrollbarWidth: 'none' }}>
      {examples.map((example) => (
        <ToggleChip key={example} aria-pressed={undefined} onClick={() => onChange(withExample(value, example, examples))} sx={{ fontWeight: 500 }}>{example}</ToggleChip>
      ))}
    </Box>
  </>
);
