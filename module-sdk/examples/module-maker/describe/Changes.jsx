// What an answer changes in a project, file by file. Each opens to its lines.
import { useId, useState } from 'react';
import { Box, ButtonBase, Collapse, Typography } from '@mui/material';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import { commas, num, reduced, t, tn } from 'notes-kit/react';
import { GroupName, Tag } from '../ui/controls.jsx';
import { stateGround, stateInk } from '../ui/stateLook.js';

const KINDS = { '+': 'good', '-': 'error' };
const clipped = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };
/** "New: Card, Bar chart" and so on, of a screen. */
const partLines = ({ new: fresh, changed, gone }) => [fresh.length && t('Added: {parts}', { parts: commas(fresh) }), changed.length && t('Changed: {parts}', { parts: commas(changed) }), gone.length && t('Deleted: {parts}', { parts: commas(gone) })].filter(Boolean);

/** changes: of changesOf() in changes.js. */
export const Changes = ({ changes }) =>
  changes.length > 0 && (
    <Box component="section" aria-label={t('Changes')} sx={{ mt: 2 }}>
      <GroupName sx={{ mb: 1 }}>{t('Changes')}</GroupName>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, border: 1, borderColor: 'divider', borderRadius: '14px', overflow: 'hidden' }}>
        {changes.map((change) => <File key={change.file} {...change} />)}
      </Box>
    </Box>
  );

function File({ title, what, parts, plus, minus, lines, more, byHand }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const told = parts && what === 'changed' ? partLines(parts) : [];
  return (
    <Box component="li" sx={{ '& + &': { borderTop: 1, borderColor: 'divider' } }}>
      <ButtonBase aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} sx={{ width: 1, minHeight: 48, justifyContent: 'flex-start', textAlign: 'left', gap: 1, pl: 1.5, pr: 1, py: 1, '--focus-offset': '-2px', '&:hover': { bgcolor: 'action.hover' } }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 1 }}>
            <Typography variant="body2" component="span" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{title}</Typography>
            {what !== 'changed' && <Tag>{what === 'new' ? t('Added') : t('Deleted')}</Tag>}
          </Box>
          {told.map((line) => <Typography key={line} variant="caption" color="textSecondary" component="div" sx={{ overflowWrap: 'anywhere', ...(!open && clipped) }}>{line}</Typography>)}
          {byHand && <Typography variant="caption" component="div" sx={{ color: stateInk('warning') }}>{t('Changes made since copying will be lost.')}</Typography>}
        </Box>
        <Count kind="good" sign="+" n={plus} label={tn(plus, '{n} line added', '{n} lines added')} />
        <Count kind="error" sign="−" n={minus} label={tn(minus, '{n} line deleted', '{n} lines deleted')} />
        <ExpandMoreRounded sx={{ fontSize: 20, flex: 'none', color: 'text.secondary', transform: open ? 'rotate(180deg)' : 'none', transition: reduced() ? 'none' : 'transform 200ms' }} />
      </ButtonBase>
      <Collapse id={id} in={open} unmountOnExit timeout={reduced() ? 0 : 200}>
        <Box tabIndex={0} role="group" aria-label={title} sx={{ borderTop: 1, borderColor: 'divider', py: 0.5, maxHeight: 320, overflow: 'auto', overscrollBehavior: 'contain', fontFamily: 'var(--mono)', fontSize: '0.75rem', lineHeight: 1.6, '--focus-offset': '-2px' }}>
          {lines.map(({ sign, text }, i) => (
            <Box key={i} sx={{ display: 'flex', px: 1.5, color: KINDS[sign] ? 'text.primary' : 'text.secondary', bgcolor: KINDS[sign] && stateGround(KINDS[sign]) }}>
              <Box component="span" sx={{ flex: 'none', width: 18, userSelect: 'none', color: stateInk(KINDS[sign]) }}>{sign === '-' ? '−' : sign}</Box>
              <Box component="span" sx={{ minWidth: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{text}</Box>
            </Box>
          ))}
          {more > 0 && <Box sx={{ px: 1.5, color: 'text.secondary' }}>{t('and {n} more', { n: num(more) })}</Box>}
        </Box>
      </Collapse>
    </Box>
  );
}
const Count = ({ kind, sign, n, label }) => n > 0 && <Typography variant="caption" role="img" aria-label={label} sx={{ flex: 'none', fontWeight: 600, color: stateInk(kind) }}>{sign}{num(n)}</Typography>;
