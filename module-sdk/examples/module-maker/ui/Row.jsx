// A line of a list that says what there is: an icon, what it is, and more about it. Some can be switched on and off.
import { Box, Switch, Typography } from '@mui/material';
import { Icon } from 'notes-kit/react';

/** color: of the icon; strong: of its title. isOn and onChange(yes): for one that has a switch. children: under it. */
export function Row({ icon, color = 'text.secondary', strong, title, text, isOn, onChange, children }) {
  const canChoose = isOn !== undefined;
  return (
    <Box component="li">
      <Box component={canChoose ? 'label' : 'div'} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.75, cursor: canChoose ? 'pointer' : undefined }}>
        <Icon of={icon} sx={{ fontSize: 22, flex: 'none', alignSelf: 'flex-start', color }} />
        <Box sx={{ flex: 1, minWidth: 0, opacity: isOn === false ? 0.7 : 1, transition: 'opacity 150ms' }}>
          <Typography variant="body2" sx={{ fontWeight: 600, color: strong }}>{title}</Typography>
          {text && <Typography variant="body2" color="textSecondary" sx={{ overflowWrap: 'anywhere' }}>{text}</Typography>}
          {children}
        </Box>
        {canChoose && <Switch checked={isOn} onChange={(e) => onChange(e.target.checked)} />}
      </Box>
    </Box>
  );
}
/** What they are in. */
export const Rows = (props) => <Box component="ul" {...props} sx={{ listStyle: 'none', m: 0, p: 0 }} />;
