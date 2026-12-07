import { createContext, useContext } from 'react';

// True when the list and the editor are shown side by side (tablet and desktop).
export const PaneContext = createContext(false);
export const usePane = () => useContext(PaneContext);
