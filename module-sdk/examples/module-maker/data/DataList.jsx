// The data of the module: what it remembers. A press opens it, or picks it where something needs one.
import { useRef } from 'react';
import { Box, Button, ButtonBase, IconButton, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import MoreVertRounded from '@mui/icons-material/MoreVertRounded';
import { commas, Icon, openMenu, t } from 'notes-kit/react';
import { KEEPS } from '../model/catalogue.js';
import { addData } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { deleteData } from './deleteData.js';
import { editData } from './editData.js';
import { focusBack } from './focusBack.js';
import { iconOfData } from '../layout/icons.js';
import { kindNamed, startText } from './values.js';

/** compact: for a narrow side panel; onPick(name): a press picks it instead of opening it; of: only these kinds; sx. */
export function DataList({ compact = false, onPick, of, sx }) {
  const open = useProject();
  const { project, change } = open;
  const all = Object.entries(project.data).filter(([, field]) => !of?.length || of.includes(field.kind));
  const list = useRef(null);
  const edit = async (name) => {
    const at = all.findIndex(([one]) => one === name);
    const now = await editData(open, { name });
    focusBack(list, now || at);
  };
  const add = async () => {
    const name = await editData(open, { of });
    if (name) onPick?.(name);
  };
  const take = async (name) => {
    const at = all.findIndex(([one]) => one === name);
    if (await deleteData(open, name)) focusBack(list, at);
  };
  const more = (e, name) =>
    openMenu(e, [
      { label: t('Edit'), icon: EditOutlined, onPick: () => edit(name) },
      { label: t('Make a copy'), icon: ContentCopyOutlined, onPick: () => change((p) => addData(p, name, structuredClone(p.data[name])).project) },
      { label: t('Delete'), icon: DeleteOutlineRounded, danger: true, onPick: () => take(name) },
    ]);
  if (!all.length)
    return (
      <Box ref={list} sx={[{ border: '1px dashed', borderColor: 'divider', borderRadius: '16px', p: compact ? 2 : 2.5 }, sx].flat()}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('Nothing yet')}</Typography>
        <Typography variant="body2" color="textSecondary" sx={{ mt: 0.25 }}>
          {t('Data is what the module remembers: a number that is counted, a list of books, whether something is done.')}
        </Typography>
        <Button data-add size="small" variant="outlined" startIcon={<AddRounded />} onClick={add} sx={{ mt: 1.5 }}>
          {t('Add data')}
        </Button>
      </Box>
    );
  return (
    <Box ref={list} sx={sx}>
      <Box component="ul" aria-label={t('Data')} sx={{ listStyle: 'none', m: 0, p: 0, ...(!compact && { border: 1, borderColor: 'divider', borderRadius: '16px', bgcolor: 'background.paper', overflow: 'hidden' }) }}>
        {all.map(([name, field]) => (
          <Box component="li" key={name} data-item={name} sx={{ position: 'relative', display: 'flex', alignItems: 'center', ...(!compact && { '& + &': { borderTop: 1, borderColor: 'divider' } }) }}>
            <ButtonBase
              onClick={() => (onPick ? onPick(name) : edit(name))}
              sx={{ flex: 1, minWidth: 0, gap: compact ? 1.25 : 2, pl: compact ? 1 : 2, pr: 6, minHeight: compact ? 44 : 64, py: 0.75, justifyContent: 'flex-start', textAlign: 'left', borderRadius: compact ? '12px' : 0, '--focus-offset': '-2px', '&:hover': { bgcolor: 'action.hover' } }}
            >
              <Icon of={iconOfData(field.kind)} sx={{ fontSize: 20, color: 'text.secondary', flex: 'none' }} />
              <Box sx={{ flex: 1, minWidth: 0, ...(compact && { display: 'flex', alignItems: 'baseline', gap: 1 }) }}>
                <Typography noWrap sx={{ fontFamily: 'var(--mono)', fontSize: '0.875rem', fontWeight: 600, flex: compact ? '0 1 auto' : undefined, minWidth: 0 }}>{name}</Typography>
                <Typography variant="caption" color="textSecondary" noWrap component="div" sx={{ flex: compact ? '1 1 0' : undefined, minWidth: compact ? 32 : 0, textAlign: compact ? 'right' : undefined }}>
                  {compact ? startText(field) : about(field)}
                </Typography>
              </Box>
            </ButtonBase>
            <IconButton size="small" aria-label={t('More about {name}', { name })} aria-haspopup="menu" onClick={(e) => more(e, name)} sx={{ position: 'absolute', right: compact ? 2 : 10, color: 'text.secondary' }}>
              <MoreVertRounded fontSize="small" />
            </IconButton>
          </Box>
        ))}
      </Box>
      <Button data-add size="small" startIcon={<AddRounded />} onClick={add} sx={{ mt: 1, ml: compact ? 0 : -0.5 }}>
        {t('Add data')}
      </Button>
    </Box>
  );
}

/** Number · At first 8 · Starts again every day · In the note */
function about(field) {
  const keep = KEEPS.find((k) => k.keep === (field.keep || 'person'));
  return [
    field.kind === 'records' && Object.keys(field.fields || {}).length ? t('{name}: {text}', { name: t(kindNamed(field.kind).name), text: commas(Object.keys(field.fields)) }) : t(kindNamed(field.kind).name),
    t('At first: {value}', { value: startText(field) }),
    field.daily && field.keep !== 'open' && field.keep !== 'block' && t('Starts again every day'),
    keep && keep.keep !== 'person' && t(keep.name),
  ].filter(Boolean).join(' · ');
}
