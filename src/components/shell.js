import { createContext, useContext } from 'react';

export const ShellContext = createContext({ openDrawer: () => {}, toast: () => {}, makeFile: () => {}, openPdf: () => {} });
export const useShell = () => useContext(ShellContext);

/** The code of the windows that makeFile(noteId, kind) opens, see MakeFile.jsx. */
export const loadMakeFile = () => import('./MakeFile');
/** The code of the window that openPdf(url, name) opens. */
export const loadPdfViewer = () => import('./pdf/PdfViewer');
