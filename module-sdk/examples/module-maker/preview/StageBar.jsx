// The app bar over a page in the preview, as the app draws it (src/modules/custom/ModuleBar.jsx): what the module has in it, on the width that there is here.
import { useEffect, useRef, useState } from 'react';
import { Box, ButtonBase, Divider, IconButton, InputBase, ListItemIcon, ListSubheader, Menu, MenuItem, Tooltip, Typography } from '@mui/material';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Check from '@mui/icons-material/Check';
import CloseRounded from '@mui/icons-material/CloseRounded';
import ExpandMore from '@mui/icons-material/ExpandMore';
import MenuRounded from '@mui/icons-material/Menu';
import MoreVert from '@mui/icons-material/MoreVert';
import Search from '@mui/icons-material/Search';
import { Icon, t } from 'notes-kit/react';

const NOTHING = { depth: 0, actions: [], covers: 0 };

/** bar: what cleanBar() made of it, or null; name: the module's; finds: goes up when it asks for its search; press(id, value), focus(): to the module. */
export function StageBar({ bar, name, finds, wide, press, focus }) {
  const { title = name, subtitle, depth, menu, menuLabel, search, actions, progress, scrolled, cover } = bar || NOTHING;
  const [open, setOpen] = useState(null); // the menu: { id, el }
  const places = (wide ? 5 : 3) - (search ? 1 : 0);
  const shown = actions.length <= places ? actions : actions.slice(0, places - 1);
  const more = actions.slice(shown.length);
  const act = (e, id) => {
    // (Who pressed it with the keyboard goes on in the module.)
    if (e?.detail === 0) focus();
    press(id);
  };
  const items = !open ? [] : open.id === 'menu' ? menu : open.id === 'more' ? more.map((a) => ({ label: a.label, icon: a.icon, disabled: a.disabled, hint: a.badge, action: a })) : actions.find((a) => `action/${a.id}` === open.id)?.menu;
  const pick = (e, item, i) => {
    if (item.action?.menu) return setOpen({ id: `action/${item.action.id}`, el: open.el });
    if (!item.stay) setOpen(null);
    return act(e, item.action ? `action/${item.action.id}` : `${open.id}/${i}`);
  };
  return (
    <Box sx={{ position: 'relative', flex: 'none', zIndex: 1, bgcolor: scrolled ? 'surface.scrolled' : 'background.default', transition: 'background-color 200ms' }}>
      <Box inert={!!cover} sx={{ display: 'flex', alignItems: 'center', minHeight: 56, pl: 1.5, pr: 0.5 }}>
        {depth > 0 ? (
          <IconButton aria-label={t('Back')} color="inherit" onClick={(e) => act(e, 'back')} sx={{ ml: -0.5 }}><ArrowBack /></IconButton>
        ) : (
          !wide && <MenuRounded aria-hidden sx={{ m: '8px 8px 8px 4px' }} />
        )}
        <Box key={`title ${depth}`} sx={{ flex: 1, minWidth: 0, ml: 1, '@keyframes come': { from: { opacity: 0, transform: 'translateX(12px)' } }, animation: 'come 200ms', '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}>
          {menu ? (
            <ButtonBase aria-haspopup="menu" aria-expanded={open?.id === 'menu'} title={menuLabel} onClick={(e) => setOpen({ id: 'menu', el: e.currentTarget })} sx={{ maxWidth: '100%', minHeight: 40, borderRadius: '20px', pl: 1.5, pr: 0.75, ml: -1.5, '&:hover': { bgcolor: 'action.hover' } }}>
              <Typography variant="h6" component="span" noWrap sx={{ fontWeight: 500, fontSize: '1.125rem' }}>{title}</Typography>
              <ExpandMore sx={{ color: 'text.secondary', ml: 0.25 }} />
            </ButtonBase>
          ) : (
            <Typography variant="h6" component="div" noWrap sx={{ fontWeight: 500, fontSize: '1.125rem', lineHeight: subtitle ? 1.3 : undefined }}>{title}</Typography>
          )}
          {subtitle && <Typography variant="body2" color="textSecondary" noWrap sx={{ lineHeight: 1.3 }}>{subtitle}</Typography>}
        </Box>
        {search && <SearchField key={`search ${depth}`} search={search} finds={finds} wide={wide} press={press} focus={focus} />}
        {shown.map((a) => (
          <Tooltip key={a.id} title={a.disabled ? '' : a.label}>
            <span>
              <IconButton
                color="inherit"
                aria-label={a.badge ? `${a.label}, ${a.badge}` : a.label}
                aria-pressed={a.on}
                aria-haspopup={a.menu ? 'menu' : undefined}
                disabled={a.disabled}
                onClick={(e) => (a.menu ? setOpen({ id: `action/${a.id}`, el: e.currentTarget }) : act(e, `action/${a.id}`))}
                sx={{ width: 44, height: 44, ...(a.on && { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }) }}
              >
                <Icon of={a.icon} />
                {a.badge && <Box component="span" aria-hidden sx={{ position: 'absolute', top: 2, right: 2, minWidth: '1.125rem', height: '1.125rem', px: 0.5, borderRadius: '99px', bgcolor: 'accent.main', color: 'accent.contrastText', fontSize: '0.6875rem', fontWeight: 600, lineHeight: '1.125rem' }}>{a.badge}</Box>}
              </IconButton>
            </span>
          </Tooltip>
        ))}
        {more.length > 0 && <IconButton color="inherit" aria-label={t('More actions')} aria-haspopup="menu" onClick={(e) => setOpen({ id: 'more', el: e.currentTarget })} sx={{ width: 44, height: 44 }}><MoreVert /></IconButton>}
      </Box>
      {progress != null && (
        <Box role="progressbar" aria-label={t('Progress')} aria-valuenow={Math.round(progress * 100)} sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, bgcolor: 'action.hover', overflow: 'hidden' }}>
          <Box sx={{ height: 1, bgcolor: 'accent.main', transformOrigin: 'left', transform: `scaleX(${progress})`, transition: 'transform 250ms' }} />
        </Box>
      )}
      {/* While the module shows a menu or a dialog, a press on the bar closes that. */}
      <Box onClick={() => press('cover')} sx={{ position: 'absolute', inset: 0, bgcolor: 'rgba(0, 0, 0, 0.4)', opacity: cover === 'dim' ? 1 : 0, pointerEvents: cover ? 'auto' : 'none', transition: 'opacity 200ms' }} />
      <Menu anchorEl={open?.el} open={!!open && !!items?.length} onClose={() => setOpen(null)} slotProps={{ paper: { sx: { minWidth: 200, maxWidth: 'min(360px, calc(100vw - 32px))' } } }}>
        {(items || []).map((item, i) =>
          item.divider ? (
            <Divider key={i} component="li" />
          ) : item.heading ? (
            <ListSubheader key={i} sx={{ lineHeight: '36px', bgcolor: 'transparent', position: 'static' }}>{item.heading}</ListSubheader>
          ) : (
            <MenuItem key={i} role={item.checked == null ? 'menuitem' : 'menuitemcheckbox'} aria-checked={item.checked} disabled={item.disabled} onClick={(e) => pick(e, item, i)} sx={{ minHeight: 44, ...(item.danger && { color: 'error.main', '& .MuiListItemIcon-root': { color: 'inherit' } }) }}>
              {items.some((one) => one.icon || one.checked != null) && <ListItemIcon>{item.icon ? <Icon of={item.icon} fontSize="small" /> : item.checked && <Check fontSize="small" />}</ListItemIcon>}
              <Box sx={{ flex: 1, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{item.label || t('Untitled')}</Box>
              {item.hint && <Typography variant="body2" color="textSecondary" sx={{ ml: 2 }}>{item.hint}</Typography>}
              {item.icon && item.checked && <Check fontSize="small" sx={{ ml: 1 }} />}
            </MenuItem>
          ),
        )}
      </Menu>
    </Box>
  );
}

/** The search of the module: an icon that becomes a field over the bar, or a field in it where there is room. */
function SearchField({ search, finds, wide, press, focus }) {
  const [typed, setTyped] = useState({ text: '', n: 0 });
  const [opened, setOpened] = useState(false);
  const field = useRef(null);
  // (What is typed stays until the module has seen it all; then it has the last word.)
  const text = search.seen >= typed.n ? search.value : typed.text;
  const type = (next) => {
    setTyped({ text: next, n: typed.n + 1 });
    press('search', { text: next, n: typed.n + 1 });
  };
  const open = wide || opened || !!text;
  const first = useRef(finds);
  useEffect(() => {
    if (finds === first.current) return;
    first.current = finds;
    setOpened(true);
    setTimeout(() => field.current?.focus());
  }, [finds]);
  const close = () => {
    if (text) type('');
    setOpened(false);
    focus();
  };
  const words = search.placeholder || t('Search');
  if (!open)
    return (
      <IconButton color="inherit" aria-label={words} onClick={() => (setOpened(true), setTimeout(() => field.current?.focus()))} sx={{ width: 44, height: 44 }}><Search /></IconButton>
    );
  return (
    <Box role="search" sx={{ display: 'flex', alignItems: 'center', bgcolor: 'surface.search', borderRadius: '24px', height: 44, ...(wide ? { flex: '0 1 280px', mr: 0.5 } : { position: 'absolute', zIndex: 1, left: 8, right: 8, top: 6 }) }}>
      {wide ? <Search sx={{ color: 'text.secondary', ml: 1.5, mr: 1 }} /> : <IconButton aria-label={t('Close search')} onClick={close}><ArrowBack /></IconButton>}
      <InputBase
        inputRef={field}
        value={text}
        onChange={(e) => type(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || (e.key !== 'Enter' && e.key !== 'Escape')) return;
          e.preventDefault();
          e.stopPropagation();
          if (e.key === 'Enter') focus();
          else if (text) type('');
          else close();
        }}
        placeholder={words}
        slotProps={{ input: { 'aria-label': words, type: 'text', enterKeyHint: 'search', autoComplete: 'off' } }}
        sx={{ flex: 1, minWidth: 0, fontSize: 'max(16px, 1rem)' }}
      />
      {text && <IconButton size="small" aria-label={t('Clear search')} onClick={() => (type(''), field.current?.focus())} sx={{ mr: 0.5 }}><CloseRounded fontSize="small" /></IconButton>}
    </Box>
  );
}
