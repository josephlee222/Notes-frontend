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
  'notes.read': { icon: VisibilityOutlined, name: () => t('Read notes'), about: () => t("View the user's notes, except locked ones") },
  'notes.write': { icon: EditNoteOutlined, name: () => t('Edit notes'), about: () => t('Create and edit notes') },
  'labels.read': { icon: LabelOutlined, name: () => t('Read labels'), about: () => t("View the user's labels") },
  storage: { icon: StorageOutlined, name: () => t('Store data'), about: () => t('Up to 1 MB per user') },
  uploads: { icon: AddPhotoAlternateOutlined, name: () => t('Upload images'), about: () => t("Add images to the user's files") },
  events: { icon: NotificationsActiveOutlined, name: () => t('Detect note changes'), about: () => t('See which notes change while it is open') },
  packages: { icon: Inventory2Outlined, name: () => t('Export modules'), about: () => t('Ask to save or install modules') },
  gallery: { icon: GroupsOutlined, name: () => t('Use the gallery'), about: () => t('Browse and share items') },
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
    return part ? partTitle(part) : name.includes('.') ? name : t('“{screen}” logic', { screen: screenName(project, name) });
  });
  const shown = [...new Set(words)];
  return shown.length > MOST ? t('{places} and {n} more', { places: commas(shown.slice(0, MOST)), n: shown.length - MOST }) : commas(shown);
}
