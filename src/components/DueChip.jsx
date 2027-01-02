import { useTheme } from '@mui/material/styles';
import { dueLabel, todayKey } from '../due';
import { dateParts } from '../format';
import './due.css';

const WHOLE = { whiteSpace: 'nowrap' };
const BLOCK = { display: 'inline-block' };
/** A date that goes on to a second line only between its parts, where it has to. (Not with `word-break: keep-all`: Safari
 *  would break "15:15" in two.) end: a mark that stays with the last of them.
 *  long: there are other words with it, which may need more than a line of their own. */
export const DateText = ({ text, end, long }) => dateParts(text).map((part, i, all) => (i % 2 ? part : <span key={i} style={long ? BLOCK : WHOLE}>{part}{i === all.length - 1 && end}</span>));

// A task's due date ("📅 2026-12-24" or "due:2026-12-24" in the text) shown as a small date chip. A finished task
// (done) is never late. The list of notes shows hundreds: plain elements draw five times as fast as MUI's Box and icon.
export function DueChip({ date, done = false }) {
  const { mode, text, primary, error, divider } = useTheme().palette;
  const today = todayKey();
  const dark = mode === 'dark';
  const late = !done && date < today;
  // (These reds can be read on every note colour. With a red accent "Today" is red too, but its line stays grey.)
  const color = late ? (dark ? '#ffb4ab' : error.dark) : !done && date === today ? (dark ? primary.main : primary.dark) : text.secondary;
  return (
    <span className="due" title={date} style={{ '--due': color, '--due-line': late ? color : divider }}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2m0 16H5V10h14zm0-12H5V6h14zm-7 5h5v5h-5z" />
      </svg>
      <span>
        <DateText text={dueLabel(date)} />
      </span>
    </span>
  );
}
