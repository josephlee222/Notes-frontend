// What a new module can start from: the cards on the first page, in this order. Names and what is said about them are English, and are translated where they show.
//   { id, name, about, icon, color, load: async () => project }
// icon: one of MUI's, or an outline; color: of its tile. load() gives a whole project (model/project.js); it is asked for its name, colour and icon after that, and what
// it gives for these is what stands there at first. So its own words are best in the language of the person, when it has them: see blank.js.
import AddRounded from '@mui/icons-material/AddRounded';

export const TEMPLATES = [
  { id: 'blank', name: 'Blank', about: 'An empty page', icon: AddRounded, color: null, load: async () => (await import('./blank.js')).blank() },
];
