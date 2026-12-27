import { useRef } from 'react';
import { Box, ButtonBase, Tooltip, Typography } from '@mui/material';
import Check from '@mui/icons-material/Check';
import { t } from '../i18n';

const NEXT = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Round colours to pick one from: radio buttons, one stop for Tab, with the arrow keys from one to the next. (They only go
 * there: Enter, space or a tap picks, because picking may close the window.)
 *   colors   [{ id, name, css }]; css: the colour, none for "no colour"
 *   value    the id of the one that is on
 *   size     of the dot, in a place of at least 40 px. names: written under them
 */
export default function ColorDots({ label, colors, value, onPick, size = 28, names, sx }) {
  const group = useRef(null);
  const tabStop = Math.max(0, colors.findIndex((c) => c.id === value));
  const onKeyDown = (e) => {
    const by = NEXT[e.key];
    if (!by) return;
    e.preventDefault();
    const all = [...group.current.querySelectorAll('[role=radio]')];
    all[(all.indexOf(document.activeElement) + by + all.length) % all.length].focus();
  };
  return (
    <Box ref={group} role="radiogroup" aria-label={label} onKeyDown={onKeyDown} sx={{ display: 'flex', gap: 0.5, ...sx }}>
      {colors.map(({ id, name, css }, i) => {
        const on = id === value;
        const dot = (
          <ButtonBase
            key={id}
            role="radio"
            aria-checked={on}
            aria-label={t(name)}
            tabIndex={i === tabStop ? 0 : -1}
            onClick={() => onPick(id)}
            sx={{ flexDirection: 'column', gap: 0.5, minWidth: 40, minHeight: 40, borderRadius: names ? '16px' : '50%', py: names ? 1 : 0, '&:hover .dot': { borderColor: 'text.secondary' }, '&.Mui-focusVisible': { bgcolor: 'action.focus' } }}
          >
            <Box
              component="span"
              className="dot own-colour"
              sx={{ width: size, height: size, display: 'grid', placeItems: 'center', borderRadius: '50%', bgcolor: css, border: 1, borderColor: 'action.disabled', color: 'text.primary', ...(on && { outline: '3px solid', outlineColor: (theme) => theme.palette.primary.main, outlineOffset: 2 }) }}
            >
              {names && on && <Check sx={{ fontSize: 20 }} />}
            </Box>
            {names && (
              <Typography component="span" aria-hidden variant="caption" sx={{ fontWeight: on ? 600 : 400 }}>
                {t(name)}
              </Typography>
            )}
          </ButtonBase>
        );
        return names ? dot : <Tooltip key={id} title={t(name)}>{dot}</Tooltip>;
      })}
    </Box>
  );
}
