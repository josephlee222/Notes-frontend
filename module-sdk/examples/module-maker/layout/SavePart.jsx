// The sheet "Save as your own part": what it is called, how it looks, and what goes along with it. Saving the same part once more takes the place of the one before.
import { useMemo, useRef, useState } from 'react';
import { Box, Button, ButtonBase, Checkbox, Switch, Typography } from '@mui/material';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import RadioButtonUncheckedRounded from '@mui/icons-material/RadioButtonUncheckedRounded';
import { commas, Icon, isEnter, snack, t, trouble } from 'notes-kit/react';
import { describe } from '../blocks/edit.js';
import { takePart, takesCode } from '../model/own.js';
import { findPart } from '../model/project.js';
import { freeTitle } from '../home/names.js';
import { parts, readParts, savePart } from '../state/parts.js';
import { useProject } from '../state/useProject.jsx';
import { GroupName, Sheet, TextInput, Tile, useWide } from '../ui/controls.jsx';
import { pickIcon } from '../ui/pickIcon.js';
import { goesAlong, titleFor } from './goesAlong.js';
import { iconOfPart } from './icons.js';
import { Still } from './Still.jsx';

/** open: what useProject() gives. */
export async function openSave({ editor, show }, name) {
  const [code] = await Promise.all([takesCode(editor.project) ? import('../model/ownCode.js') : undefined, parts.ready || readParts()]);
  return show(SavePart, { part: name, code });
}

function SavePart({ open, close, part: wanted, code }) {
  const { key, project: now } = useProject();
  const [project] = useState(now); // (as it is when the sheet opens)
  const wide = useWide();
  const [from, setFrom] = useState(wanted); // the part that is saved, or the one around it
  const [options, setOptions] = useState({ screens: true, start: true, also: undefined });
  const all = useMemo(() => takePart(project, from, { code }), [project, from, code]);
  const taken = useMemo(() => takePart(project, from, { ...options, code }), [project, from, options, code]);
  const { part, screen } = findPart(project, taken.name);
  const [cards] = useState(() => Object.entries(parts.value).map(([id, card]) => ({ id, ...card })));
  const last = cards.find((card) => card.from === key && card.part === taken.name);
  const [typed, setTyped] = useState(null);
  const [picked, setPicked] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const untouched = useRef(true);

  const name = typed ?? last?.name ?? freeTitle(titleFor(part), cards.map((card) => card.name));
  const icon = picked === undefined ? last?.icon || '' : picked?.d || '';
  const over = cards.find((card) => card.name.toLowerCase() === name.trim().toLowerCase());
  const fine = !!name.trim() && !busy;
  const isTaken = (id, on) => (options.also ? options.also.includes(id) : on);

  async function save() {
    if (!fine) return;
    setBusy(true);
    try {
      const back = await savePart(taken.own, { name: name.trim(), icon, from: key, part: taken.name }, over?.id);
      const undo = () => back().catch((e) => snack(trouble(e, t("That couldn't be brought back. Try again."))));
      snack(t('“{name}” is under “Yours” in the list of parts.', { name: name.trim() }), over ? { undo } : {});
      close(true);
    } catch (e) {
      setBusy(false);
      snack(trouble(e, t("That couldn't be saved. Try again.")));
    }
  }
  const choose = async () => {
    const next = await pickIcon({ value: icon ? { d: icon } : null });
    if (next !== undefined) setPicked(next);
  };
  const instead = () => {
    setFrom(taken.around);
    setOptions({ screens: true, start: true, also: undefined });
  };
  const notes = [
    taken.unread.length && t('The code of this screen has a mistake, so what the part does can\'t be read. Only how it looks is saved.'),
    taken.wider && t('It shows something of each thing in “{list}”, so the whole list is saved.', { list: taken.wider }),
    taken.needs === 'given' && t('It shows something of what was opened. Put it on a screen that a list opens.'),
    taken.needs === 'note' && t('It is about a note. Put it where the module shows beside a note, or in its menu.'),
    taken.brings.styles && t("Styles of this module don't go along."),
  ].filter(Boolean);

  return (
    <Sheet
      open={open}
      onClose={() => close()}
      title={t('Save as your own part')}
      width={520}
      actions={
        <>
          <Button color="inherit" onClick={() => close()}>{t('Cancel')}</Button>
          <Button variant="contained" disabled={!fine} loading={busy} onClick={save}>{over ? t('Replace it') : t('Save')}</Button>
        </>
      }
    >
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
        <ButtonBase aria-label={t('Choose an icon')} title={t('Choose an icon')} onClick={choose} sx={{ borderRadius: '14px', flex: 'none', mt: '24px', position: 'relative' }}>
          <Tile color={project.color} icon={icon || iconOfPart(part)} size={48} />
          <Box aria-hidden sx={{ position: 'absolute', right: -6, bottom: -6, width: 22, height: 22, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'background.paper', color: 'text.secondary', border: 1, borderColor: 'divider' }}>
            <EditOutlined sx={{ fontSize: 13 }} />
          </Box>
        </ButtonBase>
        <TextInput
          label={t('Name')}
          value={name}
          onChange={setTyped}
          note={over && !busy && t('You have one with this name. It is replaced.')}
          autoFocus={wide} // (On a phone the keyboard would be over half of the sheet before anyone has seen it.)
          onFocus={(e) => {
            if (untouched.current) e.target.select();
            untouched.current = false;
          }}
          onKeyDown={(e) => {
            if (!isEnter(e)) return;
            e.preventDefault();
            save();
          }}
          inputProps={{ maxLength: 40, enterKeyHint: 'done' }}
          sx={{ flex: 1 }}
        />
      </Box>
      <Box sx={{ mt: 2 }}><Still key={taken.name} {...{ project, screen, part }} /></Box>

      <GroupName sx={{ mt: 2.5, mb: 0.5 }}>{t('What goes along')}</GroupName>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {goesAlong(project, part, { all, now: taken, options }).map((row) => <Row key={row.id} {...row} onChange={(on) => setOptions({ ...options, [row.id]: on })} />)}
      </Box>

      {taken.also.length > 0 && (
        <Box role="group" aria-label={t('Also on this screen')}>
          <GroupName sx={{ mt: 2, mb: 0.5 }}>{t('Also on this screen')}</GroupName>
          {taken.also.map(({ id, block, on }) => (
            <Box key={id} component="label" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minHeight: 44, ml: -1.25, cursor: 'pointer' }}>
              <Checkbox checked={isTaken(id, on)} onChange={(e) => setOptions({ ...options, also: taken.also.filter((one) => (one.id === id ? e.target.checked : isTaken(one.id, one.on))).map((one) => one.id) })} />
              <Typography variant="body2" component="span">{describe(block, project)}</Typography>
            </Box>
          ))}
        </Box>
      )}

      {taken.stays.length > 0 && (
        <Note>
          {t('What it does also uses {parts}, which stays here.', { parts: commas(taken.stays.map((one) => t('“{words}”', { words: titleFor(findPart(project, one)?.part || { type: 'button', props: {} }) }))) })}
          {taken.around && <Button size="small" color="inherit" onClick={instead} sx={{ display: 'flex', mt: 0.5, ml: -0.75 }}>{t('Save “{part}” instead', { part: titleFor(findPart(project, taken.around).part) })}</Button>}
        </Note>
      )}
      {notes.map((text) => <Note key={text}>{text}</Note>)}
    </Sheet>
  );
}

