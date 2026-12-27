import { Button } from '@mui/material';
import { focusPage } from '../motion/focus';
import { DUR, EASE, transition } from '../motion';

/** The first thing Tab reaches, and only seen then: past the menu and the list, to the page itself. */
export default function SkipLink({ children }) {
  return (
    <Button
      variant="contained"
      onClick={focusPage}
      disableFocusRipple // (it only shows while it has the focus)
      sx={{
        position: 'fixed',
        top: 'calc(8px + env(safe-area-inset-top))',
        left: 'calc(8px + env(safe-area-inset-left))',
        zIndex: 'tooltip',
        minHeight: 48,
        px: 2.5,
        borderRadius: '24px',
        boxShadow: 3,
        transition: transition('transform', DUR.short4, EASE.emphasizedDecelerate),
        '&:not(:focus)': { transform: 'translateY(calc(-100% - 24px - env(safe-area-inset-top)))', boxShadow: 'none' },
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}
    >
      {children}
    </Button>
  );
}
