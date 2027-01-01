// The package of a project: the zip that the app installs. Plain, with a test.
import { makeZip } from '../../../zip.mjs';
import { check } from '../../../rules.mjs';
import { packageFiles } from '../model/generate.js';

/** What the file is called where it is saved. */
export const zipName = ({ id, version }) => `${id}-${version}.zip`;

/**
 * { zip, name, errors, warnings }: zip is null when the app would refuse it, and errors say why (in English, as the server says them). kit, styles: see kitFiles.js.
 * source: also put the project in, so that the zip can be opened in the maker again.
 */
export async function buildPackage(project, { kit, styles, source = true }) {
  const files = packageFiles(project, { kit, styles, source });
  const { errors, warnings } = check(files);
  return { zip: errors.length ? null : await makeZip(files), name: zipName(project), errors, warnings };
}
