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
  notes: () => ({ icon: StickyNote2Outlined, title: t('No notes'), text: t('Tap + to create a note.'), good: true }),
  archived: () => ({ icon: StickyNote2Outlined, title: t('All notes archived'), text: t('Tap + to create a note.'), good: true }),
  label: () => ({ icon: LabelOutlined, title: t('No notes with this label'), text: t('Tap + to create a note with this label.') }),
  reminders: () => ({ icon: AlarmOutlined, title: t('No reminders'), text: t("Choose “Remind me” in a note's menu to add one.") }),
  archive: () => ({
    icon: ArchiveOutlined,
    title: t('No archived notes'),
    text: matchMedia(MOUSE).matches
      ? t('Hover over a note and choose Archive. It stays searchable.')
      : t('Swipe a note left to archive it. It stays searchable.'),
  }),
  shared: () => ({ icon: PeopleOutline, title: t('No shared notes'), text: t('Notes shared with you appear here.') }),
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
