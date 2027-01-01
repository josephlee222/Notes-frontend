// The places that use something, to go to: closed at first, as most come for something else.
import { useRef, useState } from 'react';
import { Box, Button, ButtonBase, Collapse, Typography } from '@mui/material';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import CodeRounded from '@mui/icons-material/CodeRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import SmartphoneOutlined from '@mui/icons-material/SmartphoneOutlined';
import WidgetsOutlined from '@mui/icons-material/WidgetsOutlined';
import { Icon, reduced, t, tn } from 'notes-kit/react';
import { screenName, titleOfUse } from '../problems/titles.js';

const ICONS = { part: WidgetsOutlined, bar: WidgetsOutlined, screen: SmartphoneOutlined, blocks: ExtensionOutlined, code: CodeRounded };

/** uses: what usesOf() gave; onGo(at): fields for setView. */
export function UsedIn({ project, uses, onGo }) {
  const [open, setOpen] = useState(false);
  const list = useRef(null);
  return (
    <Box>
      <Button size="small" color="inherit" aria-expanded={open} onClick={() => setOpen(!open)} endIcon={<ExpandMoreRounded sx={{ transition: 'transform 200ms', transform: open ? 'rotate(180deg)' : 'none' }} />} sx={{ ml: -1.5, color: 'text.secondary' }}>
        {tn(uses.length, 'Used in {n} place', 'Used in {n} places')}
      </Button>
      <Collapse in={open} unmountOnExit onEntered={() => list.current?.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' })}>
        <Box ref={list} component="ul" sx={{ listStyle: 'none', m: 0, mt: 0.5, p: 0, border: 1, borderColor: 'divider', borderRadius: '12px', bgcolor: 'background.paper', overflow: 'hidden' }}>
          {uses.map((use) => (
            <Box component="li" key={`${use.kind} ${use.name}`} sx={{ '& + &': { borderTop: 1, borderColor: 'divider' } }}>
              <ButtonBase onClick={() => onGo(use.at)} sx={{ width: '100%', minHeight: 48, px: 2, py: 0.75, gap: 1.5, justifyContent: 'flex-start', textAlign: 'left', '--focus-offset': '-2px', '&:hover': { bgcolor: 'action.hover' } }}>
                <Icon of={ICONS[use.kind]} sx={{ fontSize: 20, color: 'text.secondary' }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" noWrap>{titleOfUse(project, use)}</Typography>
                  {use.screen && use.kind !== 'screen' && <Typography variant="caption" color="textSecondary" noWrap component="div">{t('on {screen}', { screen: screenName(project, use.screen) })}</Typography>}
                </Box>
                <ChevronRightRounded sx={{ fontSize: 20, color: 'text.secondary' }} />
              </ButtonBase>
            </Box>
          ))}
        </Box>
      </Collapse>
    </Box>
  );
}
