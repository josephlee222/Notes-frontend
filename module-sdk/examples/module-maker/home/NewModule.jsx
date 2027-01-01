// A new module from a template, or from what somebody shared: what it is called, its colour and its icon. Closes with the key that it is kept under.
import { useRef, useState } from 'react';
import { Box, Button, ButtonBase, Typography } from '@mui/material';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { isEnter, snack, t, trouble } from 'notes-kit/react';
import { addProject } from '../state/store.js';
import { ColorDots } from '../ui/ColorDots.jsx';
import { Labelled, Sheet, TextInput, Tile, useWide } from '../ui/controls.jsx';
import { pickIcon } from '../ui/pickIcon.js';
import { namesNow } from './actions.js';
import { freeTitle, idFor, numberedWords } from './names.js';

/** project: what it begins as; from: what that is called. */
export function NewModule({ open, close, from, project }) {
  const wide = useWide();
  const [name, setName] = useState(() => freeTitle(project.name, namesNow()));
  const [color, setColor] = useState(project.color);
  const [icon, setIcon] = useState(project.icon);
  const [busy, setBusy] = useState(false);
  const untouched = useRef(true);
  const taken = namesNow().some((n) => n.toLowerCase() === name.trim().toLowerCase());
  const fine = !!name.trim() && !taken && !busy;

  async function create() {
    if (!fine) return;
    setBusy(true);
    try {
      const called = name.trim();
      close(await addProject({ ...project, name: called, words: numberedWords(project, called), id: idFor(called), color, icon }));
    } catch (e) {
      setBusy(false);
      snack(trouble(e, t("That couldn't be made. Try again.")));
    }
  }
  const choose = async () => {
    const picked = await pickIcon({ value: icon });
    if (picked !== undefined) setIcon(picked);
  };

  return (
    <Sheet
      open={open}
      onClose={() => close()}
      title={t('New module')}
      width={480}
      actions={
        <>
          <Button color="inherit" onClick={() => close()}>{t('Cancel')}</Button>
          <Button variant="contained" disabled={!fine} loading={busy} onClick={create}>{t('Create')}</Button>
        </>
      }
    >
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2.5 }}>
        {t('It starts from “{template}”. You can change all of this later.', { template: from })}
      </Typography>
      <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'flex-start' }}>
        <ButtonBase aria-label={t('Choose an icon')} title={t('Choose an icon')} onClick={choose} sx={{ borderRadius: '20px', flex: 'none', mt: '4px', position: 'relative' }}>
          <Tile color={color} icon={icon?.d} size={72} sx={{ transition: 'background-color 200ms' }} />
          <Box aria-hidden sx={{ position: 'absolute', right: -6, bottom: -6, width: 26, height: 26, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'background.paper', color: 'text.secondary', border: 1, borderColor: 'divider' }}>
            <EditOutlined sx={{ fontSize: 15 }} />
          </Box>
        </ButtonBase>
        <TextInput
          label={t('Name')}
          value={name}
          onChange={setName}
          error={taken && !busy && t('There is one with this name already')}
          autoFocus={wide} // (On a phone the keyboard would be over half of the sheet before anyone has seen it.)
          onFocus={(e) => {
            // (The name is there to be written over.)
            if (untouched.current) e.target.select();
            untouched.current = false;
          }}
          onKeyDown={(e) => {
            if (!isEnter(e)) return;
            e.preventDefault();
            create();
          }}
          inputProps={{ maxLength: 60, enterKeyHint: 'done' }}
          sx={{ flex: 1 }}
        />
      </Box>
      <Labelled label={t('Colour')} sx={{ mt: 2.5 }}>
        <ColorDots value={color} onChange={setColor} />
      </Labelled>
    </Sheet>
  );
}
