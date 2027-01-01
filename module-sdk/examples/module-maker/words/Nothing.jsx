// When no text shows: because all of them are translated, or nothing was found.
import { Button } from '@mui/material';
import SearchOffRounded from '@mui/icons-material/SearchOffRounded';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import { Empty, t } from 'notes-kit/react';

export function Nothing({ filter, query, onAll }) {
  const all = <Button onClick={onAll}>{t('Show all')}</Button>;
  if (query.trim()) return <Empty icon={SearchOffRounded} title={t('Nothing found for “{query}”', { query: query.trim() })} action={all} />;
  return <Empty icon={TaskAltRounded} title={filter === 'check' ? t('Nothing to check') : t('Everything is translated')} action={all} />;
}
