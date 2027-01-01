// What somebody else shared may hold up everything as it runs, this page too, by mistake or not. Then it doesn't run by itself the next time, so that one gets to what can be done about it.
import { kept } from 'notes-kit';
import { storage } from 'notes-sdk';

const MOST = 20;
const looking = kept('looking', [], { store: storage }); // the ids of those that began to run, each until it went well

/** Before it runs. Gives whether it may by itself. */
export async function mayRun(id) {
  await looking.load().catch(() => {});
  if (looking.value.includes(id)) return false;
  looking.set((ids) => [...ids, id].slice(-MOST));
  await looking.flush();
  return true;
}
export function wentWell(id) {
  if (!looking.value.includes(id)) return;
  looking.set((ids) => ids.filter((one) => one !== id));
  looking.flush(); // (they may close the tab now)
}
