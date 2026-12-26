import { createContext, useContext } from 'react';

export const ShellContext = createContext({ openDrawer: () => {}, toast: () => {}, makeFile: () => {} });
export const useShell = () => useContext(ShellContext);

/** The code of the windows that makeFile(noteId, kind) opens, see MakeFile.jsx. */
export const loadMakeFile = () => import('./MakeFile');
