// What blocks ask about the project that they are in: each workspace has its world, and what hangs out of it (the drawer with the blocks to take) has the same.
//   { project, name, narrow, size (of the text that was chosen, 1 is normal), known(), newData(of), write(field), guide(id), changed(), rename(…) }, see setup.js
const worlds = new WeakMap();
export const setWorld = (workspace, world) => void worlds.set(workspace, world);
export const worldOf = (workspace) => worlds.get(workspace?.targetWorkspace || workspace);
export const worldAt = (block) => worldOf(block?.workspace);
/** What newBlock() and the lists of choices want to know: { project, name } */
export const placeAt = (block) => {
  const { project, name } = worldAt(block);
  return { project, name };
};
