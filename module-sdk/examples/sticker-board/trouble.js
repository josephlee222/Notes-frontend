// What an error means for people: what is special here. The kit knows the rest.
import { t, trouble as meaning } from 'notes-kit';

/** otherwise: what to say of any other error. */
export const trouble = (error, otherwise) =>
  meaning(error, otherwise, {
    storage_full: t('There is no room left to keep your boards. Delete something first.'),
    quota_full: t("The photo wasn't added: your storage is full."),
    too_big: t('Pictures can be up to 25 MB.'),
    consent_needed: t('Allow Sticker board to keep its own data and add pictures first.'),
  });
