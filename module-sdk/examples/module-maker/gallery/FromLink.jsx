// Whoever comes by a link to something shared (/m/module-maker?gallery=…, as the app's own pages have it) sees that at once.
import { useEffect } from 'react';
import { openPage, useModule } from 'notes-kit/react';

export function FromLink() {
  const id = useModule().context.gallery;
  useEffect(() => void (id && openPage('look', { id }, { alone: true })), [id]);
  return null;
}