/** One thing that goes along. isOn: whether it does, where one can choose. */
function Row({ title, text, isOn, onChange }) {
  const canChoose = isOn !== undefined;
  const off = isOn === false;
  return (
    <Box component="li">
      <Box component={canChoose ? 'label' : 'div'} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.75, cursor: canChoose ? 'pointer' : undefined }}>
        <Icon of={off ? RadioButtonUncheckedRounded : CheckCircleOutlineRounded} sx={{ fontSize: 20, flex: 'none', alignSelf: 'flex-start', color: ({ palette }) => (off ? 'text.disabled' : palette.mode === 'dark' ? '#8fd4a5' : '#14602f') }} />
        <Box sx={{ flex: 1, minWidth: 0, opacity: off ? 0.7 : 1, transition: 'opacity 150ms' }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{title}</Typography>
          {text && <Typography variant="body2" color="textSecondary" sx={{ overflowWrap: 'anywhere' }}>{text}</Typography>}
        </Box>
        {canChoose && <Switch checked={isOn} onChange={(e) => onChange(e.target.checked)} />}
      </Box>
    </Box>
  );
}
/** What is worth knowing before it is saved. */
const Note = ({ children }) => (
  <Box role="note" sx={{ display: 'flex', gap: 1.5, mt: 1.5, p: 1.5, borderRadius: '14px', bgcolor: 'action.hover' }}>
    <InfoOutlined sx={{ fontSize: 20, color: 'text.secondary', flex: 'none' }} />
    <Typography variant="body2" component="div" sx={{ minWidth: 0 }}>{children}</Typography>
  </Box>
);
