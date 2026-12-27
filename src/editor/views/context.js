import { createContext, useContext } from 'react';

// What node views need from the note page: picture sizes, opening and checking note links, whether the note can be
// changed, (takesText) whether the page still stores what goes in its text, and takeOut(name, remove), which runs remove()
// and says so with an Undo. Provided by WysiwygEditor's `context` prop.
export const NoteViewContext = createContext({ imageSizes: null, openWiki: null, wikiExists: null, readOnly: false });
export const useNoteView = () => useContext(NoteViewContext);

// Events inside these parts of a node view are the view's own (buttons, players, inputs); the editor
// leaves them alone instead of selecting the node.
export const stopEvent = ({ event }) => !!event.target?.closest?.('audio, video, button, input, textarea, select, [data-own-events]');
