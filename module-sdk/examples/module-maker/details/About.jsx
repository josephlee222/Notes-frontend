// What the module is called and how it looks in the menus, who made it, and its version.
import { useState } from 'react';
import { Alert, Box, Button, ButtonBase, Collapse, Typography } from '@mui/material';
import EditRounded from '@mui/icons-material/EditRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import { t } from 'notes-kit/react';
import { renameProject } from '../home/rename.js';
import { startedFrom } from '../model/from.js';
import { setFields } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { ColorDots } from '../ui/ColorDots.jsx';
import { Labelled, TextInput, Tile } from '../ui/controls.jsx';
import { pickIcon } from '../ui/pickIcon.js';
import { usePacked } from './usePacked.js';
import { VersionField } from './VersionField.jsx';
import { WordField } from './WordField.jsx';

/** Another name: the id goes along until the module was packed, and so do the titles of its places that were the same. */
const named = (packed) => (project, name, before) => {
  const now = renameProject({ ...project, name: before.name, id: before.id }, name, { packed });
  return { ...now, places: Object.fromEntries(Object.entries(now.places).map(([id, place]) => [id, before.places[id]?.title === before.name ? { ...place, title: name } : place])) };
};

/** wrong: { field: text }, what the rules say about each. */
export function About({ wrong, advanced }) {
  const { project, change } = useProject();
  const packed = usePacked();
  const began = startedFrom(project);
  // (Open as soon as something is to be seen in it, and for who closes it after that it stays closed.)
  const asked = !!(wrong.id || advanced);
  const [before, setBefore] = useState(asked);
  const [more, setMore] = useState(asked);
  if (asked !== before) {
    setBefore(asked);
    if (asked) setMore(true);
  }
  const choose = async () => {
    const icon = await pickIcon({ value: project.icon });
    if (icon !== undefined) change((p) => setFields(p, { icon }));
  };
  const put = (fields, merge) => change((p) => setFields(p, fields), { merge: `details ${merge}` });
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* (On a phone the colours have a line of their own: beside the icon they would be too close together for a finger.) */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: { xs: 2.5, sm: 3 }, rowGap: 2, alignItems: 'start' }}>
        <ButtonBase
          data-field="icon"
          aria-label={project.icon ? t('Change the icon') : t('Choose an icon')}
          title={project.icon ? t('Change the icon') : t('Choose an icon')}
          onClick={choose}
          sx={{ flex: 'none', position: 'relative', borderRadius: '24px', gridRow: { sm: 'span 2' }, mt: { sm: 3.5 }, transition: 'filter 150ms', '&:hover': { filter: 'brightness(1.08)' } }}
        >
          <Tile color={project.color} icon={project.icon?.d} size={88} />
          <Box aria-hidden sx={{ position: 'absolute', right: -6, bottom: -6, width: 30, height: 30, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'background.paper', color: 'text.primary', border: 1, borderColor: 'divider' }}>
            <EditRounded sx={{ fontSize: 16 }} />
          </Box>
        </ButtonBase>
        <WordField label={t('Name')} field="name" value={project.name} set={named(packed)} most={60} needed error={wrong.name} />
        <Labelled label={t('Colour')} sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}>
          <ColorDots value={project.color} onChange={(color) => put({ color }, 'color')} sx={(theme) => ({ '--ground': theme.palette.background.default })} />
        </Labelled>
      </Box>
      <WordField label={t('What it does')} help={t('People read this before they switch the module on.')} field="summary" value={project.summary} set={(p, summary) => setFields(p, { summary })} most={200} multiline maxRows={4} placeholder={t('such as: Count glasses and see the week')} error={wrong.summary} />
      <TextInput label={t('Made by')} value={project.author} onChange={(author) => put({ author }, 'author')} placeholder={t('Your name, if you like')} inputProps={{ 'data-field': 'author', maxLength: 60 }} sx={{ maxWidth: 360 }} />
      {began && <Typography variant="body2" color="textSecondary">{began.by ? t('Started from “{name}” by {by}', began) : t('Started from “{name}”', began)}</Typography>}
      <VersionField
        value={project.version}
        onChange={(version) => put({ version }, 'version')}
        base={packed}
        error={wrong.version}
        help={t('The app tells by it whether a module is newer. Packing raises it by itself when that is needed.')}
        note={packed ? t('Packed last: {version}', { version: packed }) : t('Not packed yet.')}
      />
      <Box>
        <Button size="small" color="inherit" aria-expanded={more} onClick={() => setMore(!more)} endIcon={<ExpandMoreRounded sx={{ transition: 'transform 200ms', transform: more ? 'rotate(180deg)' : 'none' }} />} sx={{ ml: -2.5, color: 'text.secondary' }}>
          {t('More')}
        </Button>
        <Collapse in={more}>
          <Box sx={{ pt: 1.5 }}>
            <TextInput
              label={t('Id')}
              help={t('The app knows the module by this, and keeps what people have in it under it. People do not see it.')}
              mono
              value={project.id}
              onChange={(id) => put({ id: id.trim().toLowerCase() }, 'id')}
              error={wrong.id}
              note={packed ? undefined : t('It follows the name until the module is packed.')}
              inputProps={{ 'data-field': 'id', maxLength: 32, autoCapitalize: 'off', spellCheck: false }}
              sx={{ maxWidth: 360 }}
            />
            {packed && (
              <Alert severity="info" sx={{ mt: 1.5, borderRadius: '12px', maxWidth: 560 }}>
                {t('With another id it is another module: whoever has it installed keeps the old one, and gets this one beside it, empty.')}
              </Alert>
            )}
          </Box>
        </Collapse>
      </Box>
    </Box>
  );
}
