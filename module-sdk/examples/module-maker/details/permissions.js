// What a module may have to ask for, in words, and what it is needed for. The app says the same when it asks people.
import AddPhotoAlternateOutlined from '@mui/icons-material/AddPhotoAlternateOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import NotificationsActiveOutlined from '@mui/icons-material/NotificationsActiveOutlined';
import StorageOutlined from '@mui/icons-material/StorageOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import { commas, t } from 'notes-kit/react';
import { findPart } from '../model/project.js';
import { ORDER } from '../model/uses.js';
import { partTitle, screenName } from '../problems/titles.js';

const WORDS = {
  'notes.read': { icon: VisibilityOutlined, name: 'Read notes', about: 'See the notes of the person, except locked ones' },
  'notes.write': { icon: EditNoteOutlined, name: 'Change notes', about: 'Make notes and change them' },
  'labels.read': { icon: LabelOutlined, name: 'See labels', about: 'See what labels there are' },
  storage: { icon: StorageOutlined, name: 'Keep its own data', about: 'Up to 1 MB for each person' },
  uploads: { icon: AddPhotoAlternateOutlined, name: 'Add pictures', about: 'Put pictures into the files of the person' },
  events: { icon: NotificationsActiveOutlined, name: 'Know when notes change', about: 'Be told which notes change while it is open' },
  packages: { icon: Inventory2Outlined, name: 'Hand over modules', about: 'Offer modules that it made' },
};
/** { icon, name, about } of a permission, translated. */
export function permissionOf(id) {
  const { icon, name, about } = WORDS[id];
  return { icon, name: t(name), about: t(about) };
}
export const ALL = ORDER;

const MOST = 3;
/** What it is needed for, in words: why is what needsOf() says: names of data, parts, screens and files. */
export function reasonText(project, why) {
  const words = why.map((name) => {
    if (name in project.data) return name;
    const part = findPart(project, name)?.part;
    return part ? partTitle(part) : name.includes('.') ? name : t('what “{screen}” does', { screen: screenName(project, name) });
  });
  const shown = [...new Set(words)];
  return shown.length > MOST ? t('{places} and {n} more', { places: commas(shown.slice(0, MOST)), n: shown.length - MOST }) : commas(shown);
}
