// What stands where the blocks will be, as long as there are none: how it goes, and the first blocks as buttons.
import { Box, Button, Typography } from '@mui/material';
import { t } from 'notes-kit/react';
import { useProject } from '../../state/useProject.jsx';
import { categoryOf } from '../catalogue.js';
import { partChoices } from '../choices.js';
import { isField } from '../edit.js';
import { newBlock } from '../toolbox.js';

const MOST = 3; // buttons of the screen that are offered

export function Begin({ narrow, side, name, hidden, add }) {
  const { project } = useProject();
  const at = { project, name };
  const shared = name === 'shared';
  const buttons = shared ? [] : partChoices(project, name, 'pressed').filter((c, i, all) => c.value && !all.slice(0, i).some((one) => one.heading)).sort((a, b) => /button/i.test(b.kind) - /button/i.test(a.kind));
  const ways = shared
    ? [{ type: 'function', text: t('A block of your own') }]
    : [{ type: 'when_opens', text: t('When the screen opens') }, ...buttons.slice(0, MOST).map(({ value, label, kind }) => ({ type: 'when_pressed', fields: { PART: value }, text: isField(kind) ? t('When {name} is pressed', { name: label }) : t('When “{name}” is pressed', { name: label }) }))];
  return (
    <Box
      sx={{
        ...{ position: 'absolute', zIndex: 4, top: 0, left: narrow ? 0 : side, right: 0, bottom: narrow ? 60 : 0, display: 'grid', placeItems: 'safe center', p: 3, overflowY: 'auto', pointerEvents: narrow ? 'auto' : 'none' },
        ...{ opacity: hidden ? 0 : 1, visibility: hidden ? 'hidden' : 'visible', transition: 'opacity 150ms, visibility 150ms' },
      }}
    >
      <Box sx={{ maxWidth: 340, textAlign: 'center' }}>
        <Typography variant="h6" sx={{ fontWeight: 600 }}>{shared ? t('What all screens can use') : t('What happens here?')}</Typography>
        <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5, mb: 2.5 }}>
          {shared ? t('Put blocks together once, give them a name, and use them on every screen.') : narrow ? t('Begin with one of these, then take more blocks from below and put them under it.') : t('Begin with one of these, then take more blocks from the left and put them under it.')}
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
          {ways.map(({ type, fields, text }) => (
            <Button
              key={text}
              onClick={() => add(newBlock(type, at, { fields }))}
              sx={{ pointerEvents: 'auto', minHeight: 44, maxWidth: '100%', px: 2.5, borderRadius: '22px 22px 10px 10px', color: '#fff', bgcolor: categoryOf(type).color, '&:hover': { bgcolor: categoryOf(type).color, filter: 'brightness(1.12)' } }}
            >
              <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{text}</Box>
            </Button>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
