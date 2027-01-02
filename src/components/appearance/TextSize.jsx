import { useId, useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { DEFAULTS, setAppearance, TEXT_SIZES, useAppearance } from '../../appearance';
import { num, t } from '../../i18n';
import PageSlider from './PageSlider';
import { steady } from './steady';

const nameOf = (size) => (size === DEFAULTS.textSize ? t('Default') : `${num(size)}%`);

/** The size of all text, in five steps. It changes when the finger lets go: before, the slider would move away under it. */
export default function TextSize() {
  const id = useId();
  const { textSize } = useAppearance();
  const [dragged, setDragged] = useState(null);
  const size = dragged ?? textSize;
  const slider = useRef(null);
  return (
    <Box sx={{ px: 'var(--side)', pt: 1.25 }}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
        <Typography id={id} sx={{ flex: 1, minWidth: 0 }}>
          {t('Text size')}
        </Typography>
        <Typography aria-hidden variant="body2" color="textSecondary">
          {nameOf(size)}
        </Typography>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
        <Box component="span" aria-hidden sx={{ fontSize: '0.875rem' }}>
          A
        </Box>
        <PageSlider
          ref={slider}
          aria-labelledby={id}
          aria-valuetext={nameOf(size)}
          min={0}
          max={TEXT_SIZES.length - 1}
          marks
          value={TEXT_SIZES.indexOf(size)}
          onChange={(_, at) => setDragged(TEXT_SIZES[at])}
          onChangeCommitted={(_, at) =>
            steady(slider.current, () => {
              setAppearance({ textSize: TEXT_SIZES[at] });
              setDragged(null);
            })
          }
          sx={{ py: '22px !important', '& .MuiSlider-mark': { width: 4, height: 4, borderRadius: '50%', ml: '-2px' } }} // (48 px to touch)
        />
        <Box component="span" aria-hidden sx={{ fontSize: '1.5rem' }}>
          A
        </Box>
      </Box>
    </Box>
  );
}
