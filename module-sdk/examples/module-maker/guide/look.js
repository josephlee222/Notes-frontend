// How the guide looks: the icons of its chapters, the colours of code, and lengths that several of its files use.
import AddPhotoAlternateOutlined from '@mui/icons-material/AddPhotoAlternateOutlined';
import BoltOutlined from '@mui/icons-material/BoltOutlined';
import BrushOutlined from '@mui/icons-material/BrushOutlined';
import ChatBubbleOutlineOutlined from '@mui/icons-material/ChatBubbleOutlineOutlined';
import CodeOutlined from '@mui/icons-material/CodeOutlined';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import DataObjectOutlined from '@mui/icons-material/DataObjectOutlined';
import DatasetOutlined from '@mui/icons-material/DatasetOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import FunctionsOutlined from '@mui/icons-material/FunctionsOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import KeyboardOutlined from '@mui/icons-material/KeyboardOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import NotificationsNoneOutlined from '@mui/icons-material/NotificationsNoneOutlined';
import PictureInPictureAltOutlined from '@mui/icons-material/PictureInPictureAltOutlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import SaveOutlined from '@mui/icons-material/SaveOutlined';
import SpeedOutlined from '@mui/icons-material/SpeedOutlined';
import StickyNote2Outlined from '@mui/icons-material/StickyNote2Outlined';
import TipsAndUpdatesOutlined from '@mui/icons-material/TipsAndUpdatesOutlined';
import TouchAppOutlined from '@mui/icons-material/TouchAppOutlined';
import TranslateOutlined from '@mui/icons-material/TranslateOutlined';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import ViewDayOutlined from '@mui/icons-material/ViewDayOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import WebAssetOutlined from '@mui/icons-material/WebAssetOutlined';
import WebhookOutlined from '@mui/icons-material/WebhookOutlined';
import WidgetsOutlined from '@mui/icons-material/WidgetsOutlined';

/** By name, as the data has them. */
export const ICONS = {
  ...{ AddPhotoAlternateOutlined, BoltOutlined, BrushOutlined, ChatBubbleOutlineOutlined, CodeOutlined, DashboardOutlined, DataObjectOutlined, DatasetOutlined, EditOutlined, ErrorOutlineOutlined, ExtensionOutlined },
  ...{ FlagOutlined, FunctionsOutlined, GroupsOutlined, ImageOutlined, Inventory2Outlined, KeyboardOutlined, LabelOutlined, NotificationsNoneOutlined, PictureInPictureAltOutlined, PublicOutlined, SaveOutlined, SpeedOutlined },
  ...{ StickyNote2Outlined, TipsAndUpdatesOutlined, TouchAppOutlined, TranslateOutlined, VerifiedUserOutlined, ViewDayOutlined, VisibilityOutlined, WebAssetOutlined, WebhookOutlined, WidgetsOutlined },
};

/** The colours of code: they can be read on a card, and on the grey of a box. */
export const codeColors = (theme) =>
  theme.palette.mode === 'dark'
    ? { word: '#d7aefb', call: '#8ab4f8', text: '#81c995', number: '#fcad70', note: '#a8a8a8', key: '#8ab4f8' }
    : { word: '#7627bb', call: '#1557b0', text: '#137333', number: '#a14b00', note: '#616161', key: '#1557b0' };
/** Red for the code of an error, readable on grey. */
export const wrongColor = (theme) => (theme.palette.mode === 'dark' ? '#f6aea9' : '#b3261e');
/** What leads somewhere else. */
export const linkColor = (theme) => (theme.palette.mode === 'dark' ? theme.palette.primary.main : '#8a5300');

export const MONO = { fontFamily: 'var(--mono)', fontVariantLigatures: 'none' };
/** Something new comes in softly; the app says how long, and it is 0 for who wants no movement. */
export const COMES = { '@keyframes guide-in': { from: { opacity: 0, transform: 'translateY(6px)' } }, animation: 'guide-in var(--notes-medium, 200ms) var(--notes-ease, ease) backwards' };
