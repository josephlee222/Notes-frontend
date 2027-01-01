// Which screen is worked on, in the planner and for what it does; and making, naming and taking away screens.
import { Button } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import FunctionsOutlined from '@mui/icons-material/FunctionsOutlined';
import SmartphoneOutlined from '@mui/icons-material/SmartphoneOutlined';
import { ask, confirm, openMenu, snack, t } from 'notes-kit/react';
import { PLACES } from '../model/catalogue.js';
import { addScreen, copyScreen, removeScreen, setScreen } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';

/** What a screen is called for people: its title, else what it is. */
export function screenTitle(project, name) {
  if (name === 'shared') return t('Shared functions');
  const screen = project.screens[name];
  if (screen?.title) return screen.title;
  const place = PLACES.find(({ id }) => project.places[id]?.screens[0] === name);
  return place ? (place.id === 'page' ? t('Main screen') : t(place.name)) : name;
}

/** The items of the menu. shared: also the functions for all screens (for what the module does). */
function items({ project, change, view, setView }, { shared, pick }) {
  const places = PLACES.filter(({ id }) => project.places[id]);
  const many = places.length > 1;
  const now = view.logic === 'shared' && shared ? 'shared' : view.screen;
  const add = async (place) => {
    const title = await ask({ title: t('New screen'), ok: t('Create'), label: t('Title') });
    if (!title) return;
    const made = addScreen(project, place, title);
    change(made.project);
    pick(made.name);
  };
  const { screen, place } = view;
  const isFirst = project.places[place].screens[0] === screen;
  return [
    ...places.flatMap(({ id, name }) => [
      many && { heading: t(name) },
      ...project.places[id].screens.map((s) => ({ label: screenTitle(project, s), checked: s === now, onPick: () => pick(s) })),
    ]),
    shared && { divider: true },
    shared && { label: t('Shared functions'), icon: FunctionsOutlined, checked: now === 'shared', onPick: () => pick('shared') },
    { divider: true },
    places.length > 1
      ? { label: t('New screen'), icon: AddRounded, menu: places.map((p) => ({ label: t(p.name), onPick: () => add(p.id) })) }
      : { label: t('New screen'), icon: AddRounded, onPick: () => add(places[0].id) },
    {
      label: t('Title of this screen'),
      icon: EditOutlined,
      onPick: async () => {
        const title = await ask({ title: t('Title of this screen'), ok: t('Save'), label: t('Title'), value: project.screens[screen].title });
        if (title != null) change((p) => setScreen(p, screen, { title }));
      },
    },
    {
      label: t('Copy this screen'),
      icon: ContentCopyOutlined,
      onPick: () => {
        const made = copyScreen(project, screen);
        change(made.project);
        pick(made.name);
      },
    },
    !(isFirst && project.places[place].screens.length === 1) && {
      label: t('Delete this screen'),
      icon: DeleteOutlineRounded,
      danger: true,
      onPick: async () => {
        const title = screenTitle(project, screen);
        if (!(await confirm({ title: t('Delete “{title}”?', { title }), text: t('Its parts and what they do go with it.'), ok: t('Delete'), danger: true }))) return;
        change((p) => removeScreen(p, screen));
        setView({ screen: project.places[place].screens.find((s) => s !== screen), part: null });
        snack(t('“{title}” was deleted', { title }));
      },
    },
  ];
}

/** shared: see items(); slim: without its sign where there is little room, so that the name shows. */
export function ScreenPicker({ shared = false, slim = false }) {
  const open = useProject();
  const { project, view, setView } = open;
  const now = shared && view.logic === 'shared' ? 'shared' : view.screen;
  const pick = (name) => setView(name === 'shared' ? { logic: 'shared' } : { logic: null, screen: name, part: null });
  return (
    <Button
      variant="outlined"
      color="inherit"
      startIcon={now === 'shared' ? <FunctionsOutlined /> : <SmartphoneOutlined />}
      endIcon={<ExpandMoreRounded />}
      aria-haspopup="menu"
      onClick={(e) => openMenu(e, items(open, { shared, pick }), { label: t('Screens') })}
      sx={{ borderRadius: '12px', borderColor: 'divider', pl: 1.75, pr: 1.25, minWidth: 0, flex: '0 1 auto', '& .MuiButton-startIcon': { mr: 1, ...(slim && { '@media (max-width: 429px)': { display: 'none' } }) }, '& .MuiButton-endIcon': { ml: 0.5, color: 'text.secondary' } }}
    >
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{screenTitle(project, now)}</span>
    </Button>
  );
}
