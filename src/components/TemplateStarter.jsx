import { useCallback, useEffect, useRef, useState } from 'react';
import { Chip, Stack, Typography } from '@mui/material';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import MoreHoriz from '@mui/icons-material/MoreHoriz';
import { useNotes } from '../hooks';
import { BUILT_IN_TEMPLATES } from '../templates';
import TemplatePicker from './TemplatePicker';
import { t } from '../i18n';

// Shown in a new, empty note: one tap fills it from a template.
export default function TemplateStarter({ onPick }) {
  const mine = (useNotes({ templates: true }) || []).filter((tpl) => tpl.title || tpl.content);
  const [more, setMore] = useState(false);
  // Fade the right edge only while there is more to scroll to.
  const rowRef = useRef(null);
  const [fade, setFade] = useState(false);
  const check = useCallback(() => {
    const el = rowRef.current;
    if (el) setFade(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);
  useEffect(() => {
    check();
    const ro = new ResizeObserver(check);
    if (rowRef.current) ro.observe(rowRef.current);
    return () => ro.disconnect();
  }, [check, mine.length]);
  const list = [...mine, ...BUILT_IN_TEMPLATES].slice(0, 5);
  const pick = (tpl) => onPick({ title: tpl.title, content: tpl.content, tags: tpl.tags || [], color: tpl.color || null });
  return (
    <>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
        {t('Start from a template')}
      </Typography>
      {/* Scrolls sideways; the right edge fades so it's clear there are more. */}
      <Stack
        direction="row"
        spacing={1}
        sx={{
          overflowX: 'auto',
          pb: 0.5,
          mb: 1,
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          ...(fade && {
            maskImage: 'linear-gradient(to right, #000 calc(100% - 48px), transparent)',
            WebkitMaskImage: 'linear-gradient(to right, #000 calc(100% - 48px), transparent)',
          }),
          '& > :last-child': { mr: 5 },
        }}
        ref={rowRef}
        onScroll={check}
      >
        {list.map((tpl) => (
          <Chip
            key={tpl.id}
            variant="outlined"
            icon={<DashboardCustomizeOutlined />}
            label={tpl.title || t('Untitled template')}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(tpl)}
          />
        ))}
        <Chip variant="outlined" icon={<MoreHoriz />} label={t('More')} onMouseDown={(e) => e.preventDefault()} onClick={() => setMore(true)} />
      </Stack>
      <TemplatePicker
        open={more}
        onClose={() => setMore(false)}
        onPick={(tpl) => {
          setMore(false);
          pick(tpl);
        }}
      />
    </>
  );
}
