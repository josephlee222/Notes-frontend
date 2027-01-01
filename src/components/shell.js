import { createContext, useContext } from 'react';

export const ShellContext = createContext({ openDrawer: () => {}, toast: () => {}, makeFile: () => {}, openPdf: () => {}, openPicture: () => {}, closeViews: () => {} });
export const useShell = () => useContext(ShellContext);

/** The code of the windows that makeFile(noteId, kind) opens, see MakeFile.jsx. */
export const loadMakeFile = () => import('./MakeFile');
/** The code of the window that openPdf(url, name) opens. */
export const loadPdfViewer = () => import('./pdf/PdfViewer');
/** The code of the window that openPicture(el) opens: the picture el (or the one in el) over the whole screen, with all
 *  others of its text. Without an el it is only fetched, for a tap that is about to come. */
export const loadImageViewer = () => import('./images/ImageViewer');
