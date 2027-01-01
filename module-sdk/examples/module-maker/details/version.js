// Versions: 1.2.3, and which one comes next. Plain, with tests.
import { t } from '../../../kit/texts.js';

const parse = (version) => /^(\d+)\.(\d+)\.(\d+)/.exec(version)?.slice(1).map(Number) || null;

/** What the next version can be, the smallest step first: [{ id, version, name, about }]. */
export function stepsFrom(version) {
  const [a, b, c] = parse(version) || [1, 0, 0];
  return [
    { id: 'patch', version: `${a}.${b}.${c + 1}`, name: t('Small fix'), about: t('Something works now that did not') },
    { id: 'minor', version: `${a}.${b + 1}.0`, name: t('Something new'), about: t('It can do more, and what was there stays') },
    { id: 'major', version: `${a + 1}.0.0`, name: t('Big change'), about: t('People have to get used to it') },
  ];
}
/** Less than 0 when a comes before b, 0 when they are the same, more when it comes after. One that can't be read comes first. */
export function compareVersions(a, b) {
  const [x, y] = [parse(a), parse(b)];
  if (!x || !y) return (x ? 1 : 0) - (y ? 1 : 0);
  const at = x.findIndex((n, i) => n !== y[i]);
  if (at >= 0) return x[at] - y[at];
  // (1.0.0-beta comes before 1.0.0)
  const [p, q] = [a.includes('-'), b.includes('-')];
  return p === q ? (a === b ? 0 : a < b ? -1 : 1) : p ? -1 : 1;
}
/** The version to pack next: the one of the project, or a small step further when that one was packed before. */
export const nextVersion = (version, packed) => (packed && compareVersions(version, packed) === 0 ? stepsFrom(version)[0].version : version);
