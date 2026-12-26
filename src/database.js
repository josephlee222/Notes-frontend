import { openDB } from 'idb';

/** A database of the app on this device, made by upgrade(db). Gives run(fn), which resolves to what fn(connection) does.
 *  When the connection turns out to be closed (browsers don't always say so), nothing has been read or written yet, so
 *  fn runs once more on a new one. */
export function database(name, version, upgrade) {
  let opened = null; // the connection, or the wait for it
  const reopen = () => (opened = null);
  function open() {
    // terminated: the browser closed it (its storage process went away, or the site's data was cleared).
    opened ||= openDB(name, version, { upgrade, terminated: reopen });
    opened.catch(reopen);
    return opened;
  }
  return async (fn) => {
    const db = await open();
    try {
      return await fn(db);
    } catch (e) {
      if (e?.name !== 'InvalidStateError' && !/connection/i.test(e?.message || '')) throw e;
      reopen();
      return fn(await open());
    }
  };
}
