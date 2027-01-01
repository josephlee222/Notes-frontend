// The dialog for a piece of data as one call, from anywhere in the maker:
//   const name = await editData(open, { of: ['number'] });        a new one; only kinds that fit
//   await editData(open, { name: 'glasses' });                    one that is there
// open: what useProject() gives.

/**
 * Resolves with the name that the data has in the end, or null when it was dismissed or deleted.
 * name: the one to change, nothing for a new one; kind: what a new one is at first; of: the kinds that may be chosen; called: words for a new one's name.
 */
export async function editData(open, { name, kind, of, called } = {}) {
  const { DataDialog } = await import('./DataDialog.jsx');
  return open.show(DataDialog, { name, kind, of, called });
}
