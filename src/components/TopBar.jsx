import { AppBar, Box, IconButton, Toolbar, Typography } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import ArrowBack from '@mui/icons-material/ArrowBack';
import { useNavigate } from 'react-router-dom';
import { useShell } from './shell';
import { navTransition } from '../motion';
import { usePane } from './pane';
import Close from '@mui/icons-material/Close';
import { useScrolled } from './useScrolled';
import PageHeading from './PageHeading';
import { PAGE_TITLE, usePageTitle } from '../usePageTitle';
import { t } from '../i18n';

// `back` shows a back arrow (or a close button in the editor pane); `onBack` replaces what it does,
// so a page can pick its own transition back (the editor shrinks into its card).
// `heading` names a page that has no title in its bar: a note, which shows its title itself.
export default function TopBar({ title, heading, back, onBack, children, bg }) {
  const nav = useNavigate();
  usePageTitle(title);
  const { openDrawer, rail, trouble } = useShell();
  const pane = usePane();
  const scrolled = useScrolled();
  return (
    <AppBar
      role="none" // the page's own bar, not the banner of the whole site
      position="sticky"
      sx={{
        pt: 'env(safe-area-inset-top)',
        viewTransitionName: pane ? 'none' : 'appbar',
        ...(bg ? { bgcolor: bg } : scrolled ? { bgcolor: 'surface.scrolled' } : {}),
        ...(bg && scrolled ? { boxShadow: '0 1px 0 rgba(0,0,0,.08)' } : {}),
      }}
    >
      <Toolbar>
        {back && pane ? (
          <IconButton edge="start" color="inherit" aria-label={t('Close note')} onClick={onBack || (() => nav(`/${location.search}`))}>
            <Close />
          </IconButton>
        ) : back ? (
          <IconButton edge="start" color="inherit" aria-label={t('Back')} onClick={onBack || (() => navTransition(back === 'axis' ? 'back' : 'close', () => (history.state?.idx > 0 ? nav(-1) : nav('/', { replace: true }))))}>
            <ArrowBack />
          </IconButton>
        ) : rail ? null : (
          <IconButton edge="start" color="inherit" aria-label={t('Open menu')} onClick={openDrawer}>
            <MenuIcon />
          </IconButton>
        )}
        {title ? (
          <>
            <Typography variant="h6" component="h1" id={PAGE_TITLE} sx={{ flex: 1, ml: back || !rail ? 1 : 0, fontWeight: 500 }} noWrap>
              {title}
            </Typography>
            {trouble}
          </>
        ) : (
          <Box sx={{ flex: 1 }}>
            <PageHeading>{heading}</PageHeading>
          </Box>
        )}
        {children}
      </Toolbar>
    </AppBar>
  );
}
