import { useState, useSyncExternalStore } from 'react';
import { Button, Divider, ListItemIcon, ListItemText, ListSubheader, Menu, MenuItem, Snackbar, Typography } from '@mui/material';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Check from '@mui/icons-material/Check';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { closeMenu, hideSnack, shown, subscribe } from './feedback.js';
import { Icon } from './icon.jsx';

/** Draws what feedback.js was asked for. start() has it in the page. */
export function Hosts() {
  const { menu, dialogs, snack } = useSyncExternalStore(subscribe, shown);
  return (
    <>
      {menu && <OpenMenu key={menu.id} {...menu} />}
      {dialogs.map(({ id, Component, props, open, close }) => (
        <Component key={id} {...props} open={open} close={close} />
      ))}
      {snack && <Message key={snack.id} {...snack} />}
    </>
  );
}

function OpenMenu({ anchor, items, label, open }) {
  const [path, setPath] = useState([]); // the menus inside it that were opened, one in the other
  const [, again] = useState(0);
  const top = path.at(-1);
  const from = top ? top.menu : items;
  const list = (typeof from === 'function' ? from() : from).filter(Boolean);
  const inset = list.some((i) => i.icon || i.checked != null); // (the words of all start at one line)
  // (A list to pick from begins at what is picked, any other menu at its first row, whatever is ticked further down.)
  const now = !top && list.find((i) => !i.divider && !i.heading)?.checked != null ? list.find((i) => i.checked) : null;
  const pick = (item) => {
    if (item.menu) return setPath([...path, item]);
    if (!item.stay) closeMenu();
    item.onPick?.();
    return again((n) => n + 1);
  };
  return (
    <Menu anchorEl={anchor} open={open} onClose={closeMenu} slotProps={{ list: { 'aria-label': top?.label || label || undefined } }}>
      {top && (
        <MenuItem key={`back ${path.length}`} autoFocus onClick={() => setPath(path.slice(0, -1))} sx={{ fontWeight: 600 }}>
          <ListItemIcon>
            <ArrowBack fontSize="small" />
          </ListItemIcon>
          {top.label}
        </MenuItem>
      )}
      {list.map((item, i) =>
        item.divider ? (
          <Divider key={i} component="li" />
        ) : item.heading ? (
          <ListSubheader key={i} role="presentation" sx={{ lineHeight: '36px', bgcolor: 'transparent', position: 'static' }}>
            {item.heading}
          </ListSubheader>
        ) : (
          <MenuItem
            key={`${path.length} ${i}`}
            role={item.checked == null ? 'menuitem' : 'menuitemcheckbox'}
            aria-checked={item.checked == null ? undefined : !!item.checked}
            aria-haspopup={item.menu ? 'menu' : undefined}
            selected={item === now}
            disabled={item.disabled}
            onClick={() => pick(item)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' && item.menu) pick(item);
              else if (e.key === 'ArrowLeft' && top) setPath(path.slice(0, -1));
            }}
            sx={{ minHeight: { xs: 48, sm: 40 }, ...(item.danger && { color: 'error.main', '& .MuiListItemIcon-root': { color: 'inherit' } }), ...(item === now && { '&.Mui-selected': { bgcolor: 'transparent' }, '&.Mui-selected:hover, &.Mui-selected.Mui-focusVisible': { bgcolor: 'action.hover' } }) }}
          >
            {inset && <ListItemIcon>{item.icon ? <Icon of={item.icon} fontSize="small" /> : item.checked && <Check fontSize="small" />}</ListItemIcon>}
            <ListItemText disableTypography sx={{ m: 0, overflowWrap: 'anywhere' }}>
              {item.label}
            </ListItemText>
            {item.hint && (
              <Typography variant="body2" color="textSecondary" sx={{ ml: 2 }}>
                {item.hint}
              </Typography>
            )}
            {item.icon && item.checked && <Check fontSize="small" sx={{ ml: 1 }} />}
            {item.menu && <ChevronRight fontSize="small" sx={{ ml: 1, color: 'text.secondary' }} />}
          </MenuItem>
        ),
      )}
    </Menu>
  );
}

function Message({ text, action, open }) {
  return (
    <Snackbar
      open={open}
      autoHideDuration={action ? 7000 : 4000}
      onClose={(e, why) => why !== 'clickaway' && hideSnack()}
      message={text}
      action={
        action && (
          <Button
            size="small"
            // (Whoever still holds down the key from what this undoes didn't press this one.)
            onKeyDown={(e) => e.repeat && e.preventDefault()}
            onClick={() => {
              hideSnack();
              action.run();
            }}
          >
            {action.label}
          </Button>
        )
      }
      sx={{ bottom: { xs: 'calc(max(8px, env(safe-area-inset-bottom)) + var(--fab, 0px))' } }}
      // (say() has told it to screen readers already)
      slotProps={{ content: { role: 'presentation' } }}
    />
  );
}
