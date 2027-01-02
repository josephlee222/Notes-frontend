// The words of CodeMirror in the app's language. Some are only for screen readers.
import { t } from 'notes-kit/react';

export const phrases = () => ({
  Completions: t('Autocomplete'),
  'Control character': t('Control character'),
  'Selection deleted': t('Deleted'),
  'current match': t('Current match'),
  'on line': t('on line'),
  'replaced $ matches': t('{n} replaced', { n: '$' }),
  'replaced match on line $': t('Replaced on line {n}', { n: '$' }),
  'folded code': t('folded code'),
  unfold: t('Unfold'),
  'Folded lines': t('Folded lines'),
  'Unfolded lines': t('Unfolded lines'),
  'Fold line': t('Fold'),
  'Unfold line': t('Unfold'),
  to: t('to'),
  close: t('Close'),
});
