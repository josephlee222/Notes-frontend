import { useState } from 'react';
import { Chip, Stack, Typography } from '@mui/material';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import MoreHoriz from '@mui/icons-material/MoreHoriz';
import { useNotes } from '../hooks';
import { BUILT_IN_TEMPLATES } from '../templates';
import TemplatePicker from './TemplatePicker';

// Shown in a new, empty note: one tap fills it from a template.
export default function TemplateStarter({ onPick }) {
  const mine = (useNotes({ templates: true }) || []).filter((t) => t.title || t.content);
  const [more, setMore] = useState(false);
  const list = [...mine, ...BUILT_IN_TEMPLATES].slice(0, 5);
  const pick = (t) => onPick({ title: t.title, content: t.content, tags: t.tags || [], color: t.color || null });
  return (
    <>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
        Start from a template
      </Typography>
      <Stack direction="row" spacing={1} sx={{ overflowX: 'auto', pb: 0.5, mb: 1, scrollbarWidth: 'none' }}>
        {list.map((t) => (
          <Chip
            key={t.id}
            variant="outlined"
            icon={<DashboardCustomizeOutlined />}
            label={t.title || 'Untitled template'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(t)}
          />
        ))}
        <Chip variant="outlined" icon={<MoreHoriz />} label="More" onMouseDown={(e) => e.preventDefault()} onClick={() => setMore(true)} />
      </Stack>
      <TemplatePicker
        open={more}
        onClose={() => setMore(false)}
        onPick={(t) => {
          setMore(false);
          pick(t);
        }}
      />
    </>
  );
}
