// Files and the places they are used in (see uses.js), as they are shown in the list and in the question before deleting.
import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import { t } from '../../i18n';
import { customEntry } from '../../modules/custom/info';

const noteTitle = (p) => (p.locked ? t('Locked note') : p.title || t('Untitled'));

/** How a place is shown: { Icon, title, more: what to know about it, short: that in the list, where there is less room,
 *  noteId: the note to open, if there is one }. */
export function describe(place, user) {
  const note = { title: noteTitle(place), noteId: place.id };
  switch (place.type) {
    case 'note':
      if (place.trashed) return { ...note, Icon: DeleteOutlined, more: t('In Trash'), short: t('In Trash') };
      return { ...note, Icon: place.locked ? LockOutlined : DescriptionOutlined, more: place.shared ? t('Shared with others') : '' };
    case 'comment':
      return { ...note, Icon: ChatBubbleOutlineRounded, more: t('In a comment'), short: t('In a comment') };
    case 'history':
      return { ...note, Icon: HistoryRounded, more: t('Earlier versions') };
    case 'template':
      return { Icon: StorefrontOutlined, title: place.title, more: place.mine ? t('Your template on the marketplace') : t('Template on the marketplace'), short: t('Template') };
    case 'module':
      return { Icon: ExtensionOutlined, title: customEntry(user, place.id)?.name || place.id, more: t('In a custom module') };
    default:
      return { Icon: PeopleOutlined, title: t("Someone else's notes"), more: '' };
  }
}

/** What the person knows a file as. */
export const nameOf = (file) => file.original_name || file.filename;

export const placeKey = (p) => `${p.type}:${p.id ?? ''}`;
