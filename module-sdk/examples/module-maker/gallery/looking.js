// What somebody else shared may hold up everything as it runs, this page too, by mistake or not. Then it doesn't run by itself the next time, so that one gets to what can be done about it.
import { kept, pageLife } from 'notes-kit';
import { storage } from 'notes-sdk';
import { isLeaving } from '../state/saver.js';

const MOST = 20;
const SOON = 5000; // ms: who comes back to it sooner has only loaded the page again. Nobody gives up so fast on what holds everything up
const looking = kept('looking', {}, { store: storage }); // { id: when it began to run }, each until it went well
const here = new Set(); // those of them that began in this page

/** Before it runs. Gives whether it may by itself. */
export async function mayRun(id) {
  await looking.load().catch(() => {});
  const began = looking.value[id];
  if (began && Date.now() - began > SOON) return false;
  here.add(id);
  looking.set(({ [id]: _began, ...others }) => Object.fromEntries([...Object.entries(others), [id, Date.now()]].slice(-MOST)));
  await looking.flush();
  return true;
}
// (Who leaves could do so: nothing held it up. Into the frame that it runs in isn't away.)
const leave = () => here.forEach(wentWell);
pageLife({ leave });
for (const kind of ['blur', 'keydown']) addEventListener(kind, (e) => isLeaving(e) && document.activeElement?.tagName !== 'IFRAME' && leave());

export function wentWell(id) {
  here.delete(id);
  if (!looking.value[id]) return;
  looking.set(({ [id]: _began, ...others }) => others);
  looking.flush(); // (they may close the tab now)
}
