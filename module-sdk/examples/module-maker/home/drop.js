// Files that are dropped anywhere on the page.
import { useEffect, useEffectEvent, useState } from 'react';

export const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
// A file that is dropped where nobody takes it would open in place of the module, with all that isn't saved in it. So nowhere takes it, unless it says so.
for (const type of ['dragover', 'drop'])
  globalThis.addEventListener?.(type, (e) => {
    if (e.defaultPrevented || !hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'none';
  });
const inDialog = () => !!document.querySelector('[role=dialog]');

/** onFile(file) when one is dropped. Gives whether one is over the page now. (A dialog takes its own.) */
export function useFileDrop(onFile) {
  const [over, setOver] = useState(false);
  const dropped = useEffectEvent(onFile);
  useEffect(() => {
    let timer = 0;
    const stop = () => {
      clearTimeout(timer);
      setOver(false);
    };
    // (It goes on coming while something is held over the page, and then just stops when that leaves: no browser tells it well.)
    const onOver = (e) => {
      if (!hasFiles(e) || inDialog()) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      setOver(true);
      clearTimeout(timer);
      timer = setTimeout(stop, 400);
    };
    const onDrop = (e) => {
      if (!hasFiles(e) || inDialog()) return;
      stop();
      dropped(e.dataTransfer.files[0]);
    };
    addEventListener('dragover', onOver);
    addEventListener('drop', onDrop);
    return () => {
      stop();
      removeEventListener('dragover', onOver);
      removeEventListener('drop', onDrop);
    };
  }, []);
  return over;
}
