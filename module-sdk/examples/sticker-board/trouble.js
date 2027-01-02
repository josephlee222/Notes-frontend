// What an error means for people: what is special here. The kit knows the rest.
import { t, trouble as meaning } from 'notes-kit';

/** otherwise: what to say of any other error. */
export const trouble = (error, otherwise) =>
  meaning(error, otherwise, {
    quota_full: t('Photo not added: storage full'),
    too_big: t('Maximum photo size: 25 MB'),
    consent_needed: t('Allow Sticker board to store data and upload images.'),
  });
