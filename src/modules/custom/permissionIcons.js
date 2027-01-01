import AddPhotoAlternateOutlined from '@mui/icons-material/AddPhotoAlternateOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import NotificationsActiveOutlined from '@mui/icons-material/NotificationsActiveOutlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import SendOutlined from '@mui/icons-material/SendOutlined';
import StorageOutlined from '@mui/icons-material/StorageOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';

// What a module asks for, as pictures. (Not in words.js, which Settings and Admin need without them.)
const ICONS = {
  __proto__: null,
  'notes.read': VisibilityOutlined,
  'notes.write': EditNoteOutlined,
  'labels.read': LabelOutlined,
  storage: StorageOutlined,
  uploads: AddPhotoAlternateOutlined,
  packages: Inventory2Outlined,
  gallery: GroupsOutlined,
  events: NotificationsActiveOutlined,
  webhooks: SendOutlined,
  network: PublicOutlined,
};
/** The icon of a permission ("network:<host>" and "webhooks:…" too). */
export const permissionIcon = (p) => ICONS[p.split(':')[0]] || ExtensionOutlined;
