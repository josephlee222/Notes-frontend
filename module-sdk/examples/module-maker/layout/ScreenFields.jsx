// The settings of the screen itself, and of the buttons in its app bar: what the properties show while no part is selected.
import { Box, Button, ButtonBase, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import HighlightAltOutlined from '@mui/icons-material/HighlightAltOutlined';
import SmartphoneOutlined from '@mui/icons-material/SmartphoneOutlined';
import { Icon, language, t } from 'notes-kit/react';
import { placeOf } from '../model/catalogue.js';
import { addData, freeName, partNames, placeOfScreen, setBar, setPlace, setScreen } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { GroupName, PickInput, SwitchRow, TextInput, ToolButton } from '../ui/controls.jsx';
import { screenTitle } from '../ui/ScreenPicker.jsx';
import { labelWith, ScreenInput, useTyping } from './Control.jsx';
import { IconInput, Small } from './fields.jsx';
import { iconOfData, iconOfPlace } from './icons.js';
import { usePlanner } from './Planner.jsx';
import { Head } from './Properties.jsx';
import { WhenPressed } from './WhenPressed.jsx';

const MOST = 6; // buttons that an app bar takes
const STAR = { name: 'StarBorder', d: 'm22 9.24-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z' };

export function ScreenFields({ end }) {
  const { project, change } = useProject();
  const { screen, bar, parts, select, edit } = usePlanner();
  const typing = useTyping();
  const place = placeOfScreen(project, screen);
  const isPage = place === 'page';
  const first = project.places[place].screens[0] === screen;
  const { wide } = project.screens[screen];
  const addButton = () => {
    const name = freeName('barButton', partNames(project));
    change((p) => setBar(p, screen, [...p.screens[screen].bar, { name, icon: STAR, label: language() === project.language ? t('Button') : 'Button' }]));
    select(name);
    setTimeout(() => edit(true)); // (what it does is written first)
  };
  return (
    <>
      <Head icon={isPage ? SmartphoneOutlined : iconOfPlace(place)} title={screenTitle(project, screen)} end={end} />
      <Box data-fields sx={{ display: 'contents' }}>
        <Title {...{ place, first, typing }} />
        {isPage && (
          <>
            <Box>
              <GroupName sx={{ mb: 0.75 }}>{t('Buttons at the top')}</GroupName>
              <Box sx={{ display: 'grid', gap: 0.75 }}>
                {bar.map((b) => (
                  <ButtonBase key={b.name} onClick={() => select(b.name)} sx={{ border: 1, borderColor: 'divider', bgcolor: 'background.paper', borderRadius: '12px', minHeight: 44, px: 1.5, gap: 1.25, justifyContent: 'flex-start', textAlign: 'start', transition: 'border-color 150ms', '&:hover': { borderColor: 'text.primary' } }}>
                    <Icon of={b.icon?.d || HighlightAltOutlined} sx={{ fontSize: 20 }} />
                    <Typography component="span" noWrap sx={{ flex: 1, minWidth: 0 }}>{b.label || b.name}</Typography>
                    <ChevronRightRounded sx={{ fontSize: 20, color: 'text.secondary' }} />
                  </ButtonBase>
                ))}
              </Box>
              {bar.length < MOST ? <Button size="small" startIcon={<AddRounded />} onClick={addButton} sx={{ mt: 0.5, ml: -0.5, px: 1.5, minHeight: 36 }}>{t('Add a button')}</Button> : <Small sx={{ mt: 1 }}>{t('There is room for 6.')}</Small>}
            </Box>
            <Search typing={typing} />
            <SwitchRow label={t('Wide page')} note={t('On a computer: more than a column of text')} checked={!!wide} onChange={(on) => change((p) => setScreen(p, screen, { wide: on || undefined }))} />
          </>
        )}
        <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>
          {!isPage && first && <Box component="span" sx={{ display: 'block', mb: 0.5 }}>{t(placeOf(place).about)}</Box>}
          {parts.length ? t('Press a part on the screen to change it.') : t('Parts that you put on the screen can be changed here.')}
        </Typography>
      </Box>
    </>
  );
}

/** What stands at the top. The first screen of a block, a panel or an action is called what its place is called: the app shows that, in its menu and over the panel. */
function Title({ place, first, typing }) {
  const { project, change } = useProject();
  const { screen } = usePlanner();
  const ofPlace = first && place !== 'page';
  const { title } = ofPlace ? project.places[place] : project.screens[screen];
  const set = (p, text) => (ofPlace ? setPlace(p, place, { title: text || undefined }) : setScreen(p, screen, { title: text }));
  return (
    <Box data-words>
      <TextInput
        label={!ofPlace ? t('Title') : place === 'block' ? t('Title in the Insert menu') : t("Title in the note's menu")}
        help={ofPlace ? undefined : first ? t('What stands at the top. Without one it is the name of the module.') : t('What stands at the top.')}
        value={title}
        placeholder={first ? project.name : undefined}
        onFocus={typing.start}
        onChange={(text) => change((p) => typing.keep(p, set(p, text), title ?? '', text), { merge: `title ${ofPlace ? place : screen}` })}
        inputProps={ofPlace ? { maxLength: 60 } : undefined}
      />
    </Box>
  );
}

/** Searching in the app bar: what is typed there goes into a text of the data. */
function Search({ typing }) {
  const { project, change } = useProject();
  const { screen } = usePlanner();
  const { search, searchHint } = project.screens[screen];
  const texts = Object.entries(project.data).filter(([, { kind }]) => kind === 'text').map(([name]) => name);
  const turn = (on) =>
    change((p) => {
      if (!on) return setScreen(p, screen, { search: undefined });
      if (p.data.search?.kind === 'text') return setScreen(p, screen, { search: 'search' });
      const made = addData(p, 'search', { kind: 'text', keep: 'open' });
      return setScreen(made.project, screen, { search: made.name });
    });
  return (
    <Box>
      <SwitchRow label={t('Search field')} note={search ? undefined : t('At the top, for a list or for notes')} checked={!!search} onChange={turn} />
      {search && (
        <Box sx={{ display: 'grid', gap: 2, pt: 1 }}>
          <PickInput label={t('Keeps its text in')} help={t('Use it in “Only those that” of a list: {example}', { example: 'contains(title, search)' })} value={search} onChange={(name) => change((p) => setScreen(p, screen, { search: name }))} options={[...texts, ...(texts.includes(search) ? [] : [search])].map((name) => ({ value: name, label: name, icon: iconOfData('text') }))} />
          <TextInput label={t('Hint')} value={searchHint} placeholder={t('Search')} onFocus={typing.start} onChange={(text) => change((p) => typing.keep(p, setScreen(p, screen, { searchHint: text || undefined }), searchHint ?? '', text), { merge: `hint ${screen}` })} />
        </Box>
      )}
    </Box>
  );
}

export function BarButtonFields({ button, end }) {
  const { project, change } = useProject();
  const { screen, bar, select } = usePlanner();
  const typing = useTyping();
  const at = bar.indexOf(button);
  const set = (fields, merge, from = (p) => p) => change((p) => setBar(from(p), screen, p.screens[screen].bar.map((b) => (b.name === button.name ? { ...b, ...fields } : b))), { merge });
  const move = (way) => change((p) => setBar(p, screen, bar.with(at, bar[at + way]).with(at + way, button)));
  const remove = () => {
    select(null);
    change((p) => setBar(p, screen, p.screens[screen].bar.filter((b) => b.name !== button.name)));
  };
  return (
    <>
      <Head icon={button.icon?.d || HighlightAltOutlined} title={t('Button at the top')} name={button.name} end={end} />
      <Box data-fields sx={{ display: 'contents' }}>
        <Box data-words>
          <TextInput label={t('What it does')} help={t('Shown when it is pointed at, and read out.')} value={button.label} onFocus={typing.start} onChange={(text) => change((p) => typing.keep(p, setBar(p, screen, p.screens[screen].bar.map((b) => (b.name === button.name ? { ...b, label: text } : b))), button.label ?? '', text), { merge: `label ${button.name}` })} />
        </Box>
        <IconInput label={t('Icon')} value={button.icon} needed onChange={(icon) => set({ icon, ...labelWith(icon, { project, label: button.label, was: button.icon, first: 'Button' }) })} />
        <WhenPressed part={button} />
        <ScreenInput label={t('Opens screen')} value={button.opens} onChange={(name, next) => set({ opens: name || undefined }, undefined, next && (() => next))} />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mx: -1 }}>
          <ToolButton icon={ArrowBackRounded} label={t('Further to the left')} disabled={at === 0} onClick={() => move(-1)} />
          <ToolButton icon={ArrowForwardRounded} label={t('Further to the right')} disabled={at === bar.length - 1} onClick={() => move(1)} />
          <Box sx={{ flex: 1 }} />
          <Button color="error" startIcon={<DeleteOutlineRounded />} onClick={remove}>{t('Delete')}</Button>
        </Box>
      </Box>
    </>
  );
}
