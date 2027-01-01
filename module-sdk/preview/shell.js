import { createContext, useContext } from 'react';

// Stands in for src/components/shell.js, which also knows the app's windows for photos, files and PDFs: none of them open here.
export const ShellContext = createContext({});
export const useShell = () => useContext(ShellContext);
