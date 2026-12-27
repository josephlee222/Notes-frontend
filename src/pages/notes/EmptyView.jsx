import { Button, Stack } from '@mui/material';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import FilterAltOffOutlined from '@mui/icons-material/FilterAltOffOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import PeopleOutline from '@mui/icons-material/PeopleOutlined';
import SearchOffRounded from '@mui/icons-material/SearchOffRounded';
import StickyNote2Outlined from '@mui/icons-material/StickyNote2Outlined';
import EmptyState from '../../components/EmptyState';
import { MOUSE } from '../../overlayScrollbars';
import { t } from '../../i18n';

const VIEWS = {
  notes: () => ({ icon: StickyNote2Outlined, title: t('No notes yet'), text: t('Tap the + button to write your first note.'), good: true }),
  archived: () => ({ icon: StickyNote2Outlined, title: t('No notes here'), text: t('All your notes are in the archive. Tap the + button to write a new one.'), good: true }),
  label: () => ({ icon: LabelOutlined, title: t('No notes with this label'), text: t('Tap the + button to write one: it gets this label by itself.') }),
  reminders: () => ({ icon: AlarmOutlined, title: t('No reminders'), text: t('Open a note and choose "Remind me" in its menu. You get a notification when it is time.') }),
  archive: () => ({
    icon: ArchiveOutlined,
    title: t('Nothing archived'),
    text: matchMedia(MOUSE).matches
      ? t('Point at a note and choose Archive to put it away. Search still finds it.')
      : t('Swipe a note to the left to put it away. Search still finds it.'),
  }),
  shared: () => ({ icon: PeopleOutline, title: t('Nothing shared with you yet'), text: t('Notes that other people share with you show up here.') }),
};

/**
 * A list of notes with nothing in it, in the words of the place it is.
 * view: a key of VIEWS. query: what was typed in the search field, and filters whether any is set: then those are why.
 */
export default function EmptyView({ view, query, filters, onClearSearch, onClearFilters }) {
  if (!query && !filters) return <EmptyState {...VIEWS[view]()} />;
  return (
    <EmptyState icon={query ? SearchOffRounded : FilterAltOffOutlined} title={query ? t('No notes match “{query}”', { query }) : t('No notes match these filters')} sx={{ overflowWrap: 'anywhere' }}>
      <Stack direction="row" spacing={1} sx={{ pt: 1 }}>
        {query && <Button onClick={onClearSearch}>{t('Clear search')}</Button>}
        {filters && <Button onClick={onClearFilters}>{t('Clear filters')}</Button>}
      </Stack>
    </EmptyState>
  );
}
