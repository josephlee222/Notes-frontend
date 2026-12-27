import { useState } from 'react';
import { Avatar, Box, Button, Chip, Divider, IconButton, InputBase, ListItemIcon, Menu, MenuItem, Skeleton, Tooltip, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import Close from '@mui/icons-material/Close';
import { DUR, EASE, transition } from '../../motion';
import { useShell } from '../../components/shell';
import SyncIndicator from '../../components/SyncIndicator';
import MenuIcon from '@mui/icons-material/Menu';
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import { useColumns } from '../../components/masonryLayout';
import { useScrolled } from '../../components/useScrolled';
import { usePane } from '../../components/pane';
import { t } from '../../i18n';
import { initial } from '../../people';
import { isEscape } from '../../keys';
import { focusPage } from '../../motion/focus';
import { atEnd } from '../../components/edges';

export function ErrorDetails({ text }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <Typography variant="caption" sx={{ maxWidth: 360, overflowWrap: 'anywhere', fontFamily: 'ui-monospace, Menlo, monospace' }}>
      {text}
    </Typography>
  ) : (
    <Button size="small" color="inherit" onClick={() => setOpen(true)} sx={{ textDecoration: 'underline', minHeight: 32 }}>
      {t('Details')}
    </Button>
  );
}

export function SkeletonGrid({ columns }) {
  const room = useColumns();
  const heights = [120, 180, 90, 150, 110, 160];
  return (
    <Box sx={{ columnCount: columns || room, columnGap: 1.5 }} aria-busy="true" aria-label={t('Loading notes')}>
      {heights.map((h, i) => (
        <Skeleton key={i} variant="rounded" height={h} sx={{ mb: 1.5, borderRadius: '16px', breakInside: 'avoid' }} />
      ))}
    </Box>
  );
}

// Material 3 search bar at the top of the notes list, holding the menu button and the account avatar.
export function SearchHeader({ inputRef, q, setQ, rail, sortButton, user, onAvatar, title, onClearTitle, onFocusChange, onTab, overlay, covered }) {
  const { openDrawer, logout } = useShell();
  const pane = usePane();
  const scrolled = useScrolled();
  const [accountEl, setAccountEl] = useState(null);
  return (
    <Box
      component="header"
      role="none"
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: 1100,
        pl: 'calc(12px + var(--edge-l))',
        pr: 'calc(12px + var(--edge-r))',
        pt: 'calc(8px + env(safe-area-inset-top))',
        pb: 1,
        bgcolor: scrolled ? 'surface.scrolled' : 'surface.main',
        transition: transition('background-color', DUR.short4, EASE.linear),
        viewTransitionName: pane ? 'none' : 'appbar',
      }}
    >
      <Box
        role="search"
        inert={covered}
        onBlur={() => onFocusChange?.(false)}
        sx={{
          display: 'flex',
          alignItems: 'center',
          height: 56,
          borderRadius: '28px',
          bgcolor: 'surface.search',
          pl: 0.5,
          pr: 0.5,
          maxWidth: { md: 720 }, // (on a tablet it is as wide as the cards)
          mx: 'auto',
        }}
      >
        {rail ? (
          <SearchIcon sx={{ mx: 1.5, color: 'text.secondary' }} />
        ) : (
          <IconButton aria-label={t('Open menu')} onClick={openDrawer}>
            <MenuIcon />
          </IconButton>
        )}
        {title && (
          <Chip
            label={
              <>
                {/* Phones show only the last part of a nested label; the full path is in the tooltip. */}
                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' }, '#list-pane &': { display: 'none' } }}>{title.label}</Box>
                <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' }, '#list-pane &': { display: 'inline' } }}>{title.short || title.label}</Box>
              </>
            }
            title={title.label}
            icon={title.icon}
            onDelete={onClearTitle}
            size="small"
            sx={{ ml: 0.5, mr: 0.5, maxWidth: title.view ? 'none' : '40%', minWidth: 0, '& .MuiChip-icon': { display: { xs: 'none', sm: 'flex' } }, '& .MuiChip-label': { pl: { xs: 1.25, sm: 1 } }, bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', '& .MuiChip-icon, & .MuiChip-deleteIcon': { color: 'inherit' } }}
            slotProps={{ deleteIcon: { 'aria-label': t('Leave {name}', { name: title.label }) } }}
          />
        )}
        <InputBase
          inputRef={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            // While an input method is composing, Escape cancels the word, not the search.
            if (isEscape(e)) {
              e.stopPropagation(); // (it would close the note beside the list as well)
              // The first one clears what was typed, the next one leaves the field.
              if (q) setQ('');
              else focusPage();
            }
            if (e.key === 'Tab') onTab?.(e);
          }}
          onFocus={() => onFocusChange?.(true)}
          placeholder={title ? t('Search') : t('Search your notes')}
          sx={{ flex: 1, minWidth: 56, fontSize: 'max(16px, 1rem)', ml: 0.5 }}
          inputProps={{ 'aria-label': title ? t('Search {name}', { name: title.label }) : t('Search your notes'), type: 'text', enterKeyHint: 'search', autoComplete: 'off' }}
        />
        {q ? (
          <IconButton
            aria-label={t('Clear search')}
            onClick={(e) => {
              setQ('');
              if (!e.detail) inputRef.current?.focus(); // pressed with the keyboard, and the button goes
            }}
          >
            <Close />
          </IconButton>
        ) : (
          <>
            <SyncIndicator short={!!title} />
            {sortButton}
          </>
        )}
        <Tooltip title={t('Account and settings')}>
          <IconButton aria-label={t('Account and settings')} onClick={(e) => setAccountEl(e.currentTarget)}>
            <Avatar sx={{ width: 32, height: 32, fontSize: 15, bgcolor: 'accent.main', color: 'accent.contrastText' }}>
              {initial(user?.display_name || user?.username)}
            </Avatar>
          </IconButton>
        </Tooltip>
        <Menu
          anchorEl={accountEl}
          open={!!accountEl}
          onClose={() => setAccountEl(null)}
          {...atEnd}
          slotProps={{ paper: { sx: { minWidth: 240, borderRadius: '16px' } } }}
        >
          <Box sx={{ px: 2, py: 1.25 }}>
            <Typography sx={{ fontWeight: 600 }} noWrap>
              {user?.display_name || user?.username}
            </Typography>
            <Typography variant="body2" color="textSecondary" noWrap>
              @{user?.username}
            </Typography>
          </Box>
          <Divider />
          {[
            [t('Manage account'), <ManageAccountsOutlined key="i" />, () => onAvatar('account')],
            [t('Settings'), <SettingsOutlined key="i" />, () => onAvatar()],
            [t('Sign out'), <LogoutOutlined key="i" />, () => logout()],
          ].map(([label, icon, run]) => (
            <MenuItem
              key={label}
              onClick={() => {
                setAccountEl(null);
                run();
              }}
              sx={{ minHeight: 48 }}
            >
              <ListItemIcon>{icon}</ListItemIcon>
              {label}
            </MenuItem>
          ))}
        </Menu>
      </Box>
      {overlay}
    </Box>
  );
}

