// The fields of the things in a list: a name and a kind each.
import { Box, Button, IconButton, MenuItem, OutlinedInput, Select, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import ArrowDownwardRounded from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import MoreVertRounded from '@mui/icons-material/MoreVertRounded';
import { Icon, isEnter, openMenu, t } from 'notes-kit/react';
import { Labelled } from '../ui/controls.jsx';
import { iconOfData } from '../layout/icons.js';
import { nameOf } from './saveData.js';
import { FIELD_KINDS, kindNamed } from './values.js';

const box = { borderRadius: '12px', bgcolor: 'background.paper', '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' } };
let made = 0;
export const newField = (kind = 'text', text = '') => ({ key: `f${++made}`, text, kind });
/** What a field is called, with what is wrong about it: nothing written is wrong only when `strict`. hidden: see hiddenNames(). */
export function fieldName(field, all, strict = false, hidden = []) {
  const others = all.filter((f) => f !== field).map((f) => nameOf(f.text).name);
  const { name, wrong } = nameOf(field.text, others);
  if (name === 'id') return { name, wrong: t('“id” is taken: each thing has one by itself.') };
  return { name, wrong: wrong || (strict && !name ? t('Give it a name') : hidden.includes(name) ? t('This list uses data with this name') : '') };
}

/** fields: [{ key, text, kind, was? }]; hidden: see hiddenNames(). */
export function ThingFields({ fields, onChange, strict, hidden }) {
  const set = (field, now) => onChange(fields.map((f) => (f === field ? { ...f, ...now } : f)));
  const move = (from, to) => {
    const next = [...fields];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };
  const add = (e) => {
    // (The new one is there after this: the cursor goes into it.)
    const list = e.currentTarget.closest('[data-fields]');
    onChange([...fields, newField()]);
    requestAnimationFrame(() => [...list.querySelectorAll('input[data-name]')].at(-1)?.focus());
  };
  return (
    <Labelled label={t('Each thing has')} help={t('In a list of books each book could have a title, a number of pages and whether it is read.')}>
      <Box data-fields sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {fields.map((field, i) => {
          const { name, wrong } = fieldName(field, fields, strict, hidden);
          return (
            <Box key={field.key}>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <OutlinedInput
                  size="small"
                  value={field.text}
                  error={!!wrong}
                  placeholder={t('Name')}
                  onChange={(e) => set(field, { text: e.target.value })}
                  onBlur={() => name && name !== field.text && set(field, { text: name })}
                  onKeyDown={(e) => {
                    if (!isEnter(e) || i < fields.length - 1 || !name) return;
                    e.preventDefault();
                    e.stopPropagation();
                    add(e);
                  }}
                  slotProps={{ input: { 'data-name': '', 'aria-label': t('Name of field {n}', { n: i + 1 }), autoComplete: 'off', autoCapitalize: 'off', spellCheck: false } }}
                  sx={{ ...box, flex: 1, minWidth: 0, minHeight: 44, fontFamily: 'var(--mono)', fontSize: '0.875rem' }}
                />
                <Select
                  size="small"
                  value={field.kind}
                  onChange={(e) => set(field, { kind: e.target.value })}
                  aria-label={t('Kind of field {n}', { n: i + 1 })}
                  renderValue={(kind) => <KindName kind={kind} />}
                  sx={{ ...box, width: { xs: 148, sm: 168 }, flex: 'none', minHeight: 44, fontSize: '0.875rem' }}
                >
                  {[...new Set([...FIELD_KINDS, field.kind])].map((kind) => (
                    <MenuItem key={kind} value={kind}>
                      <KindName kind={kind} />
                    </MenuItem>
                  ))}
                </Select>
                <IconButton
                  size="small"
                  aria-label={t('More about {name}', { name: field.text || t('this field') })}
                  aria-haspopup="menu"
                  onClick={(e) =>
                    openMenu(e, [
                      { label: t('Move up'), icon: ArrowUpwardRounded, disabled: !i, onPick: () => move(i, i - 1) },
                      { label: t('Move down'), icon: ArrowDownwardRounded, disabled: i === fields.length - 1, onPick: () => move(i, i + 1) },
                      { label: t('Remove'), icon: DeleteOutlineRounded, danger: true, disabled: fields.length < 2, onPick: () => onChange(fields.filter((f) => f !== field)) },
                    ])
                  }
                >
                  <MoreVertRounded />
                </IconButton>
              </Box>
              {wrong && (
                <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5 }}>
                  {wrong}
                </Typography>
              )}
            </Box>
          );
        })}
        <Button size="small" startIcon={<AddRounded />} onClick={add} sx={{ alignSelf: 'flex-start', ml: -2 }}>
          {t('Add a field')}
        </Button>
      </Box>
    </Labelled>
  );
}

export const KindName = ({ kind }) => (
  <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
    <Icon of={iconOfData(kind)} sx={{ fontSize: 20, color: 'text.secondary', flex: 'none' }} />
    <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{t(kindNamed(kind).name)}</Box>
  </Box>
);
