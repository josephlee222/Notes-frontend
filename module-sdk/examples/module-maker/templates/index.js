// What a new module can start from: the cards on the first page, in this order. Names and what is said about them are English, and are translated where they show.
//   { id, name, about, icon, color, load: async () => project }
// icon: one of MUI's, or an outline; color: of its tile. load() gives a whole project (model/project.js); it is asked for its name, colour and icon after that, and what
// it gives for these is what stands there at first. So its own words are best in the language of the person, when it has them: see blank.js.
import { language } from 'notes-kit';
import AddRounded from '@mui/icons-material/AddRounded';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import PlusOneOutlined from '@mui/icons-material/PlusOneOutlined';
import ShuffleOutlined from '@mui/icons-material/ShuffleOutlined';
import StickyNote2Outlined from '@mui/icons-material/StickyNote2Outlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import ViewKanbanOutlined from '@mui/icons-material/ViewKanbanOutlined';

/** One that is made in English (see written.js), as the person gets it: in their language. */
const own = (get) => async () => {
  const [{ default: make }, { written }] = await Promise.all([get(), import('./written.js')]);
  return written(make(language()), language());
};

export const TEMPLATES = [
  { id: 'blank', name: 'Blank', about: 'Empty page', icon: AddRounded, color: null, load: async () => (await import('./blank.js')).blank() },
  { id: 'counter', name: 'Counter', about: 'Daily count and weekly chart', icon: PlusOneOutlined, color: '#1a73e8', load: own(() => import('./counter.js')) },
  { id: 'habit', name: 'Habit tracker', about: 'Daily check-ins and streaks', icon: TaskAltOutlined, color: '#1b7f4b', load: own(() => import('./habit.js')) },
  { id: 'week', name: 'Week planner', about: 'Task board and calendar', icon: ViewKanbanOutlined, color: '#b3386b', load: own(() => import('./week.js')) },
  { id: 'quicknote', name: 'Quick note', about: 'Write and save a note', icon: StickyNote2Outlined, color: '#c2571a', load: own(() => import('./quicknote.js')) },
  { id: 'reading', name: 'Reading list', about: 'Books and reading progress', icon: MenuBookOutlined, color: '#9a5b00', load: own(() => import('./reading.js')) },
  { id: 'notestats', name: 'Note statistics', about: 'Side panel with code', icon: InsightsOutlined, color: '#00838f', load: own(() => import('./notestats.js')) },
  { id: 'picker', name: 'Random picker', about: 'Random choice and dice', icon: ShuffleOutlined, color: '#7b4fc9', load: own(() => import('./picker.js')) },
];
