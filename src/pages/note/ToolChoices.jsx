import { useCallback, useEffect } from 'react';
import { ButtonBase, Grow, Paper, Popper } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useScroller } from '../../components/pane';
import { reducedMotion, TIMING } from '../../motion';
import { isEscape } from '../../keys';
import { alongRow } from './alongRow';

// Over the button, with a little room to the edges of the screen.
const ROOM = [
  { name: 'offset', options: { offset: [0, 8] } },
  { name: 'preventOverflow', options: { padding: 8 } },
];

// Moves the line being written up from under the row, so that what a choice does to it can be seen.
function showLine(anchorEl, scroller, row) {
  const node = window.getSelection()?.focusNode;
  const line = (node?.nodeType === Node.TEXT_NODE ? node.parentElement : node)?.getBoundingClientRect();
  if (!line) return;
  const under = line.bottom + row.offsetHeight + 24 - anchorEl.getBoundingClientRect().top;
  if (under > 0) scroller.scrollBy({ top: Math.min(under, Math.max(0, line.top - 72)), behavior: reducedMotion() ? 'auto' : 'smooth' });
}

/**
 * A small row of choices over a button of the note's toolbar (the heading sizes): `choices` are { id, label, sx, on, run }.
 * It leaves the focus in the text, so the selection stays and a phone's keyboard stays open; only when the button was
 * pressed with the keyboard (`byKey`) it takes it. It goes with a choice, Escape, a tap elsewhere and the next key typed.
 */
export default function ToolChoices({ anchorEl, open, byKey, label, choices, onClose }) {
  const scroller = useScroller();
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !anchorEl.contains(e.target) && !e.target.closest?.('[data-tool-choices]') && onClose();
    const key = (e) => {
      const here = e.target === anchorEl || e.target.closest?.('[data-tool-choices]');
      if (isEscape(e)) {
        e.preventDefault(); // only this row: the text keeps the focus
        e.stopPropagation();
        if (here) anchorEl.focus();
      } else if (here) return;
      onClose();
    };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key, true);
    window.addEventListener('input', onClose, true);
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('input', onClose, true);
    };
  }, [open, anchorEl, onClose]);
  const shown = useCallback((row) => row && showLine(anchorEl, scroller, row), [anchorEl, scroller]);
  return (
    <Popper open={open} anchorEl={anchorEl} placement="top" transition sx={{ zIndex: 'modal' }} modifiers={ROOM}>
      {({ TransitionProps }) => (
        <Grow {...TransitionProps} timeout={reducedMotion() ? 0 : TIMING.menu} style={{ transformOrigin: 'bottom' }}>
          <Paper ref={shown} data-tool-choices="" role="group" aria-label={label} elevation={4} onKeyDown={alongRow} onMouseDown={(e) => e.preventDefault()} sx={{ display: 'flex', flexWrap: 'wrap', maxWidth: 'calc(100vw - 16px)', p: 0.5, borderRadius: '16px' }}>
            {choices.map((c, i) => (
              <ButtonBase
                key={c.id}
                aria-pressed={!!c.on}
                autoFocus={byKey && (c.on || (!i && choices.every((x) => !x.on)))}
                onClick={() => {
                  if (byKey) anchorEl.focus();
                  c.run();
                  onClose();
                }}
                sx={{ minWidth: 48, height: 44, px: { xs: 1.25, sm: 1.5 }, borderRadius: '12px', fontFamily: 'fontFamily', whiteSpace: 'nowrap', color: c.on ? 'primary.main' : 'text.primary', ...(c.on ? { bgcolor: (t) => alpha(t.palette.primary.main, 0.12) } : {}), '&:hover': { bgcolor: 'action.hover' }, ...c.sx }}
              >
                {c.label}
              </ButtonBase>
            ))}
          </Paper>
        </Grow>
      )}
    </Popper>
  );
}
