// Where the module shows in the app: each place with a switch, and with what it needs to be there.
import { Box, Button, Collapse, Switch, Tooltip, Typography } from '@mui/material';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import { confirm, Icon, snack, t, tn } from 'notes-kit/react';
import { iconOfPlace } from '../layout/icons.js';
import { PLACES } from '../model/catalogue.js';
import { languageOf, startOfBlock } from '../model/generate.js';
import { hasLogic } from '../model/logic.js';
import { addPlace, removePlace, setPlace } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { TextInput } from '../ui/controls.jsx';
import { WordField } from './WordField.jsx';

export function Places({ wrong }) {
  const { project, change, undo, editor } = useProject();
  const count = Object.keys(project.places).length;
  const turn = async (place, on) => {
    if (on) return change((p) => addPlace(p, place.id));
    const screens = project.places[place.id].screens;
    const filled = screens.filter((name) => project.screens[name].parts.length || hasLogic(project, name));
    if (filled.length && !(await confirm({ title: t('Take “{place}” away?', { place: t(place.name) }), text: tn(screens.length, 'Its screen goes with it, and what that does. Undo brings it back.', 'Its {n} screens go with it, and what they do. Undo brings them back.'), ok: t('Take it away'), danger: true }))) return undefined;
    change((p) => removePlace(p, place.id));
    const after = editor.project;
    return snack(t('“{place}” was taken away', { place: t(place.name) }), { undo: () => editor.project === after && undo() });
  };
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {PLACES.map((place) => (
        <PlaceCard key={place.id} place={place} last={count === 1 && !!project.places[place.id]} onTurn={(on) => turn(place, on)} wrong={wrong} />
      ))}
    </Box>
  );
}

function PlaceCard({ place, last, onTurn, wrong }) {
  const { project, setView } = useProject();
  const now = project.places[place.id];
  const id = `place-${place.id}`;
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '16px', bgcolor: now ? 'background.paper' : 'transparent', transition: 'background-color 200ms' }}>
      <Box component="label" sx={{ display: 'flex', alignItems: 'center', gap: 2, pl: 2, pr: 1.25, py: 1.5, cursor: last ? 'default' : 'pointer' }}>
        <Box sx={{ flex: 'none', width: 44, height: 44, borderRadius: '12px', display: 'grid', placeItems: 'center', transition: 'background-color 200ms, color 200ms', ...(now ? { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' } : { bgcolor: 'action.hover', color: 'text.secondary' }) }}>
          <Icon of={iconOfPlace(place.id)} sx={{ fontSize: 24 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography id={id} variant="body2" sx={{ fontWeight: 600 }}>{t(place.name)}</Typography>
          <Typography variant="caption" color="textSecondary" component="div">{t(place.about)}</Typography>
        </Box>
        <Tooltip title={last ? t('A module has to show somewhere. Switch another place on first.') : ''}>
          <span>
            <Switch checked={!!now} disabled={last} onChange={(e) => onTurn(e.target.checked)} slotProps={{ input: { 'aria-labelledby': id } }} />
          </span>
        </Tooltip>
      </Box>
      <Collapse in={!!now} unmountOnExit>
        {now && (
          <Box sx={{ pl: { xs: 2, sm: 9.5 }, pr: 2, pb: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <PlaceFields id={place.id} now={now} wrong={wrong} />
            <Button size="small" endIcon={<ArrowForwardRounded />} onClick={() => setView({ tab: 'layout', screen: now.screens[0], part: null })} sx={{ alignSelf: 'flex-start', ml: -2.5 }}>
              {tn(now.screens.length, 'Open its screen', 'Open its {n} screens')}
            </Button>
          </Box>
        )}
      </Collapse>
    </Box>
  );
}

function PlaceFields({ id, now, wrong }) {
  const { project, change } = useProject();
  const put = (fields, key) => change((p) => setPlace(p, id, fields), { merge: `details ${id} ${key}` });
  const title = {
    page: { label: t('Title in the menu'), help: t('Only when the page is called something else than the module.') },
    block: { label: t('Title in the Insert menu') },
    panel: { label: t("Title in the note's menu") },
    action: { label: t("Title in the note's menu"), help: t('It says what it does: Count the words.') },
  }[id];
  return (
    <>
      <WordField {...title} field={`title ${id}`} value={now.title || ''} set={(p, text) => setPlace(p, id, { title: text || undefined })} most={40} placeholder={project.name} error={wrong[`title ${id}`]} inputProps={{ maxLength: 60 }} />
      {id === 'block' && (
        <>
          <TextInput
            label={t('Name of the block in the text')}
            help={t('In the text of the note the block begins with ``` and this name. Blocks that are in notes already are only found by the name that they have.')}
            mono
            value={now.language ?? ''}
            placeholder={languageOf(project)}
            error={wrong.language}
            onChange={(text) => put({ language: text.trim().toLowerCase() || undefined }, 'language')}
            inputProps={{ 'data-field': 'language', maxLength: 30, autoCapitalize: 'off', spellCheck: false }}
            sx={{ maxWidth: 320 }}
          />
          <TextInput
            label={t('A new block starts with')}
            help={t('What stands in a new block. Left empty it is the data that is kept in the note, as it is at first, or the name of the module when there is none.')}
            mono
            multiline
            minRows={2}
            maxRows={8}
            value={now.template ?? ''}
            placeholder={startOfBlock({ ...project, places: { ...project.places, block: { ...now, template: undefined } } })}
            error={wrong.template}
            onChange={(text) => put({ template: text || undefined }, 'template')}
            inputProps={{ 'data-field': 'template', spellCheck: false }}
          />
        </>
      )}
    </>
  );
}
