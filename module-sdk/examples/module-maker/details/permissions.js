// What a module may have to ask for, in words, and what it is needed for. The app says the same when it asks people.
import AddPhotoAlternateOutlined from '@mui/icons-material/AddPhotoAlternateOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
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
  'notes.read': { icon: VisibilityOutlined, name: () => t('Read notes'), about: () => t('See the notes of the person, except locked ones') },
  'notes.write': { icon: EditNoteOutlined, name: () => t('Change notes'), about: () => t('Make notes and change them') },
  'labels.read': { icon: LabelOutlined, name: () => t('See labels'), about: () => t('See what labels there are') },
  storage: { icon: StorageOutlined, name: () => t('Keep its own data'), about: () => t('Up to 1 MB for each person') },
  uploads: { icon: AddPhotoAlternateOutlined, name: () => t('Add pictures'), about: () => t('Put pictures into the files of the person') },
  events: { icon: NotificationsActiveOutlined, name: () => t('Know when notes change'), about: () => t('Be told which notes change while it is open') },
  packages: { icon: Inventory2Outlined, name: () => t('Hand over modules'), about: () => t('Offer modules that it made') },
  gallery: { icon: GroupsOutlined, name: () => t('Use the gallery'), about: () => t('Show what others shared, and share too') },
};
/** { icon, name, about } of a permission, translated. */
export function permissionOf(id) {
  const { icon, name, about } = WORDS[id];
  return { icon, name: name(), about: about() };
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
