import { useRef, useState } from 'react';
import { Divider, ListItemIcon, ListItemText, ListSubheader, Menu, MenuItem, Typography } from '@mui/material';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Check from '@mui/icons-material/Check';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { Icon } from './icon.jsx';

/** The menu of openMenu(). */
export function OpenMenu({ anchor, items, label, open, close }) {
  const [path, setPath] = useState([]); // the menus inside it that were opened, one in the other
  const [, again] = useState(0);
  const pressed = useRef(false); // in here, since it is open
  const top = path.at(-1);
  const from = top ? top.menu : items;
  const list = (typeof from === 'function' ? from() : from).filter(Boolean);
  const inset = list.some((i) => i.icon || i.checked != null); // (the words of all start at one line)
  const [came, setCame] = useState(null); // from which item, back here: that one has the focus again
  // (A list to pick from begins at what is picked, any other menu at its first row, whatever is ticked further down.)
  const now = !top && came == null && list.find((i) => !i.divider && !i.heading)?.checked != null ? list.find((i) => i.checked) : null;
  const back = () => {
    setCame(top.at);
    setPath(path.slice(0, -1));
  };
  const pick = (item, at) => {
    if (!open) return undefined; // (the second half of a double click)
    if (item.menu) {
      setCame(null);
      return setPath([...path, { ...item, at }]);
    }
    if (!item.stay) close();
    item.onPick?.();
    return again((n) => n + 1);
  };
  // A right click beside it closes it, and never brings up the browser's menu. (On Windows the click that opened it ends in here: the browser asks when the button comes up.)
  const onContextMenu = (e) => {
    e.preventDefault();
    if (pressed.current && !e.target.closest('[role="menu"]')) close();
  };
  return (
    <Menu anchorEl={anchor} open={open} onClose={() => close()} onPointerDown={() => (pressed.current = true)} onContextMenu={onContextMenu} slotProps={{ list: { 'aria-label': top?.label || label || undefined } }}>
      {top && (
        <MenuItem key={`back ${path.length}`} autoFocus onClick={back} onKeyDown={(e) => e.key === 'ArrowLeft' && back()} sx={{ fontWeight: 600 }}>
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
            autoFocus={i === came}
            role={item.checked == null ? 'menuitem' : 'menuitemcheckbox'}
            aria-checked={item.checked == null ? undefined : !!item.checked}
            aria-haspopup={item.menu ? 'menu' : undefined}
            selected={item === now}
            disabled={item.disabled}
            onClick={() => pick(item, i)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' && item.menu) pick(item, i);
              else if (e.key === 'ArrowLeft' && top) back();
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
