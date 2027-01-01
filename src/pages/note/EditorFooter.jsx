import { useCallback, useEffect, useState } from 'react';
import { Box, Button, Chip, Divider, IconButton, Paper, Stack, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import AddRounded from '@mui/icons-material/AddRounded';
import NotesRounded from '@mui/icons-material/NotesRounded';
import RedoRounded from '@mui/icons-material/RedoRounded';
import UndoRounded from '@mui/icons-material/UndoRounded';
import { UploadRing } from '../../uploads/UploadProgress';
import { MOD } from '../../shortcuts';
import { t } from '../../i18n';
import { alongRow } from './alongRow';
import ToolChoices from './ToolChoices';

// The bar's buttons stand side by side, --cell wide each. A phone shows nine of them: Insert, Undo, Redo and six tools (a
// very narrow one fewer: the last one is cut off there, so it shows that a swipe brings more).
// In a list, indent and outdent take the places of the last two, which move on to where a swipe reaches them; the other
// buttons stay where they are. Where there is room for all, indent and outdent are always there, greyed outside a list.
// The wide bar's extra tools are in the Insert menu too: they go when a side panel leaves no room for them.
const barSx = {
  px: '4px',
  '@media (max-width: 380px)': { px: 0 },
  py: 0.25,
  maxWidth: 860,
  mx: 'auto',
  alignItems: 'center',
  touchAction: 'manipulation', // quick taps on Undo don't zoom
  containerType: 'inline-size',
  '& .MuiIconButton-root': { width: 'var(--cell)', minWidth: 40, height: 48, px: 0, borderRadius: '14px' },
  '& .MuiIconButton-root svg': { fontSize: 'min(1.5rem, 30px)' }, // (with large text they would touch each other)
  '& .tools': {
    display: 'flex', flex: 1, minWidth: 0, overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' },
    // Faded on the side where there is more of it.
    '--l': '0px', '--r': '0px', '&[data-left]': { '--l': '20px' }, '&[data-right]': { '--r': '20px' },
    maskImage: 'linear-gradient(to right, transparent, #000 var(--l), #000 calc(100% - var(--r)), transparent)',
  },
  '& .end': { flex: '0 0 1px', '&:last-child': { ml: '-1px' }, '&:first-of-type': { mr: '-1px' } },
  '@container (max-width: 579px)': { '& .spare': { display: 'none' } },
  '@container (max-width: 799px)': { '& .wide': { display: 'none' } },
};
const NONE = {};

// Watches the two ends of the row of tools: one that is out of sight has more tools on that side.
const watchEnds = (row) => {
  const io = new IntersectionObserver((seen) => seen.forEach((e) => row.toggleAttribute(e.target.dataset.end, !e.isIntersecting)), { root: row });
  row.querySelectorAll('.end').forEach((end) => io.observe(end));
  return () => io.disconnect();
};

// The note's bottom bar: link suggestions while typing [[, the Insert button, undo and redo, and the format tools.
// Sits above an on-screen keyboard.
//   tools     { id, label, keys, icon, run, on, disabled } or { id, divider: true }. wide: only in a wide bar; level: only
//             works in a list; choices (with run() for the usual one, off() for none of them): opens a row to pick from
//   inserting whether the menu that onInsert opens is there
//   history   { undo, redo }: whether there is something to take back or bring back; onHistory('undo' or 'redo')
export default function EditorFooter({ className, barTint, noteId, tools, wide, rich, inList, checklistMode, onTextMode, onInsert, inserting, history, onHistory, suggest, suggestions, onPick, isNewTitle }) {
  const theme = useTheme();
  // The tool whose choices show: { id, el, byKey, open }. They stay drawn while they fade out.
  const [choosing, setChoosing] = useState(NONE);
  const chosen = tools.find((x) => x.id === choosing.id);
  const closeChoices = useCallback(() => setChoosing((c) => (c.open ? { ...c, open: false } : c)), []);
  // Outdent stays a moment longer once it took the line out of the list: one tap too many then does nothing.
  const [held, hold] = useState(0);
  useEffect(() => {
    const timer = held && setTimeout(() => hold(0), 1200);
    return () => clearTimeout(timer);
  }, [held]);
  const level = (tool) => {
    tool.run();
    hold((n) => n + 1);
  };
  // One tap for the usual one, with the others to pick from; a second tap takes it off again. With the keyboard the row
  // is a menu to choose from.
  const choose = (tool, el) => {
    const open = choosing.open && choosing.id === tool.id;
    const byKey = document.activeElement === el;
    if (!byKey && !tool.on) tool.run();
    else if (!byKey && open) tool.off();
    setChoosing({ id: tool.id, el, byKey, open: !open });
  };
  return (
    <Paper
      className={className}
      square
      elevation={6}
      sx={{
        position: 'sticky',
        // Above an on-screen keyboard where the browser doesn't resize the page (keyboardInset.js).
        bottom: 'var(--kb-inset, 0px)',
        zIndex: 2, // (over what lies on the text: the bubble at a link, the buttons on cards)
        pb: 'env(safe-area-inset-bottom)',
        pl: 'var(--edge-l)',
        pr: 'var(--edge-r)',
        borderTop: 1,
        borderColor: 'divider',
        borderRadius: 0,
        transition: 'background-color 250ms linear',
        ...(barTint ? { bgcolor: barTint, backgroundImage: 'none' } : {}),
      }}
    >
      {suggest && (
        <Stack direction="row" spacing={1} role="group" sx={{ overflowX: 'auto', px: 1.5, pt: 1, maxWidth: 860, mx: 'auto' }} aria-label={t('Link suggestions')}>
          {suggestions.map((n) => (
            <Chip key={n.id} label={n.title} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(n.title)} color="primary" variant="outlined" />
          ))}
          {suggest.query.trim() && isNewTitle(suggest.query) && (
            <Chip label={t('New: {title}', { title: suggest.query.trim() })} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(suggest.query.trim())} variant="outlined" />
          )}
          {!suggestions.length && !suggest.query.trim() && (
            <Typography variant="caption" color="textSecondary" sx={{ py: 0.5 }}>
              {t('Type a note title to link it')}
            </Typography>
          )}
        </Stack>
      )}
      {/* The keyboard on a phone stays open for a tap anywhere in the bar, also on a greyed button. */}
      <Stack direction="row" role="toolbar" onKeyDown={alongRow} onMouseDown={(e) => e.preventDefault()} sx={{ ...barSx, '--cell': wide ? '42px' : 'clamp(40px, 100cqw / 9, 48px)', '@media (max-width: 359px)': { '--cell': '42px' } }}>
        <Tooltip disableInteractive title={inserting ? '' : t('Insert')}>
          <IconButton
            aria-label={t('Insert')}
            aria-haspopup="true"
            aria-expanded={inserting}
            onClick={onInsert}
            sx={{
              // (Drawn a little smaller than the place it takes, which touches its neighbours.)
              border: '2px solid transparent',
              backgroundClip: 'padding-box',
              ...(barTint
                ? { bgcolor: alpha(theme.palette.text.primary, 0.1), color: 'text.primary', '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.14) } }
                : { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', '&:hover': { bgcolor: 'primaryContainer.main' } }),
            }}
          >
            <UploadRing noteId={noteId}>
              <AddRounded />
            </UploadRing>
          </IconButton>
        </Tooltip>
        <Tool label={t('Undo')} keys={`${MOD}+Z`} icon={<UndoRounded />} disabled={!history.undo} run={() => onHistory('undo')} />
        <Tool label={t('Redo')} keys={`${MOD}+Shift+Z`} icon={<RedoRounded />} disabled={!history.redo} run={() => onHistory('redo')} />
        {checklistMode ? (
          <Button color="inherit" startIcon={<NotesRounded />} onClick={onTextMode} sx={{ ml: 'auto', color: 'text.secondary', fontWeight: 500 }}>
            {t('Edit as text')}
          </Button>
        ) : (
          <Box className="tools" ref={watchEnds}>
            <span className="end" data-end="data-left" />
            {tools.filter((x) => wide || !x.wide).map((tool) =>
              tool.divider ? (
                <Divider key={tool.id} orientation="vertical" flexItem className={tool.wide ? 'wide' : 'spare'} sx={{ mx: 0.5, my: 1.5 }} />
              ) : (
                <Tool
                  key={tool.id}
                  {...tool}
                  pressed={rich && !tool.level ? !!tool.on : undefined}
                  className={tool.wide ? 'wide' : tool.level && !inList && !held ? 'spare' : undefined}
                  expanded={tool.choices ? choosing.open && choosing.id === tool.id : undefined}
                  run={tool.choices ? (e) => choose(tool, e.currentTarget) : tool.level ? () => level(tool) : tool.run}
                />
              ),
            )}
            <span className="end" data-end="data-right" />
          </Box>
        )}
      </Stack>
      {choosing.id && <ToolChoices anchorEl={choosing.el} open={choosing.open} byKey={choosing.byKey} onClose={closeChoices} label={chosen?.choicesLabel} choices={chosen?.choices || []} />}
    </Paper>
  );
}

function Tool({ label, keys, icon, run, on, disabled, pressed, expanded, className }) {
  const { palette } = useTheme();
  const tip = (
    <>
      {label}
      {keys && <Box component="span" sx={{ ml: 1, opacity: 0.75, '@media (hover: none)': { display: 'none' } }}>{keys}</Box>}
    </>
  );
  return (
    // (Not over the row of choices that the button opens.)
    <Tooltip title={expanded ? '' : tip}>
      <span className={className}>
        <IconButton
          aria-label={label}
          aria-pressed={pressed}
          aria-expanded={expanded}
          // (Not `disabled`: a greyed button would lose the focus, as Undo does when it has taken back everything.)
          aria-disabled={disabled || undefined}
          disableRipple={disabled}
          onClick={disabled ? undefined : run}
          sx={disabled ? { color: 'action.disabled', cursor: 'default', '&:hover': { bgcolor: 'transparent' } } : on ? { color: 'primary.main', bgcolor: alpha(palette.primary.main, 0.12), '&:hover': { bgcolor: alpha(palette.primary.main, 0.18) } } : undefined}
        >
          {icon}
        </IconButton>
      </span>
    </Tooltip>
  );
}
