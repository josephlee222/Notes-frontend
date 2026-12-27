import { Divider, ListItemIcon, Menu, MenuItem } from '@mui/material';
import ArrowDownward from '@mui/icons-material/ArrowDownward';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import Close from '@mui/icons-material/Close';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import FormatIndentDecrease from '@mui/icons-material/FormatIndentDecrease';
import FormatIndentIncrease from '@mui/icons-material/FormatIndentIncrease';
import { t } from '../../i18n';

/**
 * What can be done to a checklist item without typing. can: { in, out, up, down }. keep: the caret stays in the text while the
 * menu is open, and a phone's keyboard with it. onPick gets the name of what was chosen; onClosed comes when the menu is gone from the screen.
 */
export default function RowMenu({ el, open, keep, can, date, onPick, onClose, onClosed }) {
  const entry = (does, label, Icon, able = true) => (
    <MenuItem key={does} disabled={!able} onClick={() => onPick(does)}>
      <ListItemIcon>
        <Icon />
      </ListItemIcon>
      {label}
    </MenuItem>
  );
  return (
    <Menu
      anchorEl={el}
      open={open}
      onClose={onClose}
      disableRestoreFocus
      disableAutoFocusItem={keep}
      disableAutoFocus={keep}
      disableEnforceFocus={keep}
      slotProps={{ transition: { onExited: onClosed }, paper: keep ? { onMouseDown: (e) => e.preventDefault() } : undefined }}
    >
      {entry('in', t('Indent'), FormatIndentIncrease, can.in)}
      {entry('out', t('Outdent'), FormatIndentDecrease, can.out)}
      {entry('up', t('Move up'), ArrowUpward, can.up)}
      {entry('down', t('Move down'), ArrowDownward, can.down)}
      <Divider />
      {entry('date', date ? t('Change date') : t('Add date'), EventOutlined)}
      {date && entry('undate', t('Remove date'), EventBusyOutlined)}
      <Divider />
      {entry('remove', t('Remove'), Close)}
    </Menu>
  );
}
