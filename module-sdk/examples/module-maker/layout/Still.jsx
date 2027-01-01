// A picture of one part, drawn as on the canvas: what is being saved, or what is offered. Nothing in it can be pressed.
import { useMemo } from 'react';
import { Box } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { setScreen } from '../model/project.js';
import { varsOf } from './looks.js';
import { useScreen } from './useScreen.js';

/** part: one of this screen of the project. high: px, after which it fades out. */
export function Still({ project, screen, part, high = 232 }) {
  const { mode } = useTheme().palette;
  const vars = useMemo(() => varsOf(mode), [mode]);
  // (With all that is around it: what it shows is that of the open project, and so is what the canvas behind it goes on with.)
  const only = useMemo(() => setScreen(project, screen, { parts: [part], bar: [] }), [project, screen, part]);
  const { host, layer, boxes } = useScreen(only, screen, { mode });
  const isCut = boxes?.height > high;
  return (
    <Box aria-hidden sx={{ position: 'relative', maxHeight: high, overflow: 'hidden', borderRadius: '16px', border: 1, borderColor: 'divider', bgcolor: vars['--notes-background'], ...(isCut && { maskImage: 'linear-gradient(#000 70%, transparent)' }) }}>
      <Box sx={{ position: 'relative' }}>
        <Box ref={host} style={vars} />
        <Box ref={layer} sx={{ position: 'absolute', inset: 0 }} />
      </Box>
    </Box>
  );
}
