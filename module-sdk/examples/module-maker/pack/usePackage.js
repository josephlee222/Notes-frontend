// The zip is made while the dialog is open, and again after each change: then it is there when "Pack" is pressed, and the app still knows that it was a press.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { kitFiles } from './kitFiles.js';
import { buildPackage } from './build.js';

const PAUSE = 200; // ms after the last change, while someone types a version

async function make({ project, source }) {
  const { zip, ...about } = await buildPackage(project, { ...(await kitFiles(project)), source });
  return { ...about, size: zip?.length, file: zip && new Blob([zip], { type: 'application/zip' }) };
}

/**
 * { ready, failed, get }. ready: { file, name, size, errors, warnings } of what is asked for now, or the one before it with `old` while the new one is made; null while there is none yet.
 * failed: why it couldn't be made, or null. get(): the same as a promise, right away when it is there; it tries again what has failed.
 * wanted: whether there is something to make (a version that can't be written down isn't).
 */
export function usePackage(project, { source, wanted }) {
  const order = useMemo(() => ({ project, source }), [project, source]);
  const [state, setState] = useState({ order: null, made: null, error: null });
  const going = useRef({ order: null, promise: null });
  const get = useCallback(() => {
    if (going.current.order === order) return going.current.promise;
    const promise = make(order);
    going.current = { order, promise };
    promise.then(
      (made) => going.current.order === order && setState({ order, made, error: null }),
      (error) => {
        if (going.current.order !== order) return;
        going.current = { order: null, promise: null };
        setState((last) => ({ ...last, order, error }));
      },
    );
    return promise;
  }, [order]);
  useEffect(() => {
    if (!wanted) return undefined;
    const timer = setTimeout(() => get().catch(() => {}), going.current.order ? PAUSE : 0);
    return () => clearTimeout(timer);
  }, [get, wanted]);
  const now = state.order === order;
  return { ready: state.made && { ...state.made, old: !now || !!state.error }, failed: now ? state.error : null, get };
}
