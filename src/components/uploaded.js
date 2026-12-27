import { ApiError } from '../api';
import { getNote } from '../db';
import { t } from '../i18n';
import { sync } from '../sync';

/**
 * Resolves once the server has the note: one made a moment ago may still be on its way there. Throws when it can't get
 * there now. (What this person may do with a note comes from the server, so until then it has no permission.)
 */
export async function uploaded(note) {
  if (note.permission) return;
  await sync();
  if ((await getNote(note.id))?.permission) return;
  throw new ApiError(t("This note hasn't been uploaded yet. You can share it as soon as it is."), 0, { code: 'not_uploaded' });
}
