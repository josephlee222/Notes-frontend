// Code blocks drawn by custom modules, for the reading view (components/Markdown.jsx) and the editor
// (editor/views/code.jsx): which languages the signed-in person's modules draw, and the component that
// shows them, which is fetched the first time a note has such a block.
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../AuthContext';
import { useOnline } from '../../hooks';
import { codeRenderers } from './info';

/** codeRenderers() for the signed-in person, the same object until a module or their consent changes. */
export function useCodeRenderers() {
  const user = useAuth()?.user;
  const renderers = codeRenderers(user);
  const key = Object.values(renderers).map((r) => [r.slot.language, r.id, r.info.version, r.info.base, r.info.permissions, r.info.granted].join()).join(';');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is what the result depends on
  return useMemo(() => renderers, [key]);
}

let Block = null;
let loading = null;
/** The ModuleBlock component once `wanted` and loaded, else null (offline it is tried again later). */
export function useModuleBlock(wanted) {
  const online = useOnline();
  const [, loaded] = useState(false);
  useEffect(() => {
    if (!wanted || Block || !online) return undefined;
    let alive = true;
    loading ||= import('./ModuleBlock').then(
      (m) => (Block = m.default),
      () => (loading = null),
    );
    loading.then(() => alive && Block && loaded(true));
    return () => {
      alive = false;
    };
  }, [wanted, online]);
  return wanted ? Block : null;
}
